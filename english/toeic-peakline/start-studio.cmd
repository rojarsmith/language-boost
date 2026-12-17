@echo off
setlocal
cd /d "%~dp0"
if not defined PEAKLINE_PYTHON set "PEAKLINE_PYTHON=C:\my\build\toolchain\kokoro-venv\Scripts\python.exe"
if not exist "%PEAKLINE_PYTHON%" (
  echo Set PEAKLINE_PYTHON to the path of python.exe in the Kokoro environment.
  pause
  exit /b 1
)
curl.exe -fsS --max-time 3 http://127.0.0.1:8765/studio.html >nul 2>&1 && goto running
curl.exe -fsS --max-time 3 http://127.0.0.1:1234/v1/models >nul 2>&1 || call lms server start --port 1234
if defined PEAKLINE_GPU goto loadmodel
set "PEAKLINE_GPU=off"
for /f "delims=" %%m in ('nvidia-smi --query-gpu^=memory.free --format^=csv^,noheader^,nounits -i 0') do (
  if %%m GEQ 8500 set "PEAKLINE_GPU=0.35"
  if %%m GEQ 10500 set "PEAKLINE_GPU=0.55"
  if %%m GEQ 13000 set "PEAKLINE_GPU=0.85"
)
:loadmodel
call lms ps | findstr /L /C:"qwen/qwen3.5-9b" >nul || call lms load qwen/qwen3.5-9b --context-length 4096 --gpu %PEAKLINE_GPU% --ttl 1200
echo Open http://127.0.0.1:8765/studio.html and keep this window open. Press Ctrl+C to stop.
"%PEAKLINE_PYTHON%" studio.py
if errorlevel 1 pause
exit /b
:running
echo Studio is already running at http://127.0.0.1:8765/studio.html
pause
