# The PLAY AREA sheet's thumbnails: every picture listed in SHEET (data.js) as a 720 px wide JPEG in
# assets/sheet/<slug>-<index>.jpg. The sheet shows these; the lightbox still opens the full picture.
# Run it again after changing SHEET or media.js.
Add-Type -AssemblyName System.Drawing
$Site = Split-Path -Parent $PSScriptRoot
$Out = "$Site\assets\sheet"
New-Item -ItemType Directory -Force $Out | Out-Null
Get-ChildItem -LiteralPath $Out -File | Remove-Item -Force -Confirm:$false
$data = Get-Content -LiteralPath "$Site\data.js" -Raw -Encoding UTF8
$media = Get-Content -LiteralPath "$Site\media.js" -Raw -Encoding UTF8
$sheet = [regex]::Match($data, '(?s)const SHEET = \{(.*?)\n\};').Groups[1].Value
$jpg = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object { $_.MimeType -eq 'image/jpeg' }
$ep = New-Object System.Drawing.Imaging.EncoderParameters 1
$ep.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter ([System.Drawing.Imaging.Encoder]::Quality), ([long]80)
$total = 0L
foreach ($m in [regex]::Matches($sheet, "'?([a-z0-9-]+)'?: \[([0-9, ]+)\]")) {
  $slug = $m.Groups[1].Value
  $block = [regex]::Match($media, "(?s)'$slug': \[(.*?)\n  \],").Groups[1].Value
  $items = @([regex]::Matches($block, '\{[^}]*\}') | ForEach-Object { $_.Value })
  foreach ($i in ($m.Groups[2].Value -split ',\s*')) {
    $item = $items[[int]$i]
    $key = if ($item -match "poster: '([^']+)'") { $Matches[1] } elseif ($item -match "src: '([^']+)'") { $Matches[1] }
    $img = [System.Drawing.Image]::FromFile("$Site\$($key -replace '/', '\')")
    $w = [Math]::Min(720, $img.Width); $h = [int]($img.Height * $w / $img.Width)
    $bmp = New-Object System.Drawing.Bitmap $w, $h
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.Clear([System.Drawing.Color]::White)   # transparent PNGs flatten on white
    $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $g.DrawImage($img, 0, 0, $w, $h)
    $file = "$Out\$slug-$i.jpg"
    $bmp.Save($file, $jpg, $ep)
    $g.Dispose(); $bmp.Dispose(); $img.Dispose()
    $total += (Get-Item -LiteralPath $file).Length
  }
}
"{0} thumbnails, {1:N1} MB" -f (Get-ChildItem -LiteralPath $Out).Count, ($total / 1MB)
