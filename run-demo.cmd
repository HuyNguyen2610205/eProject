@echo off
cd /d "%~dp0"
pwsh -NoProfile -File "%~dp0scripts\run-isolated-e2e.ps1" -Demo
if errorlevel 1 pause
