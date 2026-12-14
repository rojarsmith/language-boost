@echo off
setlocal
cd /d "%~dp0"
if not defined KAIWA_PYTHON set "KAIWA_PYTHON=C:\my\build\toolchain\kokoro-venv\Scripts\python.exe"
curl.exe -fsS --max-time 3 http://127.0.0.1:1234/v1/models >nul 2>&1 || call lms server start --port 1234
if defined KAIWA_GPU goto loadmodel
set "KAIWA_GPU=0.45"
for /f "delims=" %%m in ('nvidia-smi --query-gpu^=memory.free --format^=csv^,noheader^,nounits -i 0') do if %%m GEQ 8000 set "KAIWA_GPU=0.85"
:loadmodel
call lms ps | findstr /L /C:"qwen/qwen3.5-9b" >nul || call lms load qwen/qwen3.5-9b --context-length 4096 --gpu %KAIWA_GPU% --ttl 3600
set "VV=%~dp0..\..\.tmp\voicevox\windows-cpu\run.exe"
if not exist "%VV%" goto ready
curl.exe -fsS --max-time 2 http://127.0.0.1:50021/version >nul 2>&1 && goto ready
start "Kaiwa VOICEVOX" /min /d "%~dp0..\..\.tmp\voicevox\windows-cpu" "%VV%" --host 127.0.0.1 --port 50021 --disable_mutable_api
for /L %%i in (1,1,20) do (
  curl.exe -fsS --max-time 2 http://127.0.0.1:50021/version >nul 2>&1 && goto ready
  timeout /t 1 /nobreak >nul
)
:ready
curl.exe -fsS --max-time 3 http://127.0.0.1:8766/ >nul 2>&1 && goto running
echo Open http://127.0.0.1:8766/ and keep this window open. Press Ctrl+C to stop.
"%KAIWA_PYTHON%" -B server.py
if errorlevel 1 pause
exit /b
:running
start "" "http://127.0.0.1:8766/"
