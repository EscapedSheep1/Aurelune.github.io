# Generate mystical pip cards (2-10) for Aurelune
Add-Type -AssemblyName System.Drawing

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
  $pts = @(
    @(36, 36),
    @(($W - 44), 36),
    @(36, ($H - 44)),
    @(($W - 44), ($H - 44))
  )
  foreach ($pt in $pts) {
    $G.FillEllipse($orn, [int]$pt[0], [int]$pt[1], 8, 8)
  }
  $penOuter.Dispose(); $penInner.Dispose(); $orn.Dispose()
}

function Get-SuitSymbol($suit) {
  switch ($suit) {
    'H' { [char]0x2665 }
    'D' { [char]0x2666 }
    'C' { [char]0x2663 }
    'S' { [char]0x2660 }
  }
}

function Get-SuitColor($suit) {
  switch ($suit) {
    'H' { [System.Drawing.Color]::FromArgb(255, 176, 42, 55) }
    'D' { [System.Drawing.Color]::FromArgb(255, 186, 64, 48) }
    'C' { [System.Drawing.Color]::FromArgb(255, 28, 36, 48) }
    'S' { [System.Drawing.Color]::FromArgb(255, 28, 36, 48) }
  }
}

function Draw-Corners($G, $W, $H, $rank, $suit) {
  $color = Get-SuitColor $suit
  $sym = Get-SuitSymbol $suit
  $brush = New-Object System.Drawing.SolidBrush $color
  $fontRank = New-Object System.Drawing.Font 'Georgia', 54, ([System.Drawing.FontStyle]::Bold)
  $fontSym = New-Object System.Drawing.Font 'Segoe UI Symbol', 44
  $G.DrawString($rank, $fontRank, $brush, 28, 24)
  $G.DrawString([string]$sym, $fontSym, $brush, 30, 88)
  $state = $G.Save()
  $G.TranslateTransform(($W - 28), ($H - 24))
  $G.RotateTransform(180)
  $G.DrawString($rank, $fontRank, $brush, 0, 0)
  $G.DrawString([string]$sym, $fontSym, $brush, 2, 64)
  $G.Restore($state)
  $brush.Dispose(); $fontRank.Dispose(); $fontSym.Dispose()
}

function Draw-SuitAt($G, $x, $y, $size, $suit, $color) {
  $sym = Get-SuitSymbol $suit
  $brush = New-Object System.Drawing.SolidBrush $color
  $font = New-Object System.Drawing.Font 'Segoe UI Symbol', $size
  $sf = New-Object System.Drawing.StringFormat
  $sf.Alignment = [System.Drawing.StringAlignment]::Center
  $sf.LineAlignment = [System.Drawing.StringAlignment]::Center
  $G.DrawString([string]$sym, $font, $brush, $x, $y, $sf)
  $spark = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(120, 212, 175, 90))
  $G.FillEllipse($spark, ($x + $size * 0.35), ($y - $size * 0.45), 4, 4)
  $brush.Dispose(); $font.Dispose(); $sf.Dispose(); $spark.Dispose()
}

function Get-PipLayout([int]$n) {
  switch ($n) {
    2 { @(@(0.5, 0.28), @(0.5, 0.72)) }
    3 { @(@(0.5, 0.26), @(0.5, 0.50), @(0.5, 0.74)) }
    4 { @(@(0.35, 0.30), @(0.65, 0.30), @(0.35, 0.70), @(0.65, 0.70)) }
    5 { @(@(0.35, 0.30), @(0.65, 0.30), @(0.5, 0.50), @(0.35, 0.70), @(0.65, 0.70)) }
    6 { @(@(0.35, 0.28), @(0.65, 0.28), @(0.35, 0.50), @(0.65, 0.50), @(0.35, 0.72), @(0.65, 0.72)) }
    7 { @(@(0.35, 0.26), @(0.65, 0.26), @(0.5, 0.40), @(0.35, 0.52), @(0.65, 0.52), @(0.35, 0.74), @(0.65, 0.74)) }
    8 { @(@(0.35, 0.24), @(0.65, 0.24), @(0.35, 0.42), @(0.65, 0.42), @(0.35, 0.60), @(0.65, 0.60), @(0.35, 0.78), @(0.65, 0.78)) }
    9 { @(@(0.35, 0.24), @(0.65, 0.24), @(0.35, 0.42), @(0.65, 0.42), @(0.5, 0.50), @(0.35, 0.60), @(0.65, 0.60), @(0.35, 0.78), @(0.65, 0.78)) }
    10 { @(@(0.35, 0.22), @(0.65, 0.22), @(0.5, 0.32), @(0.35, 0.42), @(0.65, 0.42), @(0.35, 0.60), @(0.65, 0.60), @(0.5, 0.70), @(0.35, 0.80), @(0.65, 0.80)) }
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
    $left = 60; $top = 130; $cw = $W - 120; $ch = $H - 260
    $size = if ($n -ge 9) { 58 } elseif ($n -ge 7) { 66 } else { 78 }
    foreach ($p in $layout) {
      Draw-SuitAt $G ($left + $p[0] * $cw) ($top + $p[1] * $ch) $size $suit $color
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
