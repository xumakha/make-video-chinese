# Windows PowerShell 5.1. Keep downloads private to the build, without global installs.
$nodeHash = 'f691be7921d1e32d13307f3ed4ef16958d2ea36b69586c5a51043cbd220ca825'
$ffmpegHash = 'e9fd5e711debab9d680955fc1e38a2c1160fd280b144476cc3f62bc43ef49db1'
function Test-Artifact($File, $Hash) {
    return (Test-Path -LiteralPath $File -PathType Leaf) -and ((Get-FileHash -LiteralPath $File -Algorithm SHA256).Hash -eq $Hash)
}
function Get-Artifact($Url, $File, $Hash) {
    if (Test-Artifact $File $Hash) { return }
    [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
    for ($attempt = 1; $attempt -le 3; $attempt++) {
        $client = New-Object Net.WebClient
        try {
            $client.Headers['User-Agent'] = 'HanziStudio/1.0'
            $client.DownloadFile($Url, $File)
            if (!(Test-Artifact $File $Hash)) { throw "SHA256 mismatch: $File" }
            return
        } catch {
            if ($attempt -eq 3) { throw "Khong tai duoc $Url. Kiem tra mang hoac dung goi ZIP day du. $($_.Exception.Message)" }
            Start-Sleep -Seconds 2
        } finally { $client.Dispose() }
    }
}
function Install-HanziRuntime($Root, $Stage, $Work) {
    $runtime = Join-Path $Stage 'runtime'
    New-Item -ItemType Directory -Path $runtime -Force | Out-Null
    $node = Join-Path $runtime 'node.exe'
    $ffmpeg = Join-Path $runtime 'ffmpeg.exe'
    $cache = Join-Path $env:LOCALAPPDATA 'Hanzi Studio\build-cache'
    New-Item -ItemType Directory -Path $cache -Force | Out-Null

    Write-Host '[1/4] Chuan bi Node.js va thu vien...'
    $bundled = Test-Artifact (Join-Path $Root 'runtime\node.exe') $nodeHash
    foreach ($name in @('express','multer','ws','pinyin-pro','espeak-ng','lucide-static\icons')) {
        if (!(Test-Path -LiteralPath (Join-Path $Root "node_modules\$name"))) { $bundled = $false }
    }
    if ($bundled) {
        Copy-Item -LiteralPath (Join-Path $Root 'runtime\node.exe') -Destination $node
        Copy-Item -LiteralPath (Join-Path $Root 'node_modules') -Destination $Stage -Recurse -Force
    } else {
        $package = 'node-v22.24.0-win-x64'
        $archive = Join-Path $cache "$package.zip"
        Get-Artifact "https://nodejs.org/dist/v22.24.0/$package.zip" $archive '4263b6f719b291ceec663d4416100e745429f3981e76eb97d362409e635e3366'
        [IO.Compression.ZipFile]::ExtractToDirectory($archive, $Work)
        $tools = Join-Path $Work $package
        Copy-Item -LiteralPath (Join-Path $tools 'node.exe') -Destination $node
        if (!(Test-Artifact $node $nodeHash)) { throw 'Node.js khong hop le.' }
        foreach ($file in @('package.json','package-lock.json')) {
            Copy-Item -LiteralPath (Join-Path $Root $file) -Destination $Stage
        }
        Push-Location -LiteralPath $Stage
        try {
            & $node (Join-Path $tools 'node_modules\npm\bin\npm-cli.js') ci --omit=dev --ignore-scripts --no-audit --no-fund --prefer-offline
            if ($LASTEXITCODE -ne 0) { throw 'Khong cai duoc thu vien. Kiem tra ket noi npm hoac dung goi ZIP day du.' }
        } finally { Pop-Location }
    }

    Write-Host 'Chuan bi cua so desktop Hanzi Studio...'
    $desktopHash = '911cf1d9f6f0af55971f53a3e316b5c22706eaba6c54095f976446932c3cfd82'
    $desktopZip = Join-Path $Root 'runtime\desktop.zip'
    if (!(Test-Artifact $desktopZip $desktopHash)) {
        $desktopZip = Join-Path $cache 'electron-v45.7.0-win32-x64.zip'
        Get-Artifact 'https://github.com/electron/electron/releases/download/v45.7.0/electron-v45.7.0-win32-x64.zip' $desktopZip $desktopHash
    }
    Copy-Item -LiteralPath $desktopZip -Destination (Join-Path $runtime 'desktop.zip')

    Write-Host '[2/4] Chuan bi FFmpeg...'
    $local = Join-Path $Root 'runtime\ffmpeg.exe'
    if (Test-Artifact $local $ffmpegHash) {
        Copy-Item -LiteralPath $local -Destination $ffmpeg
    } else {
        $gz = Join-Path $cache 'ffmpeg-b6.0-win-x64.gz'
        Get-Artifact 'https://github.com/eugeneware/ffmpeg-static/releases/download/b6.0/ffmpeg-win32-x64.gz' $gz '450d66226c79405c724e821f291cab0911e934bfa9fa2231adcab587f3e07b50'
        $inputFile = [IO.File]::OpenRead($gz)
        try {
            $stream = [IO.Compression.GZipStream]::new($inputFile, [IO.Compression.CompressionMode]::Decompress)
            $dest = [IO.File]::Create($ffmpeg)
            try { $stream.CopyTo($dest) } finally { $dest.Dispose(); $stream.Dispose() }
        } finally { $inputFile.Dispose() }
    }
    if (!(Test-Artifact $node $nodeHash) -or !(Test-Artifact $ffmpeg $ffmpegHash)) { throw 'Sai ma kiem tra Node.js hoac FFmpeg.' }
    Push-Location -LiteralPath $Stage
    try {
        & $node --check server.cjs
        if ($LASTEXITCODE -ne 0) { throw 'Khong khoi dong duoc Node.js.' }
        & $node (Join-Path $Root 'windows\verify.cjs') $Stage
        if ($LASTEXITCODE -ne 0) { throw 'Thu vien bi thieu. Hay giai nen lai goi ZIP day du.' }
        & $ffmpeg -v error -f lavfi -i 'color=black:s=32x32:d=0.1' -c:v libx264 -f null -
        if ($LASTEXITCODE -ne 0) { throw 'Khong khoi dong duoc FFmpeg.' }
    } finally { Pop-Location }
}
