$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path -Parent $PSScriptRoot
$compiler = Join-Path $env:WINDIR 'Microsoft.NET/Framework64/v4.0.30319/csc.exe'
$output = Join-Path $projectRoot 'resources/speech/KotobaSpeech.exe'
& $compiler /nologo /target:exe /platform:x64 /optimize+ "/out:$output" (Join-Path $projectRoot 'native/SpeechHost.cs')
if ($LASTEXITCODE -ne 0) { throw 'Cannot build the offline speech bridge' }
