param(
  [string]$BaseUrl = 'https://henkeo.net'
)
$ErrorActionPreference = 'Stop'
$metaUrl = "$BaseUrl/live/version.json"
$apkUrl = "$BaseUrl/live/downloads/live.apk"
Write-Host "Checking metadata: $metaUrl"
$meta = Invoke-RestMethod -Uri $metaUrl -Method Get
Write-Host ("Server version: {0} ({1}), release: {2}, status: {3}" -f $meta.version_code,$meta.version_name,$meta.release_id,$meta.upload_status)
if ($meta.upload_status -ne 'UPLOADED_OK') { throw "Server metadata says upload is not verified: $($meta.upload_status)" }
if (-not $meta.apk_sha256 -or $meta.apk_size -le 0) { throw 'Server metadata has no valid APK checksum/size.' }
Write-Host "Checking APK: $apkUrl"
$r = Invoke-WebRequest -Uri $apkUrl -Method Head
if ($r.StatusCode -ne 200) { throw "APK HTTP status is $($r.StatusCode)" }
Write-Host "APK HTTP 200; release verification passed."
