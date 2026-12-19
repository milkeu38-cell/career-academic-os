@echo off
chcp 65001 > nul
set PYTHONUTF8=1
cd /d "%~dp0\.."

echo [%date% %time%] Start Career OS Crawler >> "%TEMP%\career-os-crawler.log"
python bot\crawler.py >> "%TEMP%\career-os-crawler.log" 2>&1
echo [%date% %time%] ExitCode=%ERRORLEVEL% >> "%TEMP%\career-os-crawler.log"