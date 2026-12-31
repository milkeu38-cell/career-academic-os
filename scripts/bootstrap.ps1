<#
.SYNOPSIS
  Career & Academic OS v10.2 - One-line Windows Bootstrap Script

.DESCRIPTION
  Supports both remote one-line execution (irm ... | iex) on a fresh Windows PC
  and local execution (-File .\scripts\bootstrap.ps1):
  1) Verifies Git, Node.js 22+, and Python 3.11+ (optional -AutoInstall via winget)
  2) Clones repo to $HOME\career-academic-os (or pulls if already cloned)
  3) Installs frontend (npm ci) and Python bot (pip install -r bot/requirements.txt)
  4) Prepares bot/.env safely (preserves existing secrets; hints env:pull when vault cache exists)
  5) Runs smoke checks: npx tsc --noEmit, npm test, python bot unittest

.EXAMPLE
  irm https://raw.githubusercontent.com/milkeu38-cell/career-academic-os/main/scripts/bootstrap.ps1 | iex
  powershell -ExecutionPolicy Bypass -File .\scripts\bootstrap.ps1 -AutoInstall -StartDev
#>
[CmdletBinding()]
param(
  [string]$RepoUrl = "https://github.com/milkeu38-cell/career-academic-os.git",
  [string]$TargetDir = "",
  [switch]$AutoInstall,
  [switch]$SkipTests,
  [switch]$StartDev
)

$ErrorActionPreference = "Stop"

# Optional environment overrides for `irm ... | iex` one-line invocations
if ([string]::IsNullOrWhiteSpace($TargetDir) -and -not [string]::IsNullOrWhiteSpace($env:CAOS_TARGET_DIR)) {
  $TargetDir = $env:CAOS_TARGET_DIR
}
if (-not $AutoInstall -and $env:CAOS_AUTO_INSTALL -eq "1") {
  $AutoInstall = $true
}
if (-not $SkipTests -and $env:CAOS_SKIP_TESTS -eq "1") {
  $SkipTests = $true
}
if (-not $StartDev -and $env:CAOS_START_DEV -eq "1") {
  $StartDev = $true
}

$IsRemoteIex = [string]::IsNullOrEmpty($PSCommandPath)

function Exit-Bootstrap([int]$Code, [string]$Reason = "") {
  if ($IsRemoteIex) {
    if ($Code -ne 0) {
      if ([string]::IsNullOrWhiteSpace($Reason)) {
        $Reason = "Bootstrap stopped (exit code: $Code)."
      }
      Write-Host "`n  [STOP] $Reason" -ForegroundColor Red
      return $false
    }
    return $true
  }
  exit $Code
}

function Write-Step([string]$Msg) {
  Write-Host "`n==> $Msg" -ForegroundColor Cyan
}

function Write-Ok([string]$Msg) {
  Write-Host "  [OK] $Msg" -ForegroundColor Green
}

function Write-Warn([string]$Msg) {
  Write-Host "  [WARN] $Msg" -ForegroundColor Yellow
}

function Write-Fail([string]$Msg) {
  Write-Host "  [ERROR] $Msg" -ForegroundColor Red
}

function Test-CommandExists([string]$Name) {
  return $null -ne (Get-Command $Name -ErrorAction SilentlyContinue)
}

function Try-WingetInstall([string]$PackageId, [string]$DisplayName) {
  if (-not (Test-CommandExists "winget")) {
    Write-Fail "$DisplayName is required, but winget was not found. Please install manually."
    return $false
  }
  Write-Host "  Installing $DisplayName ($PackageId) via winget..." -ForegroundColor Yellow
  & winget install --id $PackageId -e --accept-source-agreements --accept-package-agreements
  return ($LASTEXITCODE -eq 0)
}

function Refresh-SessionPath {
  $machinePath = [System.Environment]::GetEnvironmentVariable("Path", "Machine")
  $userPath = [System.Environment]::GetEnvironmentVariable("Path", "User")
  $env:Path = "$machinePath;$userPath"
}

function Get-NodeMajorVersion {
  if (-not (Test-CommandExists "node")) { return 0 }
  $raw = "$((& node -v 2>$null))".Trim()
  if ($raw -match '^v(\d+)\.') { return [int]$Matches[1] }
  return 0
}

function Get-PythonCommand {
  foreach ($cand in @("python", "python3", "py")) {
    if (-not (Test-CommandExists $cand)) { continue }
    $verOut = if ($cand -eq "py") { & py -3 --version 2>&1 } else { & $cand --version 2>&1 }
    if ("$verOut" -match 'Python\s+(\d+)\.(\d+)') {
      $maj = [int]$Matches[1]
      $min = [int]$Matches[2]
      if ($maj -gt 3 -or ($maj -eq 3 -and $min -ge 11)) {
        return @{ Cmd = $cand; Args = $(if ($cand -eq "py") { @("-3") } else { @() }); Version = "$maj.$min" }
      }
    }
  }
  return $null
}

function Test-IsCareerOsRepo([string]$Dir) {
  if ([string]::IsNullOrWhiteSpace($Dir)) { return $false }
  $pkgPath = Join-Path $Dir "package.json"
  if (-not (Test-Path $pkgPath)) { return $false }
  try {
    $raw = Get-Content -Path $pkgPath -Raw -ErrorAction Stop
    return ($raw -match '"name"\s*:\s*"career-academic-os"')
  } catch {
    return $false
  }
}

Write-Host "============================================================" -ForegroundColor Magenta
Write-Host " Career & Academic OS v10.2 - Windows Bootstrap" -ForegroundColor Magenta
Write-Host "============================================================" -ForegroundColor Magenta

# 1. Toolchain verification
Write-Step "1/5 Checking required runtimes (Git / Node.js 22+ / Python 3.11+)"
$missing = @()
$installedAny = $false

if (Test-CommandExists "git") {
  Write-Ok ("Git: " + (& git --version))
} else {
  if ($AutoInstall) {
    if (Try-WingetInstall "Git.Git" "Git") { $installedAny = $true }
    else { $missing += "Git (winget install -e --id Git.Git)" }
  } else {
    $missing += "Git (winget install -e --id Git.Git)"
  }
}

$nodeMajor = Get-NodeMajorVersion
if ($nodeMajor -ge 22) {
  Write-Ok ("Node.js: " + (& node -v))
} else {
  if ($AutoInstall) {
    if (Try-WingetInstall "OpenJS.NodeJS.LTS" "Node.js 22+ LTS") { $installedAny = $true }
    else { $missing += "Node.js 22+ (winget install -e --id OpenJS.NodeJS.LTS)" }
  } else {
    $missing += "Node.js 22+ (detected v$nodeMajor - winget install -e --id OpenJS.NodeJS.LTS)"
  }
}

$pyInfo = Get-PythonCommand
if ($null -ne $pyInfo) {
  Write-Ok ("Python: " + $pyInfo.Version + " (" + $pyInfo.Cmd + ")")
} else {
  if ($AutoInstall) {
    if (Try-WingetInstall "Python.Python.3.12" "Python 3.12") { $installedAny = $true }
    else { $missing += "Python 3.11+ (winget install -e --id Python.Python.3.12)" }
  } else {
    $missing += "Python 3.11+ (winget install -e --id Python.Python.3.12)"
  }
}

if ($installedAny) {
  Refresh-SessionPath
  $pyInfo = Get-PythonCommand
}

if ($missing.Count -gt 0) {
  Write-Fail "Missing or outdated tools detected:"
  foreach ($item in $missing) {
    Write-Host "    - $item" -ForegroundColor Yellow
  }
  Write-Host "`n  Tip: For one-line auto-install, run:" -ForegroundColor Gray
  Write-Host '    $env:CAOS_AUTO_INSTALL="1"; irm https://raw.githubusercontent.com/milkeu38-cell/career-academic-os/main/scripts/bootstrap.ps1 | iex' -ForegroundColor White
  $null = Exit-Bootstrap 1 "Install the required tools above and re-run bootstrap."
  return
}

# 2. Resolve repository directory (safe even when $PSScriptRoot is empty under irm | iex)
Write-Step "2/5 Resolving and syncing repository"
$userHome = if (-not [string]::IsNullOrWhiteSpace($HOME)) { $HOME } else { $env:USERPROFILE }
$scriptRepoRoot = $null

if (-not [string]::IsNullOrWhiteSpace($PSScriptRoot)) {
  $candRoot = Split-Path -Parent $PSScriptRoot
  if (Test-IsCareerOsRepo $candRoot) {
    $scriptRepoRoot = $candRoot
  }
}

if ([string]::IsNullOrWhiteSpace($TargetDir)) {
  if ($scriptRepoRoot) {
    $TargetDir = $scriptRepoRoot
  } elseif (Test-IsCareerOsRepo ((Get-Location).Path)) {
    $TargetDir = (Get-Location).Path
  } else {
    $TargetDir = Join-Path $userHome "career-academic-os"
  }
}

if (Test-Path (Join-Path $TargetDir ".git")) {
  Write-Ok "Existing repository detected: $TargetDir"
  Push-Location $TargetDir
  try {
    & git pull --rebase --autostash origin main
    if ($LASTEXITCODE -ne 0) { throw "git pull --rebase failed" }
    Write-Ok "Synced with origin/main"
  } finally {
    Pop-Location
  }
} else {
  if (Test-Path $TargetDir) {
    $existingItems = @(Get-ChildItem -Force -Path $TargetDir -ErrorAction SilentlyContinue)
    if ($existingItems.Count -gt 0) {
      Write-Fail "Target directory exists and is not a git repo: $TargetDir"
      $null = Exit-Bootstrap 1 "Choose an empty folder with -TargetDir or `$env:CAOS_TARGET_DIR."
      return
    }
  }
  Write-Host "  Cloning repository: $RepoUrl -> $TargetDir"
  & git clone $RepoUrl $TargetDir
  if ($LASTEXITCODE -ne 0) { throw "git clone failed" }
  Write-Ok "Repository cloned to $TargetDir"
}

Push-Location $TargetDir
try {
  # 3. Install frontend & Python bot dependencies
  Write-Step "3/5 Installing Node (npm ci) and Python bot dependencies"
  if (Test-Path "package-lock.json") {
    & npm ci
  } else {
    & npm install
  }
  if ($LASTEXITCODE -ne 0) { throw "npm dependency installation failed" }
  Write-Ok "Node packages installed"

  if ($null -ne $pyInfo -and (Test-Path "bot\requirements.txt")) {
    $pipArgs = @($pyInfo.Args) + @("-m", "pip", "install", "-r", "bot/requirements.txt")
    & $pyInfo.Cmd @pipArgs
    if ($LASTEXITCODE -ne 0) { throw "pip install failed" }
    Write-Ok "Python bot dependencies installed"
  }

  # 4. Prepare local bot/.env safely (never overwrite existing secrets)
  Write-Step "4/5 Checking local bot environment (bot/.env)"
  $vaultCachePath = Join-Path $userHome ".caos-env-vault.json"
  if (Test-Path "bot\.env") {
    Write-Ok "Existing bot/.env preserved"
  } elseif (Test-Path $vaultCachePath) {
    Write-Ok "E2EE vault cache found at ~/.caos-env-vault.json - run 'npm run env:pull' to restore bot/.env"
  } elseif (Test-Path "bot\.env.example") {
    Copy-Item "bot\.env.example" "bot\.env"
    Write-Ok "Copied bot/.env.example -> bot/.env (or run 'npm run env:setup' + 'npm run env:pull' for E2EE sync)"
  }

  # 5. Smoke verification
  if (-not $SkipTests) {
    Write-Step "5/5 Running smoke verification (typecheck + frontend & bot tests)"
    & npx tsc --noEmit
    if ($LASTEXITCODE -ne 0) { throw "TypeScript typecheck failed" }
    Write-Ok "npx tsc --noEmit passed (0 errors)"

    & npm test
    if ($LASTEXITCODE -ne 0) { throw "Vitest unit tests failed" }
    Write-Ok "Vitest frontend tests passed"

    if ($null -ne $pyInfo) {
      $pyTestArgs = @($pyInfo.Args) + @("-m", "unittest", "discover", "-s", "bot/tests", "-v")
      & $pyInfo.Cmd @pyTestArgs
      if ($LASTEXITCODE -ne 0) { throw "Python bot unit tests failed" }
      Write-Ok "Python bot unit tests passed"
    }
  } else {
    Write-Warn "Skipped smoke tests (-SkipTests)."
  }

  Write-Host "`n============================================================" -ForegroundColor Green
  Write-Host " Bootstrap complete! Next steps:" -ForegroundColor Green
  Write-Host "   cd `"$TargetDir`"" -ForegroundColor White
  Write-Host "   npm run dev                 # Start local dev server" -ForegroundColor White
  Write-Host "   npm run env:setup           # Pair E2EE bot/.env vault" -ForegroundColor White
  Write-Host "   npm run env:pull            # Pull encrypted bot/.env" -ForegroundColor White
  Write-Host "   npm run ship -- `"message`"   # Gated auto-ship to GitHub" -ForegroundColor White
  Write-Host "============================================================" -ForegroundColor Green

  if ($StartDev) {
    Write-Step "Starting Vite dev server (npm run dev)"
    & npm run dev
  }
} finally {
  Pop-Location
}
