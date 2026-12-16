# Install the optional local acoustic and speaker models. No lesson data is sent.
$ErrorActionPreference = 'Stop'
$python = if ($env:PEAKLINE_PYTHON) { $env:PEAKLINE_PYTHON } else { 'C:\my\build\toolchain\kokoro-venv\Scripts\python.exe' }
Get-Command ffmpeg -ErrorAction Stop | Out-Null
& $python -B -c "import scipy, soundfile, onnxruntime, num2words, torchaudio; torchaudio.pipelines.WAV2VEC2_ASR_BASE_960H.get_model()"
if ($LASTEXITCODE) { throw 'Check the Python environment and TorchAudio model cache.' }
$folder = Join-Path $HOME '.peakline'
New-Item -ItemType Directory -Force -Path $folder | Out-Null
$target = Join-Path $folder 'speaker.onnx'
$hash = '98DAF9BCF1C8ABF3DB374FEC4C27A5EDA7C58705BB3F180D057B085A72A88BB5'
if (!(Test-Path -LiteralPath $target)) {
    $temp = Join-Path $folder ('speaker-' + [guid]::NewGuid() + '.download')
    Invoke-WebRequest -UseBasicParsing -Uri 'https://github.com/k2-fsa/sherpa-onnx/releases/download/speaker-recongition-models/3dspeaker_speech_campplus_sv_en_voxceleb_16k.onnx' -OutFile $temp
    if ((Get-FileHash -LiteralPath $temp).Hash -ne $hash) {throw 'Speaker model checksum failed.'}
    Move-Item -LiteralPath $temp -Destination $target
}
if ((Get-FileHash -LiteralPath $target).Hash -ne $hash) {throw 'Unexpected speaker model. Check ~/.peakline/speaker.onnx.'}
Write-Output 'Peakline acoustic models are ready.'
