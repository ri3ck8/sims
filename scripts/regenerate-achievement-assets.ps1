Add-Type -AssemblyName System.Drawing
Add-Type -ReferencedAssemblies System.Drawing -TypeDefinition @'
using System;
using System.Collections.Generic;
using System.Drawing;

public static class AchievementImageBounds
{
    public static Rectangle GetLargestAlphaBounds(Bitmap bitmap, int alphaThreshold, int padding)
    {
        int width = bitmap.Width;
        int height = bitmap.Height;
        bool[] visited = new bool[width * height];
        Rectangle best = new Rectangle(0, 0, width, height);
        int bestArea = 0;

        for (int y = 0; y < height; y++)
        {
            for (int x = 0; x < width; x++)
            {
                int index = y * width + x;
                if (visited[index] || bitmap.GetPixel(x, y).A <= alphaThreshold)
                {
                    visited[index] = true;
                    continue;
                }

                int minX = x;
                int minY = y;
                int maxX = x;
                int maxY = y;
                int area = 0;
                Queue<int> queue = new Queue<int>();
                queue.Enqueue(index);
                visited[index] = true;

                while (queue.Count > 0)
                {
                    int current = queue.Dequeue();
                    int cx = current % width;
                    int cy = current / width;
                    area++;

                    if (cx < minX) minX = cx;
                    if (cy < minY) minY = cy;
                    if (cx > maxX) maxX = cx;
                    if (cy > maxY) maxY = cy;

                    EnqueueIfOpaque(bitmap, visited, queue, width, height, cx + 1, cy, alphaThreshold);
                    EnqueueIfOpaque(bitmap, visited, queue, width, height, cx - 1, cy, alphaThreshold);
                    EnqueueIfOpaque(bitmap, visited, queue, width, height, cx, cy + 1, alphaThreshold);
                    EnqueueIfOpaque(bitmap, visited, queue, width, height, cx, cy - 1, alphaThreshold);
                }

                if (area > bestArea)
                {
                    bestArea = area;
                    best = Rectangle.FromLTRB(minX, minY, maxX + 1, maxY + 1);
                }
            }
        }

        if (bestArea <= 0)
        {
            return new Rectangle(0, 0, width, height);
        }

        int paddedX = Math.Max(0, best.X - padding);
        int paddedY = Math.Max(0, best.Y - padding);
        int paddedRight = Math.Min(width, best.Right + padding);
        int paddedBottom = Math.Min(height, best.Bottom + padding);
        return Rectangle.FromLTRB(paddedX, paddedY, paddedRight, paddedBottom);
    }

    private static void EnqueueIfOpaque(Bitmap bitmap, bool[] visited, Queue<int> queue, int width, int height, int x, int y, int alphaThreshold)
    {
        if (x < 0 || y < 0 || x >= width || y >= height)
        {
            return;
        }

        int index = y * width + x;
        if (visited[index])
        {
            return;
        }

        visited[index] = true;
        if (bitmap.GetPixel(x, y).A > alphaThreshold)
        {
            queue.Enqueue(index);
        }
    }
}
'@

$achievementDir = Join-Path $PSScriptRoot '..\images\achievements'
$sourceDir = Join-Path $achievementDir 'source'
$lockedDir = Join-Path $achievementDir 'locked'

$groups = @(
    @{
        Source = 'wealth_badges_source.png'
        Key = [System.Drawing.Color]::FromArgb(0, 255, 0)
        Items = @(
            'badge_first_million',
            'badge_billionaire',
            'badge_business_tycoon',
            'badge_wealth_legend',
            'badge_wealth_peak'
        )
    },
    @{
        Source = 'fans_badges_source.png'
        Key = [System.Drawing.Color]::FromArgb(0, 255, 0)
        Items = @(
            'badge_known_creator',
            'badge_top_streamer',
            'badge_national_idol',
            'badge_super_influencer',
            'badge_traffic_king'
        )
    },
    @{
        Source = 'life_badges_source.png'
        Key = [System.Drawing.Color]::FromArgb(255, 0, 255)
        Items = @(
            'badge_hard_worker',
            'badge_iron_body',
            'badge_comeback_life',
            'badge_lifelong_learning',
            'badge_fit_life'
        )
    },
    @{
        Source = 'hidden_badges_source.png'
        Key = [System.Drawing.Color]::FromArgb(255, 0, 255)
        Items = @(
            'badge_invest_lucky',
            'badge_invest_failure',
            'badge_viral_overnight',
            'badge_overtime_machine',
            'badge_hotspot_operator'
        )
    }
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

    return [AchievementImageBounds]::GetLargestAlphaBounds($Bitmap, 24, 18)
}

function Save-Badge {
    param(
        [System.Drawing.Bitmap]$SourceSheet,
        [int]$Index,
        [string]$OutputPath,
        [System.Drawing.Color]$Key
    )

    $cellWidth = [int]($SourceSheet.Width / 5)
    $cellRect = [System.Drawing.Rectangle]::new($Index * $cellWidth, 0, $cellWidth, $SourceSheet.Height)
    $cell = New-Object System.Drawing.Bitmap $cellRect.Width, $cellRect.Height, ([System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
    $cellGraphics = [System.Drawing.Graphics]::FromImage($cell)
    $cellGraphics.DrawImage($SourceSheet, 0, 0, $cellRect, [System.Drawing.GraphicsUnit]::Pixel)
    $cellGraphics.Dispose()

    $cutout = Remove-Chroma $cell $Key
    $bounds = Get-AlphaBounds $cutout
    $badge = New-Object System.Drawing.Bitmap 512, 512, ([System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
    $graphics = [System.Drawing.Graphics]::FromImage($badge)
    $graphics.Clear([System.Drawing.Color]::FromArgb(0, 0, 0, 0))
    $graphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
    $graphics.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
    $graphics.CompositingQuality = [System.Drawing.Drawing2D.CompositingQuality]::HighQuality

    $targetMax = 456
    $scale = [Math]::Min($targetMax / $bounds.Width, $targetMax / $bounds.Height)
    $targetWidth = [int]($bounds.Width * $scale)
    $targetHeight = [int]($bounds.Height * $scale)
    $target = [System.Drawing.Rectangle]::new([int]((512 - $targetWidth) / 2), [int]((512 - $targetHeight) / 2), $targetWidth, $targetHeight)

    $graphics.DrawImage($cutout, $target, $bounds, [System.Drawing.GraphicsUnit]::Pixel)
    $graphics.Dispose()
    $badge.Save($OutputPath, [System.Drawing.Imaging.ImageFormat]::Png)

    $badge.Dispose()
    $cutout.Dispose()
    $cell.Dispose()
}

function Save-LockedBadge {
    param(
        [string]$SourcePath,
        [string]$OutputPath
    )

    $source = [System.Drawing.Bitmap]::FromFile($SourcePath)
    $locked = New-Object System.Drawing.Bitmap $source.Width, $source.Height, ([System.Drawing.Imaging.PixelFormat]::Format32bppArgb)

    for ($y = 0; $y -lt $source.Height; $y++) {
        for ($x = 0; $x -lt $source.Width; $x++) {
            $pixel = $source.GetPixel($x, $y)
            if ($pixel.A -eq 0) {
                $locked.SetPixel($x, $y, [System.Drawing.Color]::FromArgb(0, 0, 0, 0))
                continue
            }

            $gray = [int](([int]$pixel.R + [int]$pixel.G + [int]$pixel.B) / 3)
            $red = [Math]::Min(210, [int]($gray * 0.62 + 44))
            $green = [Math]::Min(220, [int]($gray * 0.68 + 54))
            $blue = [Math]::Min(235, [int]($gray * 0.82 + 72))
            $alpha = [Math]::Min(255, [int]($pixel.A * 0.72))
            $locked.SetPixel($x, $y, [System.Drawing.Color]::FromArgb($alpha, $red, $green, $blue))
        }
    }

    $locked.Save($OutputPath, [System.Drawing.Imaging.ImageFormat]::Png)
    $locked.Dispose()
    $source.Dispose()
}

function Draw-Image {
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

function Save-HiddenPlaceholder {
    param([string]$OutputPath)

    $badge = New-Object System.Drawing.Bitmap 512, 512, ([System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
    $graphics = [System.Drawing.Graphics]::FromImage($badge)
    $graphics.Clear([System.Drawing.Color]::FromArgb(0, 0, 0, 0))
    $graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias

    $outerBrush = [System.Drawing.Drawing2D.LinearGradientBrush]::new([System.Drawing.Rectangle]::new(56, 56, 400, 400), [System.Drawing.Color]::FromArgb(220, 164, 178, 198), [System.Drawing.Color]::FromArgb(220, 68, 86, 120), 45)
    $innerBrush = [System.Drawing.Drawing2D.LinearGradientBrush]::new([System.Drawing.Rectangle]::new(92, 92, 328, 328), [System.Drawing.Color]::FromArgb(235, 47, 61, 91), [System.Drawing.Color]::FromArgb(235, 20, 28, 48), 90)
    $markBrush = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(225, 192, 204, 224))
    $sparkBrush = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(230, 245, 184, 61))
    $pen = New-Object System.Drawing.Pen ([System.Drawing.Color]::FromArgb(180, 235, 244, 255)), 12

    $graphics.FillEllipse($outerBrush, 56, 56, 400, 400)
    $graphics.DrawEllipse($pen, 70, 70, 372, 372)
    $graphics.FillEllipse($innerBrush, 102, 102, 308, 308)
    $graphics.FillPie($markBrush, 185, 136, 150, 170, 205, 255)
    $graphics.FillEllipse($markBrush, 226, 332, 58, 58)
    $graphics.FillPolygon($sparkBrush, @(
        [System.Drawing.Point]::new(150, 170),
        [System.Drawing.Point]::new(164, 205),
        [System.Drawing.Point]::new(200, 218),
        [System.Drawing.Point]::new(164, 232),
        [System.Drawing.Point]::new(150, 268),
        [System.Drawing.Point]::new(136, 232),
        [System.Drawing.Point]::new(100, 218),
        [System.Drawing.Point]::new(136, 205)
    ))
    $graphics.FillPolygon($sparkBrush, @(
        [System.Drawing.Point]::new(360, 224),
        [System.Drawing.Point]::new(370, 250),
        [System.Drawing.Point]::new(396, 260),
        [System.Drawing.Point]::new(370, 270),
        [System.Drawing.Point]::new(360, 296),
        [System.Drawing.Point]::new(350, 270),
        [System.Drawing.Point]::new(324, 260),
        [System.Drawing.Point]::new(350, 250)
    ))

    $graphics.Dispose()
    $outerBrush.Dispose()
    $innerBrush.Dispose()
    $markBrush.Dispose()
    $sparkBrush.Dispose()
    $pen.Dispose()
    $badge.Save($OutputPath, [System.Drawing.Imaging.ImageFormat]::Png)
    $badge.Dispose()
}

New-Item -ItemType Directory -Force $achievementDir | Out-Null
New-Item -ItemType Directory -Force $lockedDir | Out-Null

$assetIds = New-Object System.Collections.Generic.List[string]

foreach ($group in $groups) {
    $sourcePath = Join-Path $sourceDir $group.Source
    $sheet = [System.Drawing.Bitmap]::FromFile($sourcePath)

    for ($i = 0; $i -lt $group.Items.Count; $i++) {
        $id = $group.Items[$i]
        $outputPath = Join-Path $achievementDir "$id.png"
        Save-Badge $sheet $i $outputPath $group.Key
        Save-LockedBadge $outputPath (Join-Path $lockedDir "$($id)_locked.png")
        $assetIds.Add($id)
    }

    $sheet.Dispose()
}

Save-HiddenPlaceholder (Join-Path $achievementDir 'badge_hidden_placeholder.png')

$preview = New-Object System.Drawing.Bitmap 1260, 1040, ([System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
$previewGraphics = [System.Drawing.Graphics]::FromImage($preview)
$previewGraphics.Clear([System.Drawing.Color]::FromArgb(244, 247, 251))
$previewGraphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic

for ($i = 0; $i -lt $assetIds.Count; $i++) {
    $column = $i % 5
    $row = [int][Math]::Floor($i / 5)
    Draw-Image $previewGraphics (Join-Path $achievementDir "$($assetIds[$i]).png") (30 + $column * 246) (30 + $row * 246) 210
}

$previewGraphics.Dispose()
$preview.Save((Join-Path $achievementDir 'achievements-preview.png'), [System.Drawing.Imaging.ImageFormat]::Png)
$preview.Dispose()

$sheetOutput = New-Object System.Drawing.Bitmap 1280, 1024, ([System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
$sheetGraphics = [System.Drawing.Graphics]::FromImage($sheetOutput)
$sheetGraphics.Clear([System.Drawing.Color]::FromArgb(0, 0, 0, 0))
$sheetGraphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic

for ($i = 0; $i -lt $assetIds.Count; $i++) {
    $column = $i % 5
    $row = [int][Math]::Floor($i / 5)
    Draw-Image $sheetGraphics (Join-Path $achievementDir "$($assetIds[$i]).png") ($column * 256) ($row * 256) 256
}

$sheetGraphics.Dispose()
$sheetOutput.Save((Join-Path $achievementDir 'achievements-sheet.png'), [System.Drawing.Imaging.ImageFormat]::Png)
$sheetOutput.Dispose()

$sheetKey = New-Object System.Drawing.Bitmap 1280, 1024, ([System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
$sheetKeyGraphics = [System.Drawing.Graphics]::FromImage($sheetKey)
$sheetKeyGraphics.Clear([System.Drawing.Color]::FromArgb(244, 247, 251))
$sheetKeyGraphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic

for ($i = 0; $i -lt $assetIds.Count; $i++) {
    $column = $i % 5
    $row = [int][Math]::Floor($i / 5)
    Draw-Image $sheetKeyGraphics (Join-Path $achievementDir "$($assetIds[$i]).png") ($column * 256) ($row * 256) 256
}

$sheetKeyGraphics.Dispose()
$sheetKey.Save((Join-Path $achievementDir 'achievements-sheet-key.png'), [System.Drawing.Imaging.ImageFormat]::Png)
$sheetKey.Dispose()
