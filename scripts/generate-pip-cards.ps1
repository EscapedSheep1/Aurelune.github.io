# Generate mystical pip cards (2-10) for Aurelune — large geometric pips
Add-Type -AssemblyName System.Drawing
Add-Type -AssemblyName System.Drawing.Common -ErrorAction SilentlyContinue

$dest = Join-Path $PSScriptRoot '..\assets\cards'
New-Item -ItemType Directory -Force -Path $dest | Out-Null

function New-CardCanvas([int]$W = 512, [int]$H = 768) {
  $bmp = New-Object System.Drawing.Bitmap $W, $H
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $g.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::AntiAliasGridFit
  @{ Bmp = $bmp; G = $g; W = $W; H = $H }
}

function Draw-Parchment($G, $W, $H) {
  $G.Clear([System.Drawing.Color]::FromArgb(255, 245, 236, 214))
  $brush = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(18, 120, 90, 40))
  $rnd = New-Object System.Random 42
  for ($i = 0; $i -lt 140; $i++) {
    $G.FillEllipse($brush, $rnd.Next(0, $W), $rnd.Next(0, $H), 2, 2)
  }
  $brush.Dispose()
}

function Draw-GoldBorder($G, $W, $H) {
  $penOuter = New-Object System.Drawing.Pen ([System.Drawing.Color]::FromArgb(255, 184, 148, 64), 5)
  $penInner = New-Object System.Drawing.Pen ([System.Drawing.Color]::FromArgb(160, 212, 175, 90), 2)
  $G.DrawRectangle($penOuter, 14, 14, ($W - 28), ($H - 28))
  $G.DrawRectangle($penInner, 24, 24, ($W - 48), ($H - 48))
  $orn = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(200, 184, 148, 64))
  foreach ($pt in @(
      @(36, 36),
      @(($W - 44), 36),
      @(36, ($H - 44)),
      @(($W - 44), ($H - 44))
    )) {
    $G.FillEllipse($orn, [int]$pt[0], [int]$pt[1], 8, 8)
  }
  $penOuter.Dispose(); $penInner.Dispose(); $orn.Dispose()
}

function Get-SuitColor($suit) {
  switch ($suit) {
    'H' { [System.Drawing.Color]::FromArgb(255, 176, 42, 55) }
    'D' { [System.Drawing.Color]::FromArgb(255, 186, 64, 48) }
    'C' { [System.Drawing.Color]::FromArgb(255, 28, 36, 48) }
    'S' { [System.Drawing.Color]::FromArgb(255, 28, 36, 48) }
  }
}

function Draw-SuitGlyph($G, $cx, $cy, $size, $suit, $color) {
  # $size is roughly the full height of the pip in pixels
  $brush = New-Object System.Drawing.SolidBrush $color
  $s = [double]$size
  $x = [double]$cx
  $y = [double]$cy

  switch ($suit) {
    'H' {
      $path = New-Object System.Drawing.Drawing2D.GraphicsPath
      $w = $s * 0.92
      $h = $s
      $path.AddBezier(
        ($x), ($y - $h * 0.15),
        ($x - $w * 0.55), ($y - $h * 0.55),
        ($x - $w * 0.55), ($y + $h * 0.05),
        ($x), ($y + $h * 0.48)
      )
      $path.AddBezier(
        ($x), ($y + $h * 0.48),
        ($x + $w * 0.55), ($y + $h * 0.05),
        ($x + $w * 0.55), ($y - $h * 0.55),
        ($x), ($y - $h * 0.15)
      )
      $G.FillPath($brush, $path)
      $path.Dispose()
    }
    'D' {
      $pts = @(
        (New-Object System.Drawing.PointF ($x), ($y - $s * 0.5)),
        (New-Object System.Drawing.PointF ($x + $s * 0.38), ($y)),
        (New-Object System.Drawing.PointF ($x), ($y + $s * 0.5)),
        (New-Object System.Drawing.PointF ($x - $s * 0.38), ($y))
      )
      $G.FillPolygon($brush, $pts)
    }
    'S' {
      $path = New-Object System.Drawing.Drawing2D.GraphicsPath
      $w = $s * 0.92
      $h = $s * 0.78
      $path.AddBezier(
        ($x), ($y - $h * 0.52),
        ($x - $w * 0.6), ($y - $h * 0.05),
        ($x - $w * 0.58), ($y + $h * 0.42),
        ($x), ($y + $h * 0.08)
      )
      $path.AddBezier(
        ($x), ($y + $h * 0.08),
        ($x + $w * 0.58), ($y + $h * 0.42),
        ($x + $w * 0.6), ($y - $h * 0.05),
        ($x), ($y - $h * 0.52)
      )
      $G.FillPath($brush, $path)
      $path.Dispose()
      $stemW = $s * 0.09
      $G.FillRectangle($brush, ($x - $stemW), ($y + $s * 0.02), (2 * $stemW), ($s * 0.36))
      $base = @(
        (New-Object System.Drawing.PointF ($x), ($y + $s * 0.12)),
        (New-Object System.Drawing.PointF ($x + $s * 0.26), ($y + $s * 0.48)),
        (New-Object System.Drawing.PointF ($x - $s * 0.26), ($y + $s * 0.48))
      )
      $G.FillPolygon($brush, $base)
    }
    'C' {
      $r = $s * 0.22
      $G.FillEllipse($brush, ($x - $r - $s * 0.18), ($y - $r - $s * 0.12), (2 * $r), (2 * $r))
      $G.FillEllipse($brush, ($x + $s * 0.18 - $r), ($y - $r - $s * 0.12), (2 * $r), (2 * $r))
      $G.FillEllipse($brush, ($x - $r), ($y - $r - $s * 0.38), (2 * $r), (2 * $r))
      $stem = @(
        (New-Object System.Drawing.PointF ($x - $s * 0.1), ($y + $s * 0.02)),
        (New-Object System.Drawing.PointF ($x + $s * 0.1), ($y + $s * 0.02)),
        (New-Object System.Drawing.PointF ($x + $s * 0.2), ($y + $s * 0.48)),
        (New-Object System.Drawing.PointF ($x - $s * 0.2), ($y + $s * 0.48))
      )
      $G.FillPolygon($brush, $stem)
      $G.FillEllipse($brush, ($x - $r * 0.85), ($y - $r * 0.85), (1.7 * $r), (1.7 * $r))
    }
  }
  $brush.Dispose()
}

function Draw-Corners($G, $W, $H, $rank, $suit) {
  $color = Get-SuitColor $suit
  $brush = New-Object System.Drawing.SolidBrush $color
  $fontRank = New-Object System.Drawing.Font 'Georgia', 82, ([System.Drawing.FontStyle]::Bold)
  $G.DrawString($rank, $fontRank, $brush, 16, 12)
  Draw-SuitGlyph $G 56 160 68 $suit $color

  $state = $G.Save()
  $G.TranslateTransform(($W - 16), ($H - 12))
  $G.RotateTransform(180)
  $G.DrawString($rank, $fontRank, $brush, 0, 0)
  Draw-SuitGlyph $G 40 148 68 $suit $color
  $G.Restore($state)
  $brush.Dispose(); $fontRank.Dispose()
}

function Get-PipLayout([int]$n) {
  switch ($n) {
    2 { @(@(0.5, 0.22), @(0.5, 0.78)) }
    3 { @(@(0.5, 0.20), @(0.5, 0.50), @(0.5, 0.80)) }
    4 { @(@(0.32, 0.24), @(0.68, 0.24), @(0.32, 0.76), @(0.68, 0.76)) }
    5 { @(@(0.32, 0.24), @(0.68, 0.24), @(0.5, 0.50), @(0.32, 0.76), @(0.68, 0.76)) }
    6 { @(@(0.32, 0.22), @(0.68, 0.22), @(0.32, 0.50), @(0.68, 0.50), @(0.32, 0.78), @(0.68, 0.78)) }
    7 { @(@(0.32, 0.20), @(0.68, 0.20), @(0.5, 0.36), @(0.32, 0.52), @(0.68, 0.52), @(0.32, 0.80), @(0.68, 0.80)) }
    8 { @(@(0.32, 0.18), @(0.68, 0.18), @(0.32, 0.38), @(0.68, 0.38), @(0.32, 0.62), @(0.68, 0.62), @(0.32, 0.82), @(0.68, 0.82)) }
    9 { @(@(0.32, 0.18), @(0.68, 0.18), @(0.32, 0.38), @(0.68, 0.38), @(0.5, 0.50), @(0.32, 0.62), @(0.68, 0.62), @(0.32, 0.82), @(0.68, 0.82)) }
    10 { @(@(0.32, 0.16), @(0.68, 0.16), @(0.5, 0.28), @(0.32, 0.40), @(0.68, 0.40), @(0.32, 0.60), @(0.68, 0.60), @(0.5, 0.72), @(0.32, 0.84), @(0.68, 0.84)) }
  }
}

$W = 512; $H = 768
foreach ($suit in @('S', 'H', 'D', 'C')) {
  foreach ($n in 2..10) {
    $card = New-CardCanvas -W $W -H $H
    $G = $card.G
    Draw-Parchment $G $W $H
    Draw-GoldBorder $G $W $H
    Draw-Corners $G $W $H "$n" $suit
    $color = Get-SuitColor $suit
    $layout = Get-PipLayout $n
    $left = 30; $top = 165; $cw = $W - 60; $ch = $H - 310
    $size = if ($n -eq 10) { 100 } elseif ($n -ge 8) { 115 } elseif ($n -ge 6) { 135 } else { 160 }
    foreach ($p in $layout) {
      Draw-SuitGlyph $G ($left + $p[0] * $cw) ($top + $p[1] * $ch) $size $suit $color
    }
    $muted = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(90, 120, 90, 50))
    $f = New-Object System.Drawing.Font 'Georgia', 11, ([System.Drawing.FontStyle]::Italic)
    $sf = New-Object System.Drawing.StringFormat
    $sf.Alignment = [System.Drawing.StringAlignment]::Center
    $G.DrawString('Aurelune', $f, $muted, ($W / 2), ($H - 48), $sf)
    $muted.Dispose(); $f.Dispose(); $sf.Dispose()

    $out = Join-Path $dest ("$n$suit.png")
    $card.Bmp.Save($out, [System.Drawing.Imaging.ImageFormat]::Png)
    $G.Dispose(); $card.Bmp.Dispose()
    Write-Host "Wrote $n$suit.png"
  }
}

Write-Host 'Done.'
