@echo off
setlocal
pushd "%~dp0" || exit /b 1
where.exe pwsh.exe >nul 2>&1
if errorlevel 1 (
    echo PowerShell 7 is required. Install it with: winget install --id Microsoft.PowerShell -e
    if "%~1"=="" pause
    popd
    exit /b 2
)
pwsh.exe -NoLogo -NoProfile -ExecutionPolicy Bypass -File "%~dp0run-automation.ps1" %*
set EXITCODE=%ERRORLEVEL%
popd
if "%~1"=="" if not "%EXITCODE%"=="0" pause
exit /b %EXITCODE%
