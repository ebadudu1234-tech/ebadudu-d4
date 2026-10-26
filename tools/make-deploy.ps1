# Builds a clean copy of the D4 site for upload to Netlify:
# only the pages, scripts, styles and assets — no notes, tools or local server.
# Then drag the output folder into Netlify > Deploys.
param([string]$Out = "E:\Homework\NB web\deploy-D4")
$Site = "E:\Homework\NB web\website\D4"
if (Test-Path -LiteralPath $Out) { Remove-Item -LiteralPath $Out -Recurse -Force -Confirm:$false }
New-Item -ItemType Directory $Out | Out-Null
foreach ($f in 'index.html', 'work.html', 'project.html', 'about.html', 'style.css', 'main.js', 'data.js', 'i18n.js', 'media.js') { Copy-Item -LiteralPath "$Site\$f" -Destination $Out }
Copy-Item -LiteralPath "$Site\assets" -Destination "$Out\assets" -Recurse
$m = Get-ChildItem -LiteralPath $Out -Recurse -File | Measure-Object Length -Sum
"{0}: {1} files, {2:N1} MB" -f $Out, $m.Count, ($m.Sum / 1MB)
