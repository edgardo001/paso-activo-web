<#
  Genera los iconos PNG de PasoActivo con el mismo diseño que icon.svg.
  Dibujo nativo con GDI+ a 4x y reducción bicúbica: sin navegador, sin recortes.

  Uso:  pwsh -NoProfile -File scripts/make-icons.ps1
#>

Add-Type -AssemblyName System.Drawing

$ErrorActionPreference = "Stop"
$root = if ($PSScriptRoot) { Split-Path -Parent $PSScriptRoot } else { (Get-Location).Path }

# Proporciones tomadas de icon.svg (viewBox 512x512)
$VIEW = 512.0
$RING_R = 168.0
$RING_W = 40.0
$DOT_R = 15.0
$SS = 4  # supersampling

function New-Icon {
  param([int]$Size, [string]$OutFile)

  $s = [float]($Size * $SS)
  $k = $s / $VIEW
  $px = [int]($Size * $SS)

  $bmp = [System.Drawing.Bitmap]::new($px, $px, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
  $g.CompositingQuality = [System.Drawing.Drawing2D.CompositingQuality]::HighQuality

  # --- Fondo con gradiente radial ---
  $rect = [System.Drawing.RectangleF]::new(0, 0, $s, $s)
  $bgPath = [System.Drawing.Drawing2D.GraphicsPath]::new()
  $bgPath.AddRectangle($rect)
  $pgb = [System.Drawing.Drawing2D.PathGradientBrush]::new($bgPath)
  $pgb.CenterPoint = [System.Drawing.PointF]::new([float]($s * 0.50), [float]($s * 0.36))
  $pgb.CenterColor = [System.Drawing.Color]::FromArgb(255, 22, 35, 58)
  $pgb.SurroundColors = [System.Drawing.Color[]]@([System.Drawing.Color]::FromArgb(255, 9, 13, 22))
  $g.FillRectangle($pgb, $rect)

  $cx = $s / 2.0
  $cy = $s / 2.0
  $r = $RING_R * $k
  $ringW = $RING_W * $k

  # --- Pista del anillo ---
  $trackPen = [System.Drawing.Pen]::new([System.Drawing.Color]::FromArgb(255, 34, 48, 74), $ringW)
  $g.DrawEllipse($trackPen, [float]($cx - $r), [float]($cy - $r), [float](2 * $r), [float](2 * $r))
  $trackPen.Dispose()

  $arcRect = [System.Drawing.RectangleF]::new([float]($cx - $r), [float]($cy - $r), [float](2 * $r), [float](2 * $r))

  # --- Bloque de trote: 240 grados ---
  $runPath = [System.Drawing.Drawing2D.GraphicsPath]::new()
  $runPath.AddArc($arcRect, -90, 240)
  $runBrush = [System.Drawing.Drawing2D.LinearGradientBrush]::new(
    $arcRect,
    [System.Drawing.Color]::FromArgb(255, 52, 211, 153),
    [System.Drawing.Color]::FromArgb(255, 16, 185, 129),
    [float]45
  )
  $runPen = [System.Drawing.Pen]::new($runBrush, $ringW)
  $runPen.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
  $runPen.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
  $g.DrawPath($runPen, $runPath)
  $runPen.Dispose(); $runBrush.Dispose(); $runPath.Dispose()

  # --- Bloque de caminata: 120 grados ---
  $walkPath = [System.Drawing.Drawing2D.GraphicsPath]::new()
  $walkPath.AddArc($arcRect, 150, 120)
  $walkBrush = [System.Drawing.Drawing2D.LinearGradientBrush]::new(
    $arcRect,
    [System.Drawing.Color]::FromArgb(255, 125, 211, 252),
    [System.Drawing.Color]::FromArgb(255, 56, 189, 248),
    [float]45
  )
  $walkPen = [System.Drawing.Pen]::new($walkBrush, $ringW)
  $walkPen.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
  $walkPen.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
  $g.DrawPath($walkPen, $walkPath)
  $walkPen.Dispose(); $walkBrush.Dispose(); $walkPath.Dispose()

  # --- Punto de retorno (mitad del recorrido, a 150 grados) ---
  $dotR = $DOT_R * $k
  $dotX = [float]($cx + $r * [Math]::Cos(150 * [Math]::PI / 180))
  $dotY = [float]($cy + $r * [Math]::Sin(150 * [Math]::PI / 180))
  $dotBrush = [System.Drawing.SolidBrush]::new([System.Drawing.Color]::FromArgb(255, 168, 85, 247))
  $g.FillEllipse($dotBrush, [float]($dotX - $dotR), [float]($dotY - $dotR), [float](2 * $dotR), [float](2 * $dotR))
  $dotBrush.Dispose()

  # --- Botón de inicio (triángulo con esquinas redondeadas) ---
  $white = [System.Drawing.Color]::FromArgb(255, 248, 250, 252)
  $pts = [System.Drawing.PointF[]]@(
    [System.Drawing.PointF]::new([float](243 * $k), [float](204 * $k)),
    [System.Drawing.PointF]::new([float](243 * $k), [float](308 * $k)),
    [System.Drawing.PointF]::new([float](332 * $k), [float](256 * $k))
  )
  $tri = [System.Drawing.Drawing2D.GraphicsPath]::new()
  $tri.AddPolygon($pts)
  $triBrush = [System.Drawing.SolidBrush]::new($white)
  $triPen = [System.Drawing.Pen]::new($white, [float](12 * $k))
  $triPen.LineJoin = [System.Drawing.Drawing2D.LineJoin]::Round
  $g.FillPath($triBrush, $tri)
  $g.DrawPath($triPen, $tri)
  $triBrush.Dispose(); $triPen.Dispose(); $tri.Dispose()

  # --- Reducción final a tamaño exacto ---
  $final = [System.Drawing.Bitmap]::new($Size, $Size, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $g2 = [System.Drawing.Graphics]::FromImage($final)
  $g2.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $g2.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
  $g2.CompositingQuality = [System.Drawing.Drawing2D.CompositingQuality]::HighQuality
  $g2.DrawImage($bmp, [System.Drawing.Rectangle]::new(0, 0, $Size, $Size))

  $final.Save($OutFile, [System.Drawing.Imaging.ImageFormat]::Png)

  $g2.Dispose(); $final.Dispose(); $g.Dispose(); $bmp.Dispose()
  $bgPath.Dispose(); $pgb.Dispose()

  "{0,-24} {1}x{1}" -f (Split-Path -Leaf $OutFile), $Size
}

New-Icon -Size 512 -OutFile (Join-Path $root "icon-512.png")
New-Icon -Size 192 -OutFile (Join-Path $root "icon-192.png")
New-Icon -Size 180 -OutFile (Join-Path $root "apple-touch-icon.png")
