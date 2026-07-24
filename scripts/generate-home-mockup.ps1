Add-Type -AssemblyName System.Drawing

$homeDir = Join-Path $PSScriptRoot '..\images\home'
$sourceDir = Join-Path $homeDir 'source'
$outputPath = Join-Path $homeDir 'home-screen-mockup.png'
$bgPath = Join-Path $sourceDir 'bg_home_city_source.png'

function New-RoundedRectPath {
    param(
        [float]$X,
        [float]$Y,
        [float]$Width,
        [float]$Height,
        [float]$Radius
    )

    $path = New-Object System.Drawing.Drawing2D.GraphicsPath
    $diameter = $Radius * 2
    $path.AddArc($X, $Y, $diameter, $diameter, 180, 90)
    $path.AddArc($X + $Width - $diameter, $Y, $diameter, $diameter, 270, 90)
    $path.AddArc($X + $Width - $diameter, $Y + $Height - $diameter, $diameter, $diameter, 0, 90)
    $path.AddArc($X, $Y + $Height - $diameter, $diameter, $diameter, 90, 90)
    $path.CloseFigure()
    return $path
}

function Draw-RoundedRect {
    param(
        [System.Drawing.Graphics]$Graphics,
        [System.Drawing.Brush]$Brush,
        [System.Drawing.Pen]$Pen,
        [float]$X,
        [float]$Y,
        [float]$Width,
        [float]$Height,
        [float]$Radius
    )

    $path = New-RoundedRectPath $X $Y $Width $Height $Radius
    if ($Brush -ne $null) { $Graphics.FillPath($Brush, $path) }
    if ($Pen -ne $null) { $Graphics.DrawPath($Pen, $path) }
    $path.Dispose()
}

function Draw-CenteredText {
    param(
        [System.Drawing.Graphics]$Graphics,
        [string]$Text,
        [System.Drawing.Font]$Font,
        [System.Drawing.Brush]$Brush,
        [float]$X,
        [float]$Y,
        [float]$Width,
        [float]$Height
    )

    $format = New-Object System.Drawing.StringFormat
    $format.Alignment = [System.Drawing.StringAlignment]::Center
    $format.LineAlignment = [System.Drawing.StringAlignment]::Center
    $Graphics.DrawString($Text, $Font, $Brush, [System.Drawing.RectangleF]::new($X, $Y, $Width, $Height), $format)
    $format.Dispose()
}

function Draw-LeftText {
    param(
        [System.Drawing.Graphics]$Graphics,
        [string]$Text,
        [System.Drawing.Font]$Font,
        [System.Drawing.Brush]$Brush,
        [float]$X,
        [float]$Y,
        [float]$Width,
        [float]$Height
    )

    $format = New-Object System.Drawing.StringFormat
    $format.Alignment = [System.Drawing.StringAlignment]::Near
    $format.LineAlignment = [System.Drawing.StringAlignment]::Center
    $format.Trimming = [System.Drawing.StringTrimming]::EllipsisCharacter
    $Graphics.DrawString($Text, $Font, $Brush, [System.Drawing.RectangleF]::new($X, $Y, $Width, $Height), $format)
    $format.Dispose()
}

function Draw-ImageContained {
    param(
        [System.Drawing.Graphics]$Graphics,
        [string]$Path,
        [float]$X,
        [float]$Y,
        [float]$Width,
        [float]$Height
    )

    $image = [System.Drawing.Bitmap]::FromFile($Path)
    $scale = [Math]::Min($Width / $image.Width, $Height / $image.Height)
    $targetWidth = $image.Width * $scale
    $targetHeight = $image.Height * $scale
    $targetX = $X + (($Width - $targetWidth) / 2)
    $targetY = $Y + (($Height - $targetHeight) / 2)
    $Graphics.DrawImage($image, [System.Drawing.RectangleF]::new($targetX, $targetY, $targetWidth, $targetHeight))
    $image.Dispose()
}

function Draw-IconButton {
    param(
        [System.Drawing.Graphics]$Graphics,
        [string]$Label,
        [string]$IconPath,
        [float]$X,
        [float]$Y,
        [float]$Width,
        [float]$Height,
        [System.Drawing.Color]$Accent
    )

    $shadow = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(34, 48, 72, 96))
    $fill = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(242, 255, 255, 255))
    $pen = New-Object System.Drawing.Pen ([System.Drawing.Color]::FromArgb(120, $Accent.R, $Accent.G, $Accent.B)), 3
    $labelBrush = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(255, 38, 50, 56))
    $font = New-Object System.Drawing.Font 'Microsoft YaHei UI', 34, ([System.Drawing.FontStyle]::Bold), ([System.Drawing.GraphicsUnit]::Pixel)

    Draw-RoundedRect $Graphics $shadow $null ($X + 0) ($Y + 10) $Width $Height 34
    Draw-RoundedRect $Graphics $fill $pen $X $Y $Width $Height 34
    Draw-ImageContained $Graphics $IconPath ($X + 32) ($Y + 18) 96 96
    Draw-LeftText $Graphics $Label $font $labelBrush ($X + 140) ($Y + 16) ($Width - 160) ($Height - 32)

    $shadow.Dispose()
    $fill.Dispose()
    $pen.Dispose()
    $labelBrush.Dispose()
    $font.Dispose()
}

New-Item -ItemType Directory -Force $homeDir | Out-Null

$background = [System.Drawing.Bitmap]::FromFile($bgPath)
$canvas = New-Object System.Drawing.Bitmap 1080, 1920, ([System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
$graphics = [System.Drawing.Graphics]::FromImage($canvas)
$graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
$graphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
$graphics.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
$graphics.CompositingQuality = [System.Drawing.Drawing2D.CompositingQuality]::HighQuality

$graphics.DrawImage($background, 0, 0, 1080, 1920)
$background.Dispose()

$darkBrush = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(255, 38, 50, 56))
$subBrush = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(225, 82, 98, 112))
$whiteBrush = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(255, 255, 255, 255))
$goldBrush = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(255, 245, 184, 61))
$greenBrush = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(255, 53, 184, 107))
$panelBrush = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(236, 255, 255, 255))
$panelPen = New-Object System.Drawing.Pen ([System.Drawing.Color]::FromArgb(120, 226, 235, 246)), 3
$goldPen = New-Object System.Drawing.Pen ([System.Drawing.Color]::FromArgb(255, 245, 184, 61)), 4

$titleFont = New-Object System.Drawing.Font 'Microsoft YaHei UI', 92, ([System.Drawing.FontStyle]::Bold), ([System.Drawing.GraphicsUnit]::Pixel)
$sloganFont = New-Object System.Drawing.Font 'Microsoft YaHei UI', 34, ([System.Drawing.FontStyle]::Bold), ([System.Drawing.GraphicsUnit]::Pixel)
$nameFont = New-Object System.Drawing.Font 'Microsoft YaHei UI', 34, ([System.Drawing.FontStyle]::Bold), ([System.Drawing.GraphicsUnit]::Pixel)
$smallFont = New-Object System.Drawing.Font 'Microsoft YaHei UI', 26, ([System.Drawing.FontStyle]::Regular), ([System.Drawing.GraphicsUnit]::Pixel)
$buttonFont = New-Object System.Drawing.Font 'Microsoft YaHei UI', 48, ([System.Drawing.FontStyle]::Bold), ([System.Drawing.GraphicsUnit]::Pixel)
$valueFont = New-Object System.Drawing.Font 'Microsoft YaHei UI', 30, ([System.Drawing.FontStyle]::Bold), ([System.Drawing.GraphicsUnit]::Pixel)

Draw-CenteredText $graphics '人生模拟' $titleFont $darkBrush 70 88 940 118
Draw-CenteredText $graphics '云函数联调示例' $sloganFont $subBrush 220 198 640 54

Draw-RoundedRect $graphics $panelBrush $panelPen 64 300 952 190 42
Draw-ImageContained $graphics (Join-Path (Get-Location) 'images\miniprogram-avatar.png') 104 334 118 118
Draw-LeftText $graphics '玩家昵称' $nameFont $darkBrush 250 326 360 52
Draw-LeftText $graphics '今日也要认真搞钱' $smallFont $subBrush 250 382 430 42
Draw-RoundedRect $graphics $goldBrush $null 730 348 232 76 38
Draw-CenteredText $graphics '金币 1280' $valueFont $whiteBrush 730 348 232 76

Draw-RoundedRect $graphics (New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(230, 255, 255, 255))) $panelPen 76 560 928 330 44
Draw-ImageContained $graphics (Join-Path (Get-Location) 'images\roles\role_office_newcomer.png') 86 494 390 500
Draw-LeftText $graphics '开启新人生' $buttonFont $darkBrush 472 610 420 76
Draw-LeftText $graphics '随机三种身份，从18岁开始逆袭' $smallFont $subBrush 474 690 430 42

$startFill = [System.Drawing.Drawing2D.LinearGradientBrush]::new([System.Drawing.Rectangle]::new(454, 760, 466, 104), [System.Drawing.Color]::FromArgb(255, 245, 184, 61), [System.Drawing.Color]::FromArgb(255, 255, 145, 47), 0)
Draw-RoundedRect $graphics $startFill $null 454 760 466 104 52
Draw-CenteredText $graphics '开始人生' $buttonFont $whiteBrush 454 760 466 104
$startFill.Dispose()

Draw-IconButton $graphics '天赋升级' (Join-Path (Get-Location) 'images\talents\icon_talent_startup_genius.png') 76 950 928 138 ([System.Drawing.Color]::FromArgb(53, 184, 107))
Draw-IconButton $graphics '成就图鉴' (Join-Path (Get-Location) 'images\achievements\badge_first_million.png') 76 1118 928 138 ([System.Drawing.Color]::FromArgb(245, 184, 61))
Draw-IconButton $graphics '财富榜' (Join-Path (Get-Location) 'images\attributes\icon_attr_wealth.png') 76 1286 928 138 ([System.Drawing.Color]::FromArgb(59, 130, 246))

Draw-RoundedRect $graphics (New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(228, 255, 255, 255))) $panelPen 76 1484 928 238 38
Draw-LeftText $graphics '最近最好成绩' $nameFont $darkBrush 120 1518 360 52
Draw-LeftText $graphics '财富  1,280,000' $valueFont $goldBrush 120 1588 360 46
Draw-LeftText $graphics '评分  A' $valueFont $greenBrush 530 1588 220 46
Draw-LeftText $graphics '已解锁成就  6 / 20' $smallFont $subBrush 120 1652 420 42
$comebackBadgePath = Join-Path (Get-Location) "images\achievements\badge_comeback_life.png"
Draw-ImageContained $graphics $comebackBadgePath 790 1512 150 150

$graphics.Dispose()
$canvas.Save($outputPath, [System.Drawing.Imaging.ImageFormat]::Png)
$canvas.Dispose()

$darkBrush.Dispose()
$subBrush.Dispose()
$whiteBrush.Dispose()
$goldBrush.Dispose()
$greenBrush.Dispose()
$panelBrush.Dispose()
$panelPen.Dispose()
$goldPen.Dispose()
$titleFont.Dispose()
$sloganFont.Dispose()
$nameFont.Dispose()
$smallFont.Dispose()
$buttonFont.Dispose()
$valueFont.Dispose()
