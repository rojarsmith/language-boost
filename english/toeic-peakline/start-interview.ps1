# Optional dedicated inference server for the interview room. Run in PowerShell.
param([string]$Model=$env:PEAKLINE_GGUF,[string]$Server=$env:PEAKLINE_LLAMA_SERVER)
$ErrorActionPreference='Stop'
if(!$Server){$Server=Join-Path $env:LOCALAPPDATA 'Programs\Ollama\lib\ollama\llama-server.exe'}
if(!$Model){
  $settings=Get-Content -LiteralPath (Join-Path $HOME '.lmstudio\settings.json') -Raw | ConvertFrom-Json
  $Model=Join-Path $settings.downloadsFolder 'llm\lmstudio-community\Qwen3.5-9B-GGUF\Qwen3.5-9B-Q4_K_M.gguf'
}
if(!(Test-Path -LiteralPath $Model -PathType Leaf) -or !(Test-Path -LiteralPath $Server -PathType Leaf)){
  throw 'Provide -Server and -Model with paths to llama-server.exe and a GGUF file.'
}
if(Get-NetTCPConnection -State Listen -LocalPort 8080 -ErrorAction SilentlyContinue){
  throw 'Port 8080 is in use. Select the existing service in the room or use start-studio.cmd.'
}
$dir=Split-Path -Parent $Server
$oldPath=$env:Path
$oldBackend=$env:GGML_BACKEND_PATH
$studio=$null
try{
  if(Test-Path -LiteralPath "$dir\cuda_v13\ggml-cuda.dll"){
    $env:Path="$dir;$dir\cuda_v13;$oldPath"
    $env:GGML_BACKEND_PATH="$dir\cuda_v13\ggml-cuda.dll"
  }
  $free=[int](nvidia-smi --query-gpu=memory.free --format=csv,noheader,nounits -i 0)
  $layers=if($free -ge 10600){33}elseif($free -ge 8400){18}else{0}
  if(!(Get-NetTCPConnection -State Listen -LocalPort 8765 -ErrorAction SilentlyContinue)){
    $python=if($env:PEAKLINE_PYTHON){$env:PEAKLINE_PYTHON}else{'C:\my\build\toolchain\kokoro-venv\Scripts\python.exe'}
    $studio=Start-Process -FilePath $python -ArgumentList @('-B','-u','studio.py') -WorkingDirectory $PSScriptRoot -WindowStyle Hidden -PassThru
  }
  Write-Host "Open http://127.0.0.1:8765/room.html and select llama.cpp/peakline-9b. GPU layers $layers. Ctrl+C to stop."
  & $Server -m $Model --alias peakline-9b --host 127.0.0.1 --port 8080 -ngl $layers -c 4096 -np 1 --jinja --reasoning off
} finally {
  $env:Path=$oldPath
  $env:GGML_BACKEND_PATH=$oldBackend
  if($studio -and !$studio.HasExited){Stop-Process -InputObject $studio}
}
