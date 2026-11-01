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
$m = Get-ChildItem -LiteralPath $Out -Recurse -File | Measure-Object Length -Sum
"{0}: {1} files, {2:N1} MB" -f $Out, $m.Count, ($m.Sum / 1MB)
