$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
Set-Location -LiteralPath $root
$compiler = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
if (!(Test-Path -LiteralPath $compiler)) { throw 'Microsoft .NET Framework 4.x x64 is required.' }
foreach ($file in @('runtime\node.exe','runtime\ffmpeg.exe','public\Hanzi.ico','node_modules\express\index.js')) {
    if (!(Test-Path -LiteralPath $file)) { throw "Missing $file. Extract the full Hanzi-Studio-Windows-x64.zip before building." }
}
Add-Type -AssemblyName System.IO.Compression.FileSystem
$tmp = Join-Path $env:TEMP ('Hanzi-' + [guid]::NewGuid().ToString('N'))
$stage = Join-Path $tmp 'app'
New-Item -ItemType Directory -Path $stage -Force | Out-Null
try {
    Write-Host 'Packing app, Node.js and FFmpeg...'
    foreach ($item in @('server.cjs','speech.ps1','public','runtime','node_modules','README.md')) {
        Copy-Item -LiteralPath (Join-Path $root $item) -Destination $stage -Recurse -Force
    }
    $payload = Join-Path $tmp 'payload.zip'
    [IO.Compression.ZipFile]::CreateFromDirectory($stage,$payload,[IO.Compression.CompressionLevel]::Fastest,$false)
    $exe = Join-Path $root 'Hanzi Studio.exe'
    Write-Host 'Compiling Hanzi Studio.exe...'
    Push-Location -LiteralPath $tmp
    try {
        & $compiler /nologo /target:winexe /platform:x64 /optimize+ /codepage:65001 /r:System.IO.Compression.dll /r:System.IO.Compression.FileSystem.dll /r:System.Drawing.dll /r:System.Windows.Forms.dll /resource:payload.zip,payload.zip "/win32icon:$root\public\Hanzi.ico" '/out:Hanzi Studio.exe' "$root\windows\Hanzi.cs"
        if ($LASTEXITCODE -ne 0) { throw 'Compiler failed.' }
    } finally { Pop-Location }
    Copy-Item -LiteralPath (Join-Path $tmp 'Hanzi Studio.exe') -Destination $exe -Force
    $desktop = [Environment]::GetFolderPath('DesktopDirectory')
    $shell = New-Object -ComObject WScript.Shell
    $shortcut = $shell.CreateShortcut((Join-Path $desktop 'Hanzi Studio.lnk'))
    $shortcut.TargetPath = $exe
    $shortcut.WorkingDirectory = $root
    $shortcut.IconLocation = "$exe,0"
    $shortcut.Save()
    Write-Host "Done: $exe" -ForegroundColor Green
    Write-Host 'Desktop shortcut created. Double-click Hanzi Studio to start.'
} finally {
    Remove-Item -LiteralPath $tmp -Recurse -Force
}
