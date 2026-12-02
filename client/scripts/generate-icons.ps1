# Genera los iconos PNG de la PWA con System.Drawing (Windows).
# Uso: npm run icons

Add-Type -AssemblyName System.Drawing

$outDir = Join-Path $PSScriptRoot '..\public\icons'
New-Item -ItemType Directory -Force -Path $outDir | Out-Null

function New-RoundedPath {
  param([System.Drawing.RectangleF]$Rect, [float]$Radius)
  $path = New-Object System.Drawing.Drawing2D.GraphicsPath
  $d = $Radius * 2
  $path.AddArc($Rect.X, $Rect.Y, $d, $d, 180, 90)
  $path.AddArc($Rect.Right - $d, $Rect.Y, $d, $d, 270, 90)
  $path.AddArc($Rect.Right - $d, $Rect.Bottom - $d, $d, $d, 0, 90)
  $path.AddArc($Rect.X, $Rect.Bottom - $d, $d, $d, 90, 90)
  $path.CloseFigure()
  return $path
}

function New-Icon {
  param(
    [int]$Size,
    [string]$FileName,
    [ValidateSet('rounded', 'full', 'badge')]
    [string]$Style = 'rounded'
  )

  $bmp = New-Object System.Drawing.Bitmap($Size, $Size)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $g.Clear([System.Drawing.Color]::Transparent)

  if ($Style -eq 'badge') {
    $checkColor = [System.Drawing.Color]::White
    $checkSize = [float]($Size * 0.72)
  } else {
    $rect = New-Object System.Drawing.RectangleF(0, 0, $Size, $Size)
    $start = [System.Drawing.Color]::FromArgb(255, 99, 102, 241)
    $end = [System.Drawing.Color]::FromArgb(255, 67, 56, 202)
    $gradient = New-Object System.Drawing.Drawing2D.LinearGradientBrush($rect, $start, $end, 45.0)
    if ($Style -eq 'rounded') {
      $path = New-RoundedPath -Rect $rect -Radius ([float]($Size * 0.22))
      $g.FillPath($gradient, $path)
      $path.Dispose()
    } else {
      $g.FillRectangle($gradient, $rect)
    }
    $gradient.Dispose()
    $checkColor = [System.Drawing.Color]::White
    $checkSize = if ($Style -eq 'full') { [float]($Size * 0.5) } else { [float]($Size * 0.58) }
  }

  $font = New-Object System.Drawing.Font('Segoe UI Symbol', $checkSize, [System.Drawing.FontStyle]::Bold, [System.Drawing.GraphicsUnit]::Pixel)
  $brush = New-Object System.Drawing.SolidBrush($checkColor)
  $format = New-Object System.Drawing.StringFormat
  $format.Alignment = [System.Drawing.StringAlignment]::Center
  $format.LineAlignment = [System.Drawing.StringAlignment]::Center
  $layout = New-Object System.Drawing.RectangleF(0, 0, $Size, $Size)
  $g.DrawString([string][char]0x2713, $font, $brush, $layout, $format)

  $pathOut = Join-Path $outDir $FileName
  $bmp.Save($pathOut, [System.Drawing.Imaging.ImageFormat]::Png)

  $format.Dispose()
  $brush.Dispose()
  $font.Dispose()
  $g.Dispose()
  $bmp.Dispose()

  Write-Host "Icono generado: $pathOut"
}

New-Icon -Size 192 -FileName 'icon-192.png' -Style 'rounded'
New-Icon -Size 512 -FileName 'icon-512.png' -Style 'rounded'
New-Icon -Size 512 -FileName 'maskable-512.png' -Style 'full'
New-Icon -Size 180 -FileName 'apple-touch-icon.png' -Style 'full'
New-Icon -Size 72 -FileName 'badge-72.png' -Style 'badge'

Write-Host 'Iconos listos en public/icons'
