Add-Type -AssemblyName System.Drawing

$talentDir = Join-Path $PSScriptRoot '..\images\talents'
$sourceDir = Join-Path $talentDir 'source'

$assets = @(
    @{ Id = 'icon_talent_strong_body'; Key = [System.Drawing.Color]::FromArgb(0, 255, 0) },
    @{ Id = 'icon_talent_rich_family'; Key = [System.Drawing.Color]::FromArgb(0, 255, 0) },
    @{ Id = 'icon_talent_smart'; Key = [System.Drawing.Color]::FromArgb(0, 255, 0) },
    @{ Id = 'icon_talent_builtin_traffic'; Key = [System.Drawing.Color]::FromArgb(0, 255, 0) },
    @{ Id = 'icon_talent_workaholic'; Key = [System.Drawing.Color]::FromArgb(255, 0, 255) },
    @{ Id = 'icon_talent_startup_genius'; Key = [System.Drawing.Color]::FromArgb(255, 0, 255) },
    @{ Id = 'icon_talent_invest_master'; Key = [System.Drawing.Color]::FromArgb(255, 0, 255) },
    @{ Id = 'icon_talent_traffic_sense'; Key = [System.Drawing.Color]::FromArgb(0, 255, 0) }
)

function Get-ColorDistance {
    param(
        [System.Drawing.Color]$Color,
        [System.Drawing.Color]$Key
    )

    $dr = [int]$Color.R - [int]$Key.R
    $dg = [int]$Color.G - [int]$Key.G
    $db = [int]$Color.B - [int]$Key.B

    return [Math]::Sqrt(($dr * $dr) + ($dg * $dg) + ($db * $db))
}

function Remove-Chroma {
    param(
        [System.Drawing.Bitmap]$Source,
        [System.Drawing.Color]$Key
    )

    $output = New-Object System.Drawing.Bitmap $Source.Width, $Source.Height, ([System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
    $transparentThreshold = 78
    $opaqueThreshold = 170

    for ($y = 0; $y -lt $Source.Height; $y++) {
        for ($x = 0; $x -lt $Source.Width; $x++) {
            $color = $Source.GetPixel($x, $y)
            $distance = Get-ColorDistance $color $Key

            if ($distance -le $transparentThreshold) {
                $output.SetPixel($x, $y, [System.Drawing.Color]::FromArgb(0, 0, 0, 0))
                continue
            }

            $alpha = 255
            if ($distance -lt $opaqueThreshold) {
                $alpha = [Math]::Min(255, [Math]::Max(0, [int](255 * (($distance - $transparentThreshold) / ($opaqueThreshold - $transparentThreshold)))))
            }

            $red = [int]$color.R
            $green = [int]$color.G
            $blue = [int]$color.B

            if ($alpha -lt 255) {
                $mix = 1 - ($alpha / 255)
                $red = [Math]::Min(255, [Math]::Max(0, [int]($red - ([int]$Key.R * $mix * 0.55))))
                $green = [Math]::Min(255, [Math]::Max(0, [int]($green - ([int]$Key.G * $mix * 0.55))))
                $blue = [Math]::Min(255, [Math]::Max(0, [int]($blue - ([int]$Key.B * $mix * 0.55))))
            }

            $output.SetPixel($x, $y, [System.Drawing.Color]::FromArgb($alpha, $red, $green, $blue))
        }
    }

    return $output
}

function Get-AlphaBounds {
    param([System.Drawing.Bitmap]$Bitmap)

    $minX = $Bitmap.Width
    $minY = $Bitmap.Height
    $maxX = -1
    $maxY = -1

    for ($y = 0; $y -lt $Bitmap.Height; $y++) {
        for ($x = 0; $x -lt $Bitmap.Width; $x++) {
            if ($Bitmap.GetPixel($x, $y).A -gt 24) {
                if ($x -lt $minX) { $minX = $x }
                if ($y -lt $minY) { $minY = $y }
                if ($x -gt $maxX) { $maxX = $x }
                if ($y -gt $maxY) { $maxY = $y }
            }
        }
    }

    if ($maxX -lt $minX -or $maxY -lt $minY) {
        return [System.Drawing.Rectangle]::new(0, 0, $Bitmap.Width, $Bitmap.Height)
    }

    $pad = 22
    $minX = [Math]::Max(0, $minX - $pad)
    $minY = [Math]::Max(0, $minY - $pad)
    $maxX = [Math]::Min($Bitmap.Width - 1, $maxX + $pad)
    $maxY = [Math]::Min($Bitmap.Height - 1, $maxY + $pad)

    return [System.Drawing.Rectangle]::new($minX, $minY, $maxX - $minX + 1, $maxY - $minY + 1)
}

function Save-Icon {
    param(
        [string]$SourcePath,
        [string]$OutputPath,
        [System.Drawing.Color]$Key
    )

    $source = [System.Drawing.Bitmap]::FromFile($SourcePath)
    $cutout = Remove-Chroma $source $Key
    $bounds = Get-AlphaBounds $cutout
    $icon = New-Object System.Drawing.Bitmap 512, 512, ([System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
    $graphics = [System.Drawing.Graphics]::FromImage($icon)
    $graphics.Clear([System.Drawing.Color]::FromArgb(0, 0, 0, 0))
    $graphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
    $graphics.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
    $graphics.CompositingQuality = [System.Drawing.Drawing2D.CompositingQuality]::HighQuality

    $targetMax = 420
    $scale = [Math]::Min($targetMax / $bounds.Width, $targetMax / $bounds.Height)
    $targetWidth = [int]($bounds.Width * $scale)
    $targetHeight = [int]($bounds.Height * $scale)
    $targetX = [int]((512 - $targetWidth) / 2)
    $targetY = [int]((512 - $targetHeight) / 2)
    $target = [System.Drawing.Rectangle]::new($targetX, $targetY, $targetWidth, $targetHeight)

    $graphics.DrawImage($cutout, $target, $bounds, [System.Drawing.GraphicsUnit]::Pixel)
    $graphics.Dispose()

    for ($y = 0; $y -lt $icon.Height; $y++) {
        for ($x = 0; $x -lt $icon.Width; $x++) {
            $pixel = $icon.GetPixel($x, $y)

            if ($pixel.A -eq 0) {
                $icon.SetPixel($x, $y, [System.Drawing.Color]::FromArgb(0, 0, 0, 0))
                continue
            }

            if ($pixel.A -lt 240) {
                $distanceToKey = Get-ColorDistance $pixel $Key
                if ($distanceToKey -lt 220) {
                    $edgeMix = 1 - ($pixel.A / 255)
                    $red = [Math]::Min(255, [Math]::Max(0, [int]($pixel.R - ([int]$Key.R * $edgeMix * 0.9))))
                    $green = [Math]::Min(255, [Math]::Max(0, [int]($pixel.G - ([int]$Key.G * $edgeMix * 0.9))))
                    $blue = [Math]::Min(255, [Math]::Max(0, [int]($pixel.B - ([int]$Key.B * $edgeMix * 0.9))))

                    if ($Key.G -eq 255 -and $green -gt 160 -and $red -lt 120 -and $blue -lt 120) {
                        $green = [Math]::Min($green, [Math]::Max($red, $blue) + 70)
                    }

                    if ($Key.R -eq 255 -and $Key.B -eq 255 -and $red -gt 160 -and $blue -gt 160 -and $green -lt 120) {
                        $red = [Math]::Min($red, $green + 90)
                        $blue = [Math]::Min($blue, $green + 90)
                    }

                    $icon.SetPixel($x, $y, [System.Drawing.Color]::FromArgb($pixel.A, $red, $green, $blue))
                }
            }
        }
    }

    $icon.Save($OutputPath, [System.Drawing.Imaging.ImageFormat]::Png)

    $icon.Dispose()
    $cutout.Dispose()
    $source.Dispose()

    [pscustomobject]@{
        File = Split-Path $OutputPath -Leaf
        Bounds = "$($bounds.X),$($bounds.Y),$($bounds.Width),$($bounds.Height)"
        Target = "$targetWidth x $targetHeight"
    }
}

function Draw-Icon {
    param(
        [System.Drawing.Graphics]$Graphics,
        [string]$Path,
        [int]$X,
        [int]$Y,
        [int]$Size
    )

    $image = [System.Drawing.Bitmap]::FromFile($Path)
    $Graphics.DrawImage($image, $X, $Y, $Size, $Size)
    $image.Dispose()
}

New-Item -ItemType Directory -Force $talentDir | Out-Null

foreach ($asset in $assets) {
    $sourcePath = Join-Path $sourceDir "$($asset.Id)_source.png"
    $outputPath = Join-Path $talentDir "$($asset.Id).png"
    Save-Icon $sourcePath $outputPath $asset.Key
}

$preview = New-Object System.Drawing.Bitmap 880, 440, ([System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
$previewGraphics = [System.Drawing.Graphics]::FromImage($preview)
$previewGraphics.Clear([System.Drawing.Color]::FromArgb(244, 247, 251))
$previewGraphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
$previewPositions = @(@(30, 30), @(250, 30), @(470, 30), @(690, 30), @(30, 250), @(250, 250), @(470, 250), @(690, 250))

for ($i = 0; $i -lt $assets.Count; $i++) {
    Draw-Icon $previewGraphics (Join-Path $talentDir "$($assets[$i].Id).png") $previewPositions[$i][0] $previewPositions[$i][1] 160
}

$previewGraphics.Dispose()
$preview.Save((Join-Path $talentDir 'talents-preview.png'), [System.Drawing.Imaging.ImageFormat]::Png)
$preview.Dispose()

$sheet = New-Object System.Drawing.Bitmap 1254, 1254, ([System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
$sheetGraphics = [System.Drawing.Graphics]::FromImage($sheet)
$sheetGraphics.Clear([System.Drawing.Color]::FromArgb(0, 0, 0, 0))
$sheetGraphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
$sheetPositions = @(@(16, 156), @(329, 156), @(642, 156), @(955, 156), @(16, 650), @(329, 650), @(642, 650), @(955, 650))

for ($i = 0; $i -lt $assets.Count; $i++) {
    Draw-Icon $sheetGraphics (Join-Path $talentDir "$($assets[$i].Id).png") $sheetPositions[$i][0] $sheetPositions[$i][1] 282
}

$sheetGraphics.Dispose()
$sheet.Save((Join-Path $talentDir 'talents-sheet.png'), [System.Drawing.Imaging.ImageFormat]::Png)
$sheet.Dispose()

$sheetKey = New-Object System.Drawing.Bitmap 1254, 1254, ([System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
$sheetKeyGraphics = [System.Drawing.Graphics]::FromImage($sheetKey)
$sheetKeyGraphics.Clear([System.Drawing.Color]::FromArgb(244, 247, 251))
$sheetKeyGraphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic

for ($i = 0; $i -lt $assets.Count; $i++) {
    Draw-Icon $sheetKeyGraphics (Join-Path $talentDir "$($assets[$i].Id).png") $sheetPositions[$i][0] $sheetPositions[$i][1] 282
}

$sheetKeyGraphics.Dispose()
$sheetKey.Save((Join-Path $talentDir 'talents-sheet-key.png'), [System.Drawing.Imaging.ImageFormat]::Png)
$sheetKey.Dispose()
