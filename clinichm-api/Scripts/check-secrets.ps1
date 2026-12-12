#!/usr/bin/env pwsh
<#
.SYNOPSIS
    Fails when a tracked file contains a real secret.

.DESCRIPTION
    Scans the files tracked by Git and reports any hardcoded credential.
    Only placeholders, environment references and empty values are allowed.

    Run it before committing:
        pwsh -File clinichm-api/Scripts/check-secrets.ps1

    Exit code 0 means no secret was found. Exit code 1 lists every violation.

.NOTES
    The scan is intentionally limited to configuration surfaces plus a small
    set of source patterns. Source fixtures under Tests/ are not scanned.
#>
[CmdletBinding()]
param()

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
Push-Location $repoRoot
try {
    $tracked = @(git ls-files)
} finally {
    Pop-Location
}

if ($tracked.Count -eq 0) {
    Write-Error 'No tracked files found. Run this script from inside the repository.'
    exit 2
}

function Test-Placeholder {
    param([string] $Value)

    if ([string]::IsNullOrWhiteSpace($Value)) { return $true }

    $value = $Value.Trim().Trim('"').Trim("'")

    if ($value -match '^\$\{?[A-Za-z_][A-Za-z0-9_]*\}?$') { return $true }
    if ($value -match '^\$\{[A-Za-z_][A-Za-z0-9_]*:\?[^}]*\}$') { return $true }
    # Compose interpolation with a local default: only the default is checked, so
    # ${VAR:-CHANGE_ME_LOCAL} passes and ${VAR:-a-real-looking-value} still fails.
    if ($value -match '^\$\{[A-Za-z_][A-Za-z0-9_]*:-([^}]*)\}$') { return Test-Placeholder $matches[1] }
    if ($value -match '^(?i)YOUR_[A-Z0-9_]+$') { return $true }
    if ($value -match '^(?i)(CHANGE_?ME|REPLACE_?ME|TODO)([_-].*)?$') { return $true }
    if ($value -match '^<[^>]+>$') { return $true }
    if ($value -match '^\*+$' -or $value -match '^x+$') { return $true }

    return $false
}

# Each rule: a surface (file regex), a line regex with one capture group holding
# the candidate value, and a human description.
$rules = @(
    @{
        Surface     = 'appsettings[^/\\]*\.json$'
        Pattern     = '"(SecretKey|ApiKey|AccessToken|VerifyToken|Password|IV|Key)"\s*:\s*"([^"]*)"'
        ValueGroup  = 2
        Description = 'JSON credential'
    },
    @{
        Surface     = '(appsettings[^/\\]*\.json|appsettings\.example\.json|docker-compose[^/\\]*\.yml|\.env(\.[^/\\]+)?)$'
        Pattern     = '(?i)Password=([^;"''\s]+)'
        ValueGroup  = 1
        Description = 'connection string password'
    },
    @{
        Surface     = 'docker-compose[^/\\]*\.yml$'
        Pattern     = '(?i)^\s*(MYSQL_ROOT_PASSWORD|MYSQL_PASSWORD|JWT_SECRET_KEY|API_KEY|ENCRYPTION_KEY|ENCRYPTION_IV)\s*:\s*(.+?)\s*$'
        ValueGroup  = 2
        Description = 'compose credential'
    },
    @{
        Surface     = '(^|[/\\])\.env(\.[^/\\]+)?$'
        Pattern     = '(?i)^\s*(VITE_API_KEY|JWT_SECRET_KEY|JWT__SECRETKEY|API_KEY|APISETTINGS__APIKEY|ENCRYPTION_KEY|ENCRYPTION__KEY|ENCRYPTION_IV|ENCRYPTION__IV|MYSQL_ROOT_PASSWORD|MYSQL_PASSWORD)\s*=\s*(.+?)\s*$'
        ValueGroup  = 2
        Description = 'env credential'
    },
    @{
        Surface     = '\.(ts|tsx|js|jsx)$'
        Pattern     = '(?i)^.*api_?key.*[''"]([A-Za-z0-9+/=_\-]{16,})[''"]'
        ValueGroup  = 1
        Description = 'source literal API key'
    },
    @{
        Surface     = '\.(sh|bash)$'
        Pattern     = '(?i)^\s*(?:export\s+)?(API_KEY|ADMIN_PASSWORD|PASSWORD|SECRET)\s*=\s*[''"]([^''"]{4,})[''"]'
        ValueGroup  = 2
        Description = 'shell credential'
    },
    @{
        Surface     = '^(?!.*(package-lock\.json|pnpm-lock\.yaml|yarn\.lock|\.svg$|\.png$|\.ico$|\.map$|check-secrets\.ps1$)).*$'
        Pattern     = '(?<![A-Za-z0-9+/=])(?=[A-Za-z0-9+/=]*[A-Z])(?=[A-Za-z0-9+/=]*[0-9])([A-Za-z0-9+/]{15,}={1,2})(?![A-Za-z0-9+/=])'
        ValueGroup  = 1
        BenignPrefixes = @('wamid.', 'sha512-', 'sha256-')
        Description = 'base64-shaped token'
    },
    @{
        Surface     = '.'
        Pattern     = '(eyJ[A-Za-z0-9_\-]{20,}\.[A-Za-z0-9_\-]{10,})'
        ValueGroup  = 1
        Description = 'JWT token literal'
    },
    @{
        Surface     = '.'
        Pattern     = '(-----BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY-----)'
        ValueGroup  = 1
        Description = 'private key block'
    }
)

# Files that must never be tracked with a real (non-example) name.
$forbiddenTracked = @(
    @{ Pattern = '(^|[/\\])\.env$';                    Description = 'tracked .env file' },
    @{ Pattern = '(^|[/\\])\.env\.(local|development|production)$'; Description = 'tracked environment file' }
)

$violations = [System.Collections.Generic.List[string]]::new()

foreach ($file in $tracked) {
    $normalized = $file -replace '\\', '/'

    foreach ($forbidden in $forbiddenTracked) {
        if ($normalized -match $forbidden.Pattern) {
            $violations.Add("${file}: ${($forbidden.Description)}")
        }
    }

    $applicable = @($rules | Where-Object { $normalized -match $_.Surface })
    if ($applicable.Count -eq 0) { continue }

    $path = Join-Path $repoRoot $file
    if (-not (Test-Path -LiteralPath $path -PathType Leaf)) { continue }

    $content = Get-Content -LiteralPath $path -Raw -Encoding UTF8
    if ([string]::IsNullOrEmpty($content)) { continue }

    $lineNumber = 0
    foreach ($line in ($content -split "`r?`n")) {
        $lineNumber++

        foreach ($rule in $applicable) {
            $matches = [regex]::Matches($line, $rule.Pattern)
            foreach ($match in $matches) {
                $value = $match.Groups[$rule.ValueGroup].Value
                if (Test-Placeholder -Value $value) { continue }

                if ($rule.ContainsKey('BenignPrefixes')) {
                    $start = $match.Groups[$rule.ValueGroup].Index
                    $benign = $false
                    foreach ($prefix in $rule.BenignPrefixes) {
                        $from = $start - $prefix.Length
                        if ($from -ge 0 -and $line.Substring($from, $prefix.Length) -eq $prefix) { $benign = $true }
                    }
                    if ($benign) { continue }
                }

                $redacted = if ($value.Length -le 4) { '****' } else { $value.Substring(0, 4) + '****' }
                $violations.Add("${file}:${lineNumber}: $($rule.Description) '$redacted'")
            }
        }
    }
}

if ($violations.Count -gt 0) {
    Write-Host ''
    Write-Host 'Secret check FAILED' -ForegroundColor Red
    Write-Host ''
    foreach ($violation in $violations) {
        Write-Host "  $violation" -ForegroundColor Red
    }
    Write-Host ''
    Write-Host "Found $($violations.Count) violation(s). Move the value to an environment variable and rotate it." -ForegroundColor Red
    Write-Host ''
    exit 1
}

Write-Host "Secret check OK: no hardcoded credentials in $($tracked.Count) tracked files." -ForegroundColor Green
exit 0
