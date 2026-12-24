#!/usr/bin/env pwsh
<#
.SYNOPSIS
    Fails when the API README inventory drifts from the code.

.DESCRIPTION
    Compares the counts and endpoint table in clinichm-api/README.md against
    the controllers, services, repositories, models, DbSets, DTOs and tests
    that exist in the repository.

    Run it before committing:
        pwsh -File clinichm-api/Scripts/verify-readme-inventory.ps1

    Exit code 0 means the README matches the code. Exit code 1 lists every
    mismatch.
#>
[CmdletBinding()]
param()

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

$projectRoot = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$testsRoot = (Resolve-Path (Join-Path $projectRoot '..\clinichm-api.Tests')).Path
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

$controllerFiles = @(Get-ChildItem -LiteralPath (Join-Path $projectRoot 'Controllers') -Filter '*Controller.cs' -File)
$serviceInterfaces = @(Get-ChildItem -LiteralPath (Join-Path $projectRoot 'Services') -Filter 'I*.cs' -File)
$serviceImpls = @(Get-ChildItem -LiteralPath (Join-Path $projectRoot 'Services\Implements') -Filter '*.cs' -File)
$repositoryFiles = @(Get-ChildItem -LiteralPath (Join-Path $projectRoot 'Repositories') -Filter '*.cs' -File)
$repositoryInterfaces = @($repositoryFiles | Where-Object { $_.Name -match '^I.*\.cs$' })
$repositoryImpls = @($repositoryFiles | Where-Object { $_.Name -notmatch '^I.*\.cs$' })
$modelCount = @(Get-ChildItem -LiteralPath (Join-Path $projectRoot 'Models') -Filter '*.cs' -File).Count
$dtoCount = @(Get-ChildItem -LiteralPath (Join-Path $projectRoot 'DTOs') -Filter '*.cs' -File).Count

$dbContext = Get-Content -LiteralPath (Join-Path $projectRoot 'Data\AppDbContext.cs') -Raw -Encoding UTF8
$dbSetCount = ([regex]::Matches($dbContext, 'public\s+DbSet<')).Count

$testFiles = @(Get-ChildItem -LiteralPath $testsRoot -Recurse -Filter '*.cs' -File |
    Where-Object { $_.FullName -notmatch '[\\/](bin|obj)[\\/]' })
$factCount = 0
$inlineDataCount = 0
foreach ($file in $testFiles) {
    $content = Get-Content -LiteralPath $file.FullName -Raw -Encoding UTF8
    $factCount += ([regex]::Matches($content, '\[Fact\]')).Count
    $inlineDataCount += ([regex]::Matches($content, '\[InlineData')).Count
}
$caseCount = $factCount + $inlineDataCount

$integrationRoot = Join-Path $testsRoot 'Integration'
$integrationFacts = 0
$integrationInline = 0
foreach ($file in @(Get-ChildItem -LiteralPath $integrationRoot -Filter '*.cs' -File)) {
    $content = Get-Content -LiteralPath $file.FullName -Raw -Encoding UTF8
    $integrationFacts += ([regex]::Matches($content, '\[Fact\]')).Count
    $integrationInline += ([regex]::Matches($content, '\[InlineData')).Count
}
$integrationCases = $integrationFacts + $integrationInline

if ($serviceInterfaces.Count -ne $serviceImpls.Count) {
    $violations.Add("Services: $($serviceInterfaces.Count) interfaces and $($serviceImpls.Count) implementations are not paired")
}

Assert-ReadmeCounts -Pattern 'Controllers \((\d+)\)' -Description 'controller count' -Expected @($controllerFiles.Count)
Assert-ReadmeCounts -Pattern '(\d+)\s+controladores REST' -Description 'controller tree entry' -Expected @($controllerFiles.Count)
Assert-ReadmeCounts -Pattern 'Services \((\d+) interfaces/impl\.\)' -Description 'service count' -Expected @($serviceInterfaces.Count)
Assert-ReadmeCounts -Pattern '(\d+)\s+implementaciones concretas' -Description 'service implementation count' -Expected @($serviceImpls.Count)
Assert-ReadmeCounts -Pattern 'Repositories \((\d+) genéricos/específicos\)' -Description 'repository count' -Expected @($repositoryInterfaces.Count)
Assert-ReadmeCounts -Pattern '(\d+) interfaces, (\d+) implementaciones' -Description 'repository interfaces/implementations' -Expected @($repositoryInterfaces.Count, $repositoryImpls.Count)
Assert-ReadmeCounts -Pattern '(\d+) modelos de persistencia \((\d+) DbSet\)' -Description 'model and DbSet tree entry' -Expected @($modelCount, $dbSetCount)
Assert-ReadmeCounts -Pattern 'DbContext / EF Core \((\d+) DbSets\)' -Description 'DbContext DbSet count' -Expected @($dbSetCount)
Assert-ReadmeCounts -Pattern 'DTOs/\s*#\s*(\d+) archivos de DTOs' -Description 'DTO file count' -Expected @($dtoCount)
Assert-ReadmeCounts -Pattern '(\d+)\s+archivos\s*/\s*(\d+)\s+casos' -Description 'test files/cases' -Expected @($testFiles.Count, $caseCount)
Assert-ReadmeCounts -Pattern '\*\*(\d+) casos\*\*' -Description 'test case total' -Expected @($caseCount)
Assert-ReadmeCounts -Pattern '(\d+) total \((\d+) pasan, 0 fallan\)' -Description 'test verification table' -Expected @($caseCount, $caseCount)
Assert-ReadmeCounts -Pattern '\|\s*Integración\s*\|[^|]+\|\s*(\d+)/(\d+) en verde\s*\|' -Description 'integration verification table' -Expected @($integrationCases, $integrationCases)

if (-not [regex]::IsMatch($readme, 'clinichm-api\.Tests/')) {
    $violations.Add('README: must document the sibling test project clinichm-api.Tests/')
}
if ($readme -match 'anidado en el proyecto API') {
    $violations.Add('README: still describes Tests/ as nested inside the API project')
}

$sectionMatch = [regex]::Match($readme, '(?ms)^## Endpoints API\s*\r?\n(.*?)(?=^## |\z)')
if (-not $sectionMatch.Success) {
    $violations.Add('README: missing "## Endpoints API" section')
} else {
    $lines = $sectionMatch.Groups[1].Value -split "\r?\n"
    $rows = [System.Collections.Generic.List[object]]::new()
    foreach ($line in $lines) {
        $rowMatch = [regex]::Match($line, '^\|\s*[^|]+\|\s*`([^`]+)`\s*\|')
        if ($rowMatch.Success) {
            $rows.Add([pscustomobject]@{ Path = $rowMatch.Groups[1].Value.Trim() })
        }
    }

    if ($rows.Count -eq 0) {
        $violations.Add('README: the endpoint table has no rows')
    }

    $controllerRoutes = [System.Collections.Generic.List[object]]::new()
    foreach ($file in $controllerFiles) {
        $content = Get-Content -LiteralPath $file.FullName -Raw -Encoding UTF8
        $routeMatch = [regex]::Match($content, '\[Route\("([^"]+)"\)\]')
        if (-not $routeMatch.Success) {
            $violations.Add("Controller $($file.Name) has no [Route] attribute")
            continue
        }

        $name = $file.BaseName -replace 'Controller$', ''
        $route = $routeMatch.Groups[1].Value
        $base = '/' + $route.Replace('[controller]', $name).TrimStart('/')
        $controllerRoutes.Add([pscustomobject]@{
                Name      = $file.Name
                Base      = $base
                Templated = $route -match '\[controller\]'
            })
    }

    $seenPaths = @{}
    foreach ($row in $rows) {
        if ($seenPaths.ContainsKey($row.Path)) {
            $violations.Add("README: duplicate endpoint row '$($row.Path)'")
        }
        $seenPaths[$row.Path] = $true

        $matched = $false
        foreach ($controller in $controllerRoutes) {
            if ($controller.Templated) {
                if ($row.Path -eq $controller.Base) { $matched = $true; break }
            } else {
                if ($row.Path -eq $controller.Base -or $row.Path.StartsWith($controller.Base + '/')) { $matched = $true; break }
            }
        }
        if (-not $matched) {
            $violations.Add("README: endpoint '$($row.Path)' has no matching controller route")
        }
    }

    foreach ($controller in $controllerRoutes) {
        $covered = $false
        foreach ($row in $rows) {
            if ($controller.Templated) {
                if ($row.Path -eq $controller.Base) { $covered = $true; break }
            } else {
                if ($row.Path -eq $controller.Base -or $row.Path.StartsWith($controller.Base + '/')) { $covered = $true; break }
            }
        }
        if (-not $covered) {
            $violations.Add("README: controller $($controller.Name) ($($controller.Base)) is missing from the endpoint table")
        }
    }
}

if ($violations.Count -gt 0) {
    Write-Host ''
    Write-Host 'README inventory check FAILED' -ForegroundColor Red
    Write-Host ''
    foreach ($violation in $violations) {
        Write-Host "  $violation" -ForegroundColor Red
    }
    Write-Host ''
    Write-Host "Found $($violations.Count) mismatch(es). Update clinichm-api/README.md to match the code." -ForegroundColor Red
    Write-Host ''
    exit 1
}

Write-Host ("README inventory OK: {0} controllers, {1} services, {2} repositories, {3} models, {4} DbSets, {5} DTOs, {6} test files / {7} cases ({8} integration)." -f `
        $controllerFiles.Count, $serviceInterfaces.Count, $repositoryInterfaces.Count, $modelCount, $dbSetCount, $dtoCount, $testFiles.Count, $caseCount, $integrationCases) -ForegroundColor Green
exit 0
