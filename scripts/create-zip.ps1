$ErrorActionPreference = 'Stop'
$projectRoot = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$projectName = Split-Path $projectRoot -Leaf
$dst = Join-Path (Split-Path $projectRoot -Parent) "$projectName.zip"

Write-Host "Creating zip archive for $projectName at $dst..."

$items = (Get-ChildItem -Path $projectRoot -Force -Exclude "node_modules", ".git", "*.zip", "*.log", "*.tmp").Name
tar.exe -a -c -f $dst --exclude="node_modules" --exclude="*.log" --exclude="*.tmp" --exclude="*.zip" -C $projectRoot $items

$fileItem = Get-Item $dst
$mb = [math]::Round($fileItem.Length / 1MB, 2)
Write-Host "Successfully created archive at: $dst ($mb MB)"
