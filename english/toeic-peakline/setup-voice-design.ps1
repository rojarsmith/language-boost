# Run once on Windows with the existing Peakline Python 3.13 + CUDA PyTorch installation.
$ErrorActionPreference = 'Stop'
$cache = Join-Path $PSScriptRoot '..\..\.tmp'
$envPath = Join-Path $cache 'peakline-qwen'
$model = Join-Path $cache 'peakline-voice-design'
python -m venv --system-site-packages $envPath
if ($LASTEXITCODE) { throw 'Cannot create the Qwen environment.' }
$python = Join-Path $envPath 'Scripts\python.exe'
# Use the existing Kokoro host's torch, transformers and accelerate. No Gradio UI.
& $python -m pip install --no-deps qwen-tts==0.1.1 faster-qwen3-tts==0.3.2
if ($LASTEXITCODE) { throw 'Cannot install Qwen3-TTS.' }
& $python -m pip install librosa==1.0.1 einops==0.8.2 sox==1.4.1 soundfile==0.14.0
if ($LASTEXITCODE) { throw 'Cannot install speech dependencies.' }
& $python -c "from huggingface_hub import snapshot_download; import sys; snapshot_download('Qwen/Qwen3-TTS-12Hz-1.7B-VoiceDesign', revision='5ecdb67327fd37bb2e042aab12ff7391903235d3', local_dir=sys.argv[1], allow_patterns=['*.json','*.safetensors','*.txt'])" $model
if ($LASTEXITCODE) { throw 'Cannot download the VoiceDesign model.' }
& $python -c "from huggingface_hub import snapshot_download; import sys; snapshot_download('Qwen/Qwen3-TTS-12Hz-0.6B-Base', revision='5d83992436eae1d760afd27aff78a71d676296fc', local_dir=sys.argv[1], allow_patterns=['*.json','*.safetensors','*.txt'])" (Join-Path $cache 'peakline-voice-base')
if ($LASTEXITCODE) { throw 'Cannot download the fixed voice model.' }
& $python -c "from huggingface_hub import snapshot_download; import sys; snapshot_download('Systran/faster-whisper-base.en', revision='3d3d5dee26484f91867d81cb899cfcf72b96be6c', local_dir=sys.argv[1], allow_patterns=['*.json','model.bin','*.txt'])" (Join-Path $cache 'peakline-asr-en')
if ($LASTEXITCODE) { throw 'Cannot download the English speech recognition model.' }
Write-Output 'VoiceDesign, fixed voices and live English recognition are ready. Restart start-studio.cmd.'
