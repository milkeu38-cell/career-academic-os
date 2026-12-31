<#
.SYNOPSIS
  Career & Academic OS v10.1 — 새 Windows PC 1클릭 개발 환경 부트스트랩 스크립트

.DESCRIPTION
  1) Git / Node.js 22+ / Python 3.11+ 설치 및 최소 버전 점검 (-AutoInstall 시 winget 자동 설치)
  2) 저장소 clone 또는 git pull --rebase --autostash origin main 동기화
  3) npm ci + pip install -r bot/requirements.txt 자동 설치
  4) bot/.env 미존재 시 bot/.env.example 템플릿 자동 복사 (기존 파일 절대 덮어쓰지 않음)
  5) npx tsc --noEmit, npm test, python unittest 스모크 검증
  6) -StartDev 지정 시 즉시 npm run dev 실행

.EXAMPLE
  powershell -ExecutionPolicy Bypass -File .\scripts\bootstrap.ps1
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
    Write-Fail "$DisplayName 설치 필요하지만 winget을 찾을 수 없습니다. 수동으로 설치해 주세요."
    return $false
  }
  Write-Host "  winget으로 $DisplayName ($PackageId) 설치 중..." -ForegroundColor Yellow
  & winget install --id $PackageId -e --accept-source-agreements --accept-package-agreements
  return ($LASTEXITCODE -eq 0)
}

function Get-NodeMajorVersion {
  if (-not (Test-CommandExists "node")) { return 0 }
  $raw = (& node -v 2>$null).Trim()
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

Write-Host "============================================================" -ForegroundColor Magenta
Write-Host " Career & Academic OS v10.1 — Windows Bootstrap" -ForegroundColor Magenta
Write-Host "============================================================" -ForegroundColor Magenta

# 1. Toolchain verification
Write-Step "1/5 필수 런타임 점검 (Git / Node.js 22+ / Python 3.11+)"
$missing = @()

if (Test-CommandExists "git") {
  Write-Ok ("Git: " + (& git --version))
} else {
  if ($AutoInstall) {
    if (-not (Try-WingetInstall "Git.Git" "Git")) { $missing += "Git (winget install -e --id Git.Git)" }
  } else {
    $missing += "Git (winget install -e --id Git.Git)"
  }
}

$nodeMajor = Get-NodeMajorVersion
if ($nodeMajor -ge 22) {
  Write-Ok ("Node.js: " + (& node -v))
} else {
  if ($AutoInstall) {
    if (-not (Try-WingetInstall "OpenJS.NodeJS.LTS" "Node.js 22+ LTS")) {
      $missing += "Node.js 22+ (winget install -e --id OpenJS.NodeJS.LTS)"
    }
  } else {
    $missing += "Node.js 22+ (현재 v$nodeMajor — winget install -e --id OpenJS.NodeJS.LTS)"
  }
}

$pyInfo = Get-PythonCommand
if ($null -ne $pyInfo) {
  Write-Ok ("Python: " + $pyInfo.Version + " (" + $pyInfo.Cmd + ")")
} else {
  if ($AutoInstall) {
    if (-not (Try-WingetInstall "Python.Python.3.12" "Python 3.12")) {
      $missing += "Python 3.11+ (winget install -e --id Python.Python.3.12)"
    }
  } else {
    $missing += "Python 3.11+ (winget install -e --id Python.Python.3.12)"
  }
}

if ($missing.Count -gt 0) {
  Write-Fail "누락되었거나 버전이 낮은 도구가 있습니다:"
  foreach ($item in $missing) {
    Write-Host "    - $item" -ForegroundColor Yellow
  }
  Write-Host "`n  자동 설치를 원하면 '-AutoInstall' 스위치를 붙여 다시 실행하거나 위 winget 명령을 실행한 뒤 새 터미널에서 재시도하세요." -ForegroundColor Gray
  exit 1
}

if ($AutoInstall) {
  # Refresh PATH for current session after winget installs
  $env:Path = [System.Environment]::GetEnvironmentVariable("Path", "Machine") + ";" + [System.Environment]::GetEnvironmentVariable("Path", "User")
  $pyInfo = Get-PythonCommand
}

# 2. Resolve repository directory (use existing repo if script is inside it)
Write-Step "2/5 저장소 동기화"
$scriptRepoRoot = $null
if ($PSScriptRoot) {
  $candRoot = Split-Path -Parent $PSScriptRoot
  if (Test-Path (Join-Path $candRoot "package.json")) {
    $scriptRepoRoot = $candRoot
  }
}

if ([string]::IsNullOrWhiteSpace($TargetDir)) {
  if ($scriptRepoRoot) {
    $TargetDir = $scriptRepoRoot
  } else {
    $TargetDir = Join-Path $HOME "career-academic-os"
  }
}

if (Test-Path (Join-Path $TargetDir ".git")) {
  Write-Ok "기존 저장소 감지: $TargetDir"
  Push-Location $TargetDir
  try {
    & git pull --rebase --autostash origin main
    if ($LASTEXITCODE -ne 0) { throw "git pull --rebase 실패" }
    Write-Ok "origin/main 최신 동기화 완료"
  } finally {
    Pop-Location
  }
} else {
  Write-Host "  저장소를 클론합니다: $RepoUrl -> $TargetDir"
  & git clone $RepoUrl $TargetDir
  if ($LASTEXITCODE -ne 0) { throw "git clone 실패" }
  Write-Ok "저장소 클론 완료"
}

Push-Location $TargetDir
try {
  # 3. Install frontend & Python bot dependencies
  Write-Step "3/5 프런트엔드(npm ci) 및 Python 봇 의존성 설치"
  if (Test-Path "package-lock.json") {
    & npm ci
  } else {
    & npm install
  }
  if ($LASTEXITCODE -ne 0) { throw "npm 패키지 설치 실패" }
  Write-Ok "Node 패키지 설치 완료"

  if ($null -ne $pyInfo -and (Test-Path "bot\requirements.txt")) {
    $pipArgs = @($pyInfo.Args) + @("-m", "pip", "install", "-r", "bot/requirements.txt")
    & $pyInfo.Cmd @pipArgs
    if ($LASTEXITCODE -ne 0) { throw "pip install 실패" }
    Write-Ok "Python 봇 의존성 설치 완료"
  }

  # 4. Prepare local bot/.env template safely (never overwrite existing secrets)
  Write-Step "4/5 로컬 봇 환경 파일 점검 (bot/.env)"
  if (-not (Test-Path "bot\.env") -and (Test-Path "bot\.env.example")) {
    Copy-Item "bot\.env.example" "bot\.env"
    Write-Ok "bot/.env.example -> bot/.env 복사 완료 (필요 시 로컬 키 입력)"
  } elseif (Test-Path "bot\.env") {
    Write-Ok "기존 bot/.env 유지됨"
  }

  # 5. Smoke verification
  if (-not $SkipTests) {
    Write-Step "5/5 타입 체크 및 테스트 스모크 검증"
    & npx tsc --noEmit
    if ($LASTEXITCODE -ne 0) { throw "TypeScript 타입 체크 실패" }
    Write-Ok "tsc --noEmit 통과 (0 errors)"

    & npm test
    if ($LASTEXITCODE -ne 0) { throw "Vitest 단위 테스트 실패" }
    Write-Ok "Vitest 프런트 테스트 통과"

    if ($null -ne $pyInfo) {
      $pyTestArgs = @($pyInfo.Args) + @("-m", "unittest", "discover", "-s", "bot/tests", "-v")
      & $pyInfo.Cmd @pyTestArgs
      if ($LASTEXITCODE -ne 0) { throw "Python 봇 테스트 실패" }
      Write-Ok "Python 봇 단위 테스트 통과"
    }
  } else {
    Write-Warn "SkipTests 옵션으로 스모크 테스트를 건너뛰었습니다."
  }

  Write-Host "`n============================================================" -ForegroundColor Green
  Write-Host " 부트스트랩 완료! 다음 명령으로 로컬 서버를 시작하세요:" -ForegroundColor Green
  Write-Host "   cd `"$TargetDir`"" -ForegroundColor White
  Write-Host "   npm run dev" -ForegroundColor White
  Write-Host "   (앱 우측 상단 [☁️ 클라우드 동기화]에서 5초 페어링 코드 입력 시 데이터 즉시 복원)" -ForegroundColor Gray
  Write-Host "============================================================" -ForegroundColor Green

  if ($StartDev) {
    Write-Step "Vite 개발 서버 시작 (npm run dev)"
    & npm run dev
  }
} finally {
  Pop-Location
}
