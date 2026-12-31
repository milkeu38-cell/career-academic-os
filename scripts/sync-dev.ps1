<#
.SYNOPSIS
  Career & Academic OS v10.1 — 다른 PC에서 1클릭 개발 재개 동기화 스크립트

.DESCRIPTION
  1) git pull --rebase --autostash origin main 실행
  2) package-lock.json 변경 감지 시 자동으로 npm ci 재실행
  3) bot/requirements.txt 변경 감지 시 자동으로 pip install 재실행
  4) npx tsc --noEmit + npm test + python bot unittest 스모크 확인
  5) -StartDev 지정 시 npm run dev 즉시 실행

.EXAMPLE
  powershell -ExecutionPolicy Bypass -File .\scripts\sync-dev.ps1
  powershell -ExecutionPolicy Bypass -File .\scripts\sync-dev.ps1 -StartDev
#>
[CmdletBinding()]
param(
  [switch]$SkipTests,
  [switch]$StartDev
)

$ErrorActionPreference = "Stop"

function Get-FileSha256Safe([string]$Path) {
  if (-not (Test-Path $Path)) { return "" }
  return (Get-FileHash -Path $Path -Algorithm SHA256).Hash
}

function Get-PythonCommand {
  foreach ($cand in @("python", "python3", "py")) {
    if ($null -eq (Get-Command $cand -ErrorAction SilentlyContinue)) { continue }
    $verOut = if ($cand -eq "py") { & py -3 --version 2>&1 } else { & $cand --version 2>&1 }
    if ("$verOut" -match 'Python\s+(\d+)\.(\d+)') {
      return @{ Cmd = $cand; Args = $(if ($cand -eq "py") { @("-3") } else { @() }) }
    }
  }
  return $null
}

$repoRoot = Split-Path -Parent $PSScriptRoot
if (-not (Test-Path (Join-Path $repoRoot "package.json"))) {
  $repoRoot = (Get-Location).Path
}

Push-Location $repoRoot
try {
  Write-Host "==> 1/4 Git 동기화 (git pull --rebase --autostash origin main)" -ForegroundColor Cyan
  $lockBefore = Get-FileSha256Safe "package-lock.json"
  $reqBefore = Get-FileSha256Safe "bot\requirements.txt"

  & git pull --rebase --autostash origin main
  if ($LASTEXITCODE -ne 0) { throw "git pull --rebase 실패" }

  $lockAfter = Get-FileSha256Safe "package-lock.json"
  $reqAfter = Get-FileSha256Safe "bot\requirements.txt"

  Write-Host "`n==> 2/4 의존성 변경 감지" -ForegroundColor Cyan
  if (($lockBefore -ne $lockAfter) -or (-not (Test-Path "node_modules"))) {
    Write-Host "  package-lock.json 변경(또는 node_modules 미존재) 감지 -> npm ci 실행" -ForegroundColor Yellow
    & npm ci
    if ($LASTEXITCODE -ne 0) { throw "npm ci 실패" }
  } else {
    Write-Host "  [OK] package-lock.json 변경 없음 (npm ci 생략)" -ForegroundColor Green
  }

  $pyInfo = Get-PythonCommand
  if ($null -ne $pyInfo -and ($reqBefore -ne $reqAfter)) {
    Write-Host "  bot/requirements.txt 변경 감지 -> pip install 실행" -ForegroundColor Yellow
    $pipArgs = @($pyInfo.Args) + @("-m", "pip", "install", "-r", "bot/requirements.txt")
    & $pyInfo.Cmd @pipArgs
    if ($LASTEXITCODE -ne 0) { throw "pip install 실패" }
  } else {
    Write-Host "  [OK] bot/requirements.txt 변경 없음 (pip install 생략)" -ForegroundColor Green
  }

  if (-not $SkipTests) {
    Write-Host "`n==> 3/4 타입 검사 및 단위 테스트 확인" -ForegroundColor Cyan
    & npx tsc --noEmit
    if ($LASTEXITCODE -ne 0) { throw "tsc --noEmit 실패" }
    & npm test
    if ($LASTEXITCODE -ne 0) { throw "npm test 실패" }
    if ($null -ne $pyInfo) {
      $pyTestArgs = @($pyInfo.Args) + @("-m", "unittest", "discover", "-s", "bot/tests", "-v")
      & $pyInfo.Cmd @pyTestArgs
      if ($LASTEXITCODE -ne 0) { throw "Python 봇 테스트 실패" }
    }
  }

  Write-Host "`n==> 4/4 현재 상태 요약" -ForegroundColor Cyan
  & git status -sb
  & git log -n 3 --oneline

  if ($StartDev) {
    Write-Host "`n==> Vite 개발 서버 시작 (npm run dev)" -ForegroundColor Green
    & npm run dev
  } else {
    Write-Host "`n[완료] 개발 준비가 끝났습니다. 'npm run dev'로 즉시 작업을 이어가세요." -ForegroundColor Green
  }
} finally {
  Pop-Location
}
