# Packs the PNGs a first visit waits for into .webp next to them, which is what the site shows: the
# trinkets (the toy box on the first page loads all twenty at once), the machine's floor shadow and
# the logo mark. Run after trinkets.ps1 and after tools/blender/claw_machine.py. This machine has no
# WebP encoder, so Edge does it: a page holds the PNGs, its canvas encodes them, --dump-dom hands the
# result back.
param([double]$Quality = 0.86)
$Site = Split-Path -Parent $PSScriptRoot
$pngs = @(Get-ChildItem -LiteralPath (Join-Path $Site 'assets\trinkets') -Filter *.png) + @(Get-Item -LiteralPath (Join-Path $Site 'assets\3d\floor-shadow.png'), (Join-Path $Site 'assets\logo-mark.png'))
$Tmp = Join-Path $env:TEMP "trinkets-webp-$PID"
New-Item -ItemType Directory $Tmp | Out-Null
$n = -1
$imgs = ($pngs | ForEach-Object {
  $n++
  '<img id="p{0}" src="data:image/png;base64,{1}">' -f $n, [Convert]::ToBase64String([IO.File]::ReadAllBytes($_.FullName))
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
$found = [regex]::Matches($dom, '@@p(\d+)=([A-Za-z0-9+/=]+)')
foreach ($m in $found) { [IO.File]::WriteAllBytes([IO.Path]::ChangeExtension($pngs[[int]$m.Groups[1].Value].FullName, '.webp'), [Convert]::FromBase64String($m.Groups[2].Value)) }
Remove-Item -LiteralPath $Tmp -Recurse -Force -Confirm:$false -ErrorAction SilentlyContinue
$before = ($pngs | Measure-Object Length -Sum).Sum
$after = ($pngs | ForEach-Object { (Get-Item -LiteralPath ([IO.Path]::ChangeExtension($_.FullName, '.webp'))).Length } | Measure-Object -Sum).Sum
"{0} webp, {1:N0} KB (png {2}: {3:N0} KB)" -f $found.Count, ($after / 1KB), $pngs.Count, ($before / 1KB)
