# Run the interview room without forcing a second LLM into GPU memory.
param([string]$Model=$env:PEAKLINE_GGUF,[string]$Server=$env:PEAKLINE_LLAMA_SERVER)
$ErrorActionPreference='Stop'
if(Get-NetTCPConnection -State Listen -LocalPort 8765 -ErrorAction SilentlyContinue){
  Write-Host 'Studio is already running. Open http://127.0.0.1:8765/room.html and use automatic service management.'
  return
}
$python=if($env:PEAKLINE_PYTHON){$env:PEAKLINE_PYTHON}else{'C:\my\build\toolchain\kokoro-venv\Scripts\python.exe'}
$oldModel=$env:PEAKLINE_GGUF
$oldServer=$env:PEAKLINE_LLAMA_SERVER
try {
  if($Model){$env:PEAKLINE_GGUF=(Resolve-Path -LiteralPath $Model).Path}
  if($Server){$env:PEAKLINE_LLAMA_SERVER=(Resolve-Path -LiteralPath $Server).Path}
  Write-Host 'Open http://127.0.0.1:8765/room.html. The room reuses existing engines or starts a managed llama-server. Ctrl+C to stop.'
  & $python -B -u (Join-Path $PSScriptRoot 'studio.py')
} finally {
  $env:PEAKLINE_GGUF=$oldModel
  $env:PEAKLINE_LLAMA_SERVER=$oldServer
}
