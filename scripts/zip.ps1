$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem
$projectRoot = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$archiveName = 'EV-Charging-Secure-OTP-' + [Guid]::NewGuid().ToString('N').Substring(0,8) + '.zip'
$destination = Join-Path (Split-Path $projectRoot -Parent) $archiveName
$archive = [System.IO.Compression.ZipFile]::Open($destination, [System.IO.Compression.ZipArchiveMode]::Create)
function Add-SafeSource([string]$directory) {
  foreach ($item in Get-ChildItem -LiteralPath $directory -Force) {
    $relative = $item.FullName.Substring($projectRoot.Length + 1).Replace('\','/')
    if ($item.PSIsContainer) {
      if ($item.Name -in @('node_modules','dist','.git','output','artifacts','test-results','screenshots') -or $relative -eq 'server/data') { continue }
      Add-SafeSource $item.FullName
    } else {
      if (($item.Name -like '.env*' -and $item.Name -ne '.env.example') -or $item.Name -like '*.log' -or $item.Name -in @('bun.lock','bun.lockb')) { continue }
      [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($archive,$item.FullName,('EV-Charging-Secure-OTP/'+$relative),[System.IO.Compression.CompressionLevel]::Optimal) | Out-Null
    }
  }
}
try { Add-SafeSource $projectRoot } finally { $archive.Dispose() }
$inspection = [System.IO.Compression.ZipFile]::OpenRead($destination)
try {
  if (@($inspection.Entries | Where-Object { $_.FullName -match '(^|/)\.env($|\.)' -and $_.FullName -notmatch '/\.env\.example$' -or $_.FullName -match '/server/data/' }).Count) { throw 'Archive includes private runtime state' }
} finally { $inspection.Dispose() }
Write-Output $destination
