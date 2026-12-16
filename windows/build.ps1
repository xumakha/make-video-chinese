$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
Set-Location -LiteralPath $root
$compiler = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
if (!(Test-Path -LiteralPath $compiler)) { throw 'Can Windows 10/11 x64 co .NET Framework 4.x. Hay chay Windows Update.' }
. (Join-Path $PSScriptRoot 'dependencies.ps1')
Add-Type -AssemblyName System.IO.Compression.FileSystem
$tmp = Join-Path $env:TEMP ('Hanzi-' + [guid]::NewGuid().ToString('N'))
$stage = Join-Path $tmp 'app'
New-Item -ItemType Directory -Path $stage -Force | Out-Null
try {

    foreach ($item in @('server.cjs','desktop.cjs','preload.cjs','ai.cjs','speech.ps1','public','README.md')) {
        Copy-Item -LiteralPath (Join-Path $root $item) -Destination $stage -Recurse -Force
    }
    Install-HanziRuntime $root $stage $tmp
    Write-Host '[3/4] Dong goi ung dung...'
    $payload = Join-Path $tmp 'payload.zip'
    [IO.Compression.ZipFile]::CreateFromDirectory($stage,$payload,[IO.Compression.CompressionLevel]::Fastest,$false)
    $exe = Join-Path $root 'Hanzi Studio.exe'
    Write-Host '[4/4] Tao Hanzi Studio.exe va bieu tuong Desktop...'
    Push-Location -LiteralPath $tmp
    try {
        & $compiler /nologo /target:winexe /platform:x64 /optimize+ /codepage:65001 /r:System.IO.Compression.dll /r:System.IO.Compression.FileSystem.dll /r:System.Drawing.dll /r:System.Windows.Forms.dll /resource:payload.zip,payload.zip "/win32icon:$root\public\Hanzi.ico" '/out:Hanzi Studio.exe' "$root\windows\Hanzi.cs"
        if ($LASTEXITCODE -ne 0) { throw 'Compiler failed.' }
    } finally { Pop-Location }
    Copy-Item -LiteralPath (Join-Path $tmp 'Hanzi Studio.exe') -Destination $exe -Force
    $homeDir = Join-Path $env:LOCALAPPDATA 'Hanzi Studio'
    $installed = Join-Path $homeDir 'Hanzi Studio.exe'
    try {
        Copy-Item -LiteralPath $exe -Destination $installed -Force
    } catch { throw 'Hay thoat Hanzi Studio  roi bam Build-EXE.bat lan nua.' }
    $desktop = [Environment]::GetFolderPath('DesktopDirectory')
    $shell = New-Object -ComObject WScript.Shell
    $shortcut = $shell.CreateShortcut((Join-Path $desktop 'Hanzi Studio.lnk'))
    $shortcut.TargetPath = $installed
    $shortcut.WorkingDirectory = $homeDir
    $shortcut.IconLocation = "$installed,0"
    $shortcut.Save()
    Write-Host "Done: $exe" -ForegroundColor Green
    Write-Host 'Da cai dat. Nhan dup Hanzi Studio tren Desktop de mo.'
} finally {
    Remove-Item -LiteralPath $tmp -Recurse -Force
}
