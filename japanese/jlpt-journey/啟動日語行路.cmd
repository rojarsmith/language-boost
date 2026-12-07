@echo off
setlocal
where.exe pythonw.exe >nul 2>&1
if not errorlevel 1 (
    start "" pythonw.exe "%~dp0start_local.pyw"
    exit /b
)
where.exe pyw.exe >nul 2>&1
if not errorlevel 1 (
    start "" pyw.exe -3 "%~dp0start_local.pyw"
    exit /b
)
echo Python 3 is required. Install Python for Windows, then double-click this file again.
pause
exit /b 1
