param([switch]$OpenIfCurrent)
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
Set-Location -LiteralPath $root
$homeDir = Join-Path $env:LOCALAPPDATA 'Hanzi Studio'
$installed = Join-Path $homeDir 'Hanzi Studio.exe'
$stamp = Join-Path $homeDir 'installed-build.txt'
$exe = Join-Path $root 'Hanzi Studio.exe'
$sourceFiles = @('server.cjs','desktop.cjs','preload.cjs','ai.cjs','speech.ps1','public','README.md')

# Match the installed binary to this source tree, including UI and build changes.
$inputs = foreach ($item in ($sourceFiles + @('package.json','package-lock.json','windows'))) {
    Get-ChildItem -LiteralPath (Join-Path $root $item) -File -Recurse
}
$manifest = foreach ($file in ($inputs | Sort-Object FullName)) {
    $file.FullName.Substring($root.Length) + ' ' + (Get-FileHash -LiteralPath $file.FullName -Algorithm SHA256).Hash
}
$sha = [Security.Cryptography.SHA256]::Create()
try {
    $sourceId = [BitConverter]::ToString($sha.ComputeHash([Text.Encoding]::UTF8.GetBytes(($manifest -join "`n"))))
} finally { $sha.Dispose() }

function Open-HanziStudio {
    Write-Host 'Dang mo Hanzi Studio Desktop 2.0.3...' -ForegroundColor Green
    Start-Process -FilePath $installed -WorkingDirectory $homeDir
}
if ($OpenIfCurrent -and (Test-Path -LiteralPath $stamp) -and (Test-Path -LiteralPath $installed)) {
    $last = @(Get-Content -LiteralPath $stamp)
    if ($last.Count -eq 2 -and $last[0] -eq $sourceId -and $last[1] -eq (Get-FileHash -LiteralPath $installed -Algorithm SHA256).Hash) {
        Open-HanziStudio
        exit 0
    }
}

# An older Electron process would otherwise keep the single-instance lock.
function Test-HanziRunning {
    foreach ($proc in (Get-Process -Name 'electron','Hanzi Studio' -ErrorAction SilentlyContinue)) {
        $file = $proc.Path
        if ($file -and ($file -eq $installed -or $file -eq $exe -or
            ($file.StartsWith($homeDir + '\',[StringComparison]::OrdinalIgnoreCase) -and $file.EndsWith('\desktop\electron.exe',[StringComparison]::OrdinalIgnoreCase)))) {
            return $true
        }
    }
    return $false
}
while (Test-HanziRunning) {
    Write-Host 'Hanzi Studio cu dang mo. Hay luu bai va thoat ung dung, ke ca bieu tuong canh dong ho.' -ForegroundColor Yellow
    [void](Read-Host 'Nhan Enter de tiep tuc cap nhat')
}
$compiler = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
if (!(Test-Path -LiteralPath $compiler)) { throw 'Can Windows 10/11 x64 co .NET Framework 4.x. Hay chay Windows Update.' }
. (Join-Path $PSScriptRoot 'dependencies.ps1')
Add-Type -AssemblyName System.IO.Compression.FileSystem
$tmp = Join-Path $env:TEMP ('Hanzi-' + [guid]::NewGuid().ToString('N'))
$stage = Join-Path $tmp 'app'
New-Item -ItemType Directory -Path $stage -Force | Out-Null
try {

    foreach ($item in $sourceFiles) {
        Copy-Item -LiteralPath (Join-Path $root $item) -Destination $stage -Recurse -Force
    }
    Install-HanziRuntime $root $stage $tmp
    Write-Host '[3/4] Dong goi ung dung...'
    Copy-Item -LiteralPath (Join-Path $PSScriptRoot 'splash.png') -Destination $tmp
    $payload = Join-Path $tmp 'payload.zip'
    [IO.Compression.ZipFile]::CreateFromDirectory($stage,$payload,[IO.Compression.CompressionLevel]::Fastest,$false)
    Write-Host '[4/4] Tao Hanzi Studio.exe va bieu tuong Desktop...'
    Push-Location -LiteralPath $tmp
    try {
        & $compiler /nologo /target:winexe /platform:x64 /optimize+ /codepage:65001 /r:System.IO.Compression.dll /r:System.IO.Compression.FileSystem.dll /r:System.Drawing.dll /r:System.Windows.Forms.dll /resource:payload.zip,payload.zip /resource:splash.png,splash.png "/win32icon:$root\public\Hanzi.ico" '/out:Hanzi Studio.exe' "$root\windows\Hanzi.cs"
        if ($LASTEXITCODE -ne 0) { throw 'Compiler failed.' }
    } finally { Pop-Location }
    Copy-Item -LiteralPath (Join-Path $tmp 'Hanzi Studio.exe') -Destination $exe -Force
    try {
        if ($installed -ne $exe) { Copy-Item -LiteralPath $exe -Destination $installed -Force }
    } catch { throw 'Hay thoat Hanzi Studio roi bam Build-EXE.bat lan nua.' }
    $desktop = [Environment]::GetFolderPath('DesktopDirectory')
    $shell = New-Object -ComObject WScript.Shell
    $shortcut = $shell.CreateShortcut((Join-Path $desktop 'Hanzi Studio.lnk'))
    $shortcut.TargetPath = $installed
    $shortcut.WorkingDirectory = $homeDir
    $shortcut.IconLocation = "$installed,0"
    $shortcut.Save()
    Write-Host "Done: $exe" -ForegroundColor Green
    $binaryId = (Get-FileHash -LiteralPath $installed -Algorithm SHA256).Hash
    Set-Content -LiteralPath $stamp -Value @($sourceId, $binaryId) -Encoding ASCII
    Open-HanziStudio
} finally {
    Remove-Item -LiteralPath $tmp -Recurse -Force
}
