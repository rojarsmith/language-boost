@echo off
setlocal
cd /d "%~dp0"
if not defined KAIWA_PYTHON set "KAIWA_PYTHON=C:\my\build\toolchain\kokoro-venv\Scripts\python.exe"
curl.exe -fsS --max-time 3 http://127.0.0.1:1234/v1/models >nul 2>&1 || call lms server start --port 1234
call lms ps | findstr /L /C:"qwen/qwen3.5-9b" >nul || call lms load qwen/qwen3.5-9b --context-length 4096 --gpu 0.55 --ttl 1200
curl.exe -fsS --max-time 3 http://127.0.0.1:8766/ >nul 2>&1 && goto running
echo Open http://127.0.0.1:8766/ and keep this window open. Press Ctrl+C to stop.
"%KAIWA_PYTHON%" server.py
if errorlevel 1 pause
exit /b
:running
start "" "http://127.0.0.1:8766/"
