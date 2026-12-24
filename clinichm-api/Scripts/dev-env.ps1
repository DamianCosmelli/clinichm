# Loads clinichm-api/.env into the current PowerShell session.
#
# Dot-source it so the variables survive:
#   . .\Scripts\dev-env.ps1
#   dotnet run
param(
    [string] $Path = (Join-Path $PSScriptRoot '..\.env')
)

if (-not (Test-Path -LiteralPath $Path)) {
    throw "No .env found at '$Path'. Copy .env.example to .env and fill in every CHANGE_ME value."
}

Get-Content -LiteralPath $Path | ForEach-Object {
    if ($_ -match '^\s*#' -or $_ -match '^\s*$') { return }
    if ($_ -match '^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$') {
        [Environment]::SetEnvironmentVariable($Matches[1], $Matches[2].Trim(), 'Process')
    }
}

Write-Host "Loaded environment variables from $Path" -ForegroundColor Green
