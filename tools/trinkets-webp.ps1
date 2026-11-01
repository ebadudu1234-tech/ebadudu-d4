# Packs assets/trinkets/<slug>.png into <slug>.webp, which is what the site shows (the toy box on the
# first page loads all twenty at once). Run after trinkets.ps1. This machine has no WebP encoder, so
# Edge does it: a page holds the PNGs, its canvas encodes them, --dump-dom hands the result back.
param([double]$Quality = 0.86)
$Dir = Join-Path (Split-Path -Parent $PSScriptRoot) 'assets\trinkets'
$Tmp = Join-Path $env:TEMP "trinkets-webp-$PID"
New-Item -ItemType Directory $Tmp | Out-Null
$imgs = (Get-ChildItem -LiteralPath $Dir -Filter *.png | ForEach-Object {
  '<img id="{0}" src="data:image/png;base64,{1}">' -f $_.BaseName, [Convert]::ToBase64String([IO.File]::ReadAllBytes($_.FullName))
}) -join ''
$page = @"
<!doctype html><meta charset="utf-8"><body>$imgs<script>
addEventListener('load', () => {   // synchronous on purpose: --dump-dom reads the page right after load
  const out = [...document.images].map((i) => {
    const c = document.createElement('canvas'); c.width = i.naturalWidth; c.height = i.naturalHeight;
    c.getContext('2d').drawImage(i, 0, 0);
    return '@@' + i.id + '=' + c.toDataURL('image/webp', $Quality).split(',')[1];
  });
  document.body.textContent = out.join(' ');
});
</script>
"@
Set-Content -LiteralPath "$Tmp\page.html" -Value $page -Encoding utf8
$edge = 'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'
$url = 'file:///' + ("$Tmp\page.html" -replace '\\', '/')
Start-Process -FilePath $edge -Wait -WindowStyle Hidden -RedirectStandardOutput "$Tmp\dom.txt" -RedirectStandardError "$Tmp\err.txt" -ArgumentList @(
  '--headless=new', '--disable-gpu', '--no-first-run', "--user-data-dir=`"$Tmp\profile`"", '--dump-dom', "`"$url`"")
$dom = [IO.File]::ReadAllText("$Tmp\dom.txt")
$found = [regex]::Matches($dom, '@@([a-z0-9-]+)=([A-Za-z0-9+/=]+)')
foreach ($m in $found) { [IO.File]::WriteAllBytes((Join-Path $Dir "$($m.Groups[1].Value).webp"), [Convert]::FromBase64String($m.Groups[2].Value)) }
Remove-Item -LiteralPath $Tmp -Recurse -Force -Confirm:$false -ErrorAction SilentlyContinue
$png = (Get-ChildItem -LiteralPath $Dir -Filter *.png | Measure-Object Length -Sum)
$webp = (Get-ChildItem -LiteralPath $Dir -Filter *.webp | Measure-Object Length -Sum)
"{0} webp, {1:N0} KB (png {2}: {3:N0} KB)" -f $webp.Count, ($webp.Sum / 1KB), $png.Count, ($png.Sum / 1KB)
