@echo off
setlocal
cd /d "%~dp0"
chcp 65001 >nul
echo 1. Pilot và quét mã / Pilot and scan
echo 2. Chỉ Pilot / Pilot only
echo 3. Chỉ quét mã / Scan only
echo 4. Báo cáo gần nhất / Latest report
echo 0. Thoát / Exit
choice /c 12340 /n /m "Chọn / Select: "
if errorlevel 5 exit /b
set "mode=Both"
if errorlevel 2 set "mode=Pilot"
if errorlevel 3 set "mode=Scan"
if errorlevel 4 set "mode=Latest"
pwsh -NoProfile -File run-ui-audit.ps1 -Mode %mode%
set "rc=%errorlevel%"
pause
exit /b %rc%
