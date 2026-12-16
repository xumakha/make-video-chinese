param([string]$Dir,[string]$Voice,[int]$Rate)
$ErrorActionPreference="Stop"
Add-Type -AssemblyName System.Speech
$s=New-Object System.Speech.Synthesis.SpeechSynthesizer
try {
  $voices=@($s.GetInstalledVoices() | Where-Object {$_.Enabled -and $_.VoiceInfo.Culture.Name -match '^zh-(CN|TW|SG)$'} | ForEach-Object {$_.VoiceInfo.Name})
  if ($Dir -eq 'list') {
    [Console]::OutputEncoding=[Text.Encoding]::UTF8
    ConvertTo-Json -InputObject $voices -Compress
    exit 0
  }
  $s.SelectVoice($Voice)
  $s.Rate=$Rate
  $fmt=New-Object System.Speech.AudioFormat.SpeechAudioFormatInfo(24000,[System.Speech.AudioFormat.AudioBitsPerSample]::Sixteen,[System.Speech.AudioFormat.AudioChannel]::Mono)
  $i=0
  foreach ($line in (Get-Content -LiteralPath "$Dir/lines.json" -Raw -Encoding UTF8 | ConvertFrom-Json)) {
    $s.SetOutputToWaveFile([IO.Path]::GetFullPath("$Dir/$i.wav"),$fmt)
    $s.Speak($line)
    $s.SetOutputToNull()
    $i++
  }
} finally { $s.Dispose() }
