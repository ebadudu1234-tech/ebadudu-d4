# Builds a clean copy of this site (D4 2) for upload to Netlify:
# only the pages, scripts, styles and assets — no notes, tools or local server.
# Then drag the output folder into Netlify > Deploys.
param([string]$Out = "E:\Homework\NB web\deploy-D4")
$Site = Split-Path -Parent $PSScriptRoot   # this site: the folder above tools
if (Test-Path -LiteralPath $Out) { Remove-Item -LiteralPath $Out -Recurse -Force -Confirm:$false }
New-Item -ItemType Directory $Out | Out-Null
foreach ($f in 'index.html', 'work.html', 'project.html', 'about.html', 'play.html', 'style.css', 'main.js', 'play.js', 'data.js', 'i18n.js', 'media.js', '_headers') { Copy-Item -LiteralPath "$Site\$f" -Destination $Out }
Copy-Item -LiteralPath "$Site\assets" -Destination "$Out\assets" -Recurse
foreach ($p in "$Out\assets\trinkets\*.png", "$Out\assets\3d\floor-shadow.png", "$Out\assets\logo-mark.png") { Remove-Item -Path $p -Force -Confirm:$false }   # the site shows the .webp ones
# Version stamps (2026-11-23): a browser keeps style.css and the scripts for an hour (_headers), so right
# after an upload a returning visitor saw the new pages with the old styles and scripts. In the package
# (not in the source) every page asks for them as name?v=<first 8 of the file's hash>: a changed file has a
# new address, so it is fetched at once, and an unchanged one stays cached. The pages themselves are
# always checked with the server (Netlify sends them with max-age=0).
$utf8 = New-Object System.Text.UTF8Encoding($false)
# the same for the works' pictures and films, which a browser keeps for a day: every address in the
# package's media.js gets ?v=<hash>, so a picture replaced under its old name shows at once
$md5 = [System.Security.Cryptography.MD5]::Create()
$media = [System.IO.File]::ReadAllText("$Out\media.js", $utf8)
$media = [regex]::Replace($media, "'(assets/[^'?]+\.(?:jpg|jpeg|png|webp|gif|mp4|webm))'", [System.Text.RegularExpressions.MatchEvaluator]{
  param($hit)
  $file = Join-Path $Out ($hit.Groups[1].Value -replace '/', '\')
  if (-not (Test-Path -LiteralPath $file)) { return $hit.Value }
  $s = [System.IO.File]::OpenRead($file)
  try { $h = -join ($md5.ComputeHash($s)[0..3] | ForEach-Object { $_.ToString('x2') }) } finally { $s.Dispose() }
  "'" + $hit.Groups[1].Value + "?v=$h'"
})
[System.IO.File]::WriteAllText("$Out\media.js", $media, $utf8)
$stamp = @{}
foreach ($f in 'style.css', 'main.js', 'play.js', 'data.js', 'i18n.js', 'media.js') { $stamp[$f] = (Get-FileHash -LiteralPath "$Out\$f" -Algorithm SHA256).Hash.Substring(0, 8).ToLower() }
foreach ($page in Get-ChildItem -LiteralPath $Out -Filter *.html) {
  $html = [System.IO.File]::ReadAllText($page.FullName, $utf8)
  foreach ($f in $stamp.Keys) { $html = $html.Replace("=`"$f`"", "=`"$f`?v=$($stamp[$f])`"") }
  [System.IO.File]::WriteAllText($page.FullName, $html, $utf8)
}
$m = Get-ChildItem -LiteralPath $Out -Recurse -File | Measure-Object Length -Sum
"{0}: {1} files, {2:N1} MB" -f $Out, $m.Count, ($m.Sum / 1MB)
