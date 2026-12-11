# Downloads the server's mods listed in mods.txt into mods\ (Windows). Run by start.bat on the first start.
Set-Location $PSScriptRoot
if (-not (Test-Path mods.txt)) { exit 0 }
New-Item -ItemType Directory -Force mods | Out-Null
$ProgressPreference = 'SilentlyContinue'
$fail = $false
foreach ($line in Get-Content mods.txt) {
  if (-not $line) { continue }
  $url, $algo, $hash, $file = $line -split "`t"
  $path = Join-Path mods $file
  $a = $algo.ToUpper()
  if ((Test-Path $path) -and ((Get-FileHash $path -Algorithm $a).Hash.ToLower() -eq $hash)) { continue }
  Write-Host "downloading $file"
  try { Invoke-WebRequest -Uri $url -OutFile $path -UserAgent "Mozilla/5.0 (GATE server)" } catch { }
  if (-not (Test-Path $path) -or (Get-FileHash $path -Algorithm $a).Hash.ToLower() -ne $hash) {
    Write-Host "FAILED: $file"; Remove-Item -ErrorAction SilentlyContinue $path; $fail = $true }
}
if ($fail) { Write-Host "Some mods failed to download; run start.bat again."; exit 1 }
