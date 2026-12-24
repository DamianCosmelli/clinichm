#!/usr/bin/env pwsh
<#
.SYNOPSIS
    Fails when the UI README inventory drifts from the code.

.DESCRIPTION
    Compares the counts in clinichm-ui/README.md against the pages,
    components, hooks, models and test files that exist in the repository.
    When -VitestReport points to a Vitest JSON report, it also verifies the
    declared number of test cases.

    Run it before committing:
        pwsh -File clinichm-ui/Scripts/verify-readme-inventory.ps1
        pwsh -File clinichm-ui/Scripts/verify-readme-inventory.ps1 -VitestReport vitest-report.json

    Exit code 0 means the README matches the code. Exit code 1 lists every
    mismatch.
#>
[CmdletBinding()]
param(
    [string] $VitestReport = ''
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

$projectRoot = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$readmePath = Join-Path $projectRoot 'README.md'

$violations = [System.Collections.Generic.List[string]]::new()

if (-not (Test-Path -LiteralPath $readmePath -PathType Leaf)) {
    Write-Error "README not found: $readmePath"
    exit 1
}

$readme = Get-Content -LiteralPath $readmePath -Raw -Encoding UTF8

function Assert-ReadmeCounts {
    param(
        [string] $Pattern,
        [string] $Description,
        [int[]] $Expected
    )

    $match = [regex]::Match($readme, $Pattern)
    if (-not $match.Success) {
        $violations.Add("README: missing $Description (expected pattern '$Pattern')")
        return
    }

    for ($i = 0; $i -lt $Expected.Count; $i++) {
        $declared = $match.Groups[$i + 1].Value
        if ($declared -ne [string]$Expected[$i]) {
            $violations.Add("README: $Description declares $declared, repository has $($Expected[$i])")
        }
    }
}

function Get-SourceFiles {
    param(
        [string] $Path,
        [string] $Filter,
        [switch] $ExcludeTests
    )

    $resolved = Join-Path $projectRoot $Path
    $files = @(Get-ChildItem -LiteralPath $resolved -Recurse -File -Include $Filter)
    if ($ExcludeTests) {
        $files = @($files | Where-Object { $_.Name -notmatch '\.(test|spec)\.' })
    }
    return $files
}

$pageCount = @(Get-ChildItem -LiteralPath (Join-Path $projectRoot 'src\pages') -Recurse -Filter '*.tsx' -File |
    Where-Object { $_.Name -notmatch '\.(test|spec)\.' }).Count
$componentCount = @(Get-ChildItem -LiteralPath (Join-Path $projectRoot 'src\components') -Recurse -Filter '*.tsx' -File |
    Where-Object { $_.Name -notmatch '\.(test|spec)\.' }).Count
$hookCount = @(Get-ChildItem -LiteralPath (Join-Path $projectRoot 'src\hooks') -File |
    Where-Object { $_.Extension -in @('.ts', '.tsx') -and $_.Name -notmatch '\.(test|spec)\.' }).Count
$modelCount = @(Get-ChildItem -LiteralPath (Join-Path $projectRoot 'src\models') -Filter '*.ts' -File |
    Where-Object { $_.Name -notmatch '\.(test|spec)\.' }).Count
$testFiles = @(Get-ChildItem -LiteralPath (Join-Path $projectRoot 'src') -Recurse -File |
    Where-Object { $_.Name -match '\.test\.(ts|tsx)$' })

$testCount = $null
if (-not [string]::IsNullOrWhiteSpace($VitestReport)) {
    if (-not (Test-Path -LiteralPath $VitestReport -PathType Leaf)) {
        $violations.Add("Vitest report not found: $VitestReport")
    } else {
        $report = Get-Content -LiteralPath $VitestReport -Raw -Encoding UTF8 | ConvertFrom-Json
        $testCount = [int]$report.numTotalTests
        if ([int]$report.numFailedTests -ne 0) {
            $violations.Add("Vitest report has $($report.numFailedTests) failed test(s)")
        }
    }
}

Assert-ReadmeCounts -Pattern '\|\s*Páginas\s*\|\s*(\d+)\s*\|' -Description 'page count' -Expected @($pageCount)
Assert-ReadmeCounts -Pattern '\|\s*Componentes\s*\|\s*(\d+)\s*\|' -Description 'component count' -Expected @($componentCount)
Assert-ReadmeCounts -Pattern '\|\s*Hooks\s*\|\s*(\d+)\s*\|' -Description 'hook count' -Expected @($hookCount)
Assert-ReadmeCounts -Pattern '\|\s*Modelos\s*\|\s*(\d+)\s*\|' -Description 'model count' -Expected @($modelCount)
Assert-ReadmeCounts -Pattern '\|\s*Archivos de prueba\s*\|\s*(\d+)\s*\|' -Description 'test file count' -Expected @($testFiles.Count)
Assert-ReadmeCounts -Pattern '\((\d+) modelos\)' -Description 'models tree entry' -Expected @($modelCount)

if ($null -ne $testCount) {
    Assert-ReadmeCounts -Pattern '\|\s*Pruebas\s*\|\s*(\d+)\s*\|' -Description 'test case count' -Expected @($testCount)
    Assert-ReadmeCounts -Pattern '(\d+) archivos / (\d+) pruebas en verde' -Description 'test verification table' -Expected @($testFiles.Count, $testCount)
} else {
    Assert-ReadmeCounts -Pattern '(\d+) archivos / (\d+) pruebas en verde' -Description 'test file count in verification table' -Expected @($testFiles.Count, [int]([regex]::Match($readme, '(\d+) archivos / (\d+) pruebas en verde').Groups[2].Value))
    Write-Host 'Note: test case total not verified; pass -VitestReport <json> to check it.'
}

if ($violations.Count -gt 0) {
    Write-Host ''
    Write-Host 'README inventory check FAILED' -ForegroundColor Red
    Write-Host ''
    foreach ($violation in $violations) {
        Write-Host "  $violation" -ForegroundColor Red
    }
    Write-Host ''
    Write-Host "Found $($violations.Count) mismatch(es). Update clinichm-ui/README.md to match the code." -ForegroundColor Red
    Write-Host ''
    exit 1
}

$summary = "README inventory OK: {0} pages, {1} components, {2} hooks, {3} models, {4} test files" -f `
    $pageCount, $componentCount, $hookCount, $modelCount, $testFiles.Count
if ($null -ne $testCount) { $summary += " / $testCount cases" }
Write-Host "$summary." -ForegroundColor Green
exit 0
