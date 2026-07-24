Add-Type -AssemblyName System.Drawing
Add-Type -ReferencedAssemblies System.Drawing -TypeDefinition @'
using System;
using System.Drawing;
using System.Drawing.Imaging;

public static class RoleImageProcessor
{
    public static Bitmap RemoveChroma(Bitmap source, Color key)
    {
        Bitmap output = new Bitmap(source.Width, source.Height, PixelFormat.Format32bppArgb);
        const double transparentThreshold = 78.0;
        const double opaqueThreshold = 170.0;

        for (int y = 0; y < source.Height; y++)
        {
            for (int x = 0; x < source.Width; x++)
            {
                Color color = source.GetPixel(x, y);
                double distance = Distance(color, key);

                if (distance <= transparentThreshold)
                {
                    output.SetPixel(x, y, Color.FromArgb(0, 0, 0, 0));
                    continue;
                }

                int alpha = 255;
                if (distance < opaqueThreshold)
                {
                    alpha = Clamp((int)(255.0 * ((distance - transparentThreshold) / (opaqueThreshold - transparentThreshold))));
                }

                int red = color.R;
                int green = color.G;
                int blue = color.B;

                if (alpha < 255)
                {
                    double mix = 1.0 - (alpha / 255.0);
                    red = Clamp((int)(red - key.R * mix * 0.65));
                    green = Clamp((int)(green - key.G * mix * 0.65));
                    blue = Clamp((int)(blue - key.B * mix * 0.65));
                }

                output.SetPixel(x, y, Color.FromArgb(alpha, red, green, blue));
            }
        }

        return output;
    }

    public static Rectangle GetAlphaBounds(Bitmap bitmap, int alphaThreshold, int padding)
    {
        int minX = bitmap.Width;
        int minY = bitmap.Height;
        int maxX = -1;
        int maxY = -1;

        for (int y = 0; y < bitmap.Height; y++)
        {
            for (int x = 0; x < bitmap.Width; x++)
            {
                if (bitmap.GetPixel(x, y).A <= alphaThreshold)
                {
                    continue;
                }

                if (x < minX) minX = x;
                if (y < minY) minY = y;
                if (x > maxX) maxX = x;
                if (y > maxY) maxY = y;
            }
        }

        if (maxX < minX || maxY < minY)
        {
            return new Rectangle(0, 0, bitmap.Width, bitmap.Height);
        }

        minX = Math.Max(0, minX - padding);
        minY = Math.Max(0, minY - padding);
        maxX = Math.Min(bitmap.Width - 1, maxX + padding);
        maxY = Math.Min(bitmap.Height - 1, maxY + padding);

        return new Rectangle(minX, minY, maxX - minX + 1, maxY - minY + 1);
    }

    private static double Distance(Color color, Color key)
    {
        int dr = color.R - key.R;
        int dg = color.G - key.G;
        int db = color.B - key.B;
        return Math.Sqrt(dr * dr + dg * dg + db * db);
    }

    private static int Clamp(int value)
    {
        if (value < 0) return 0;
        if (value > 255) return 255;
        return value;
    }
}
'@

$roleDir = Join-Path $PSScriptRoot '..\images\roles'
$sourceDir = Join-Path $roleDir 'source'

$assets = @(
    @{ Id = 'role_office_newcomer'; Key = [System.Drawing.Color]::FromArgb(0, 255, 0) },
    @{ Id = 'role_college_student'; Key = [System.Drawing.Color]::FromArgb(0, 255, 0) },
    @{ Id = 'role_shop_owner'; Key = [System.Drawing.Color]::FromArgb(255, 0, 255) },
    @{ Id = 'role_new_streamer'; Key = [System.Drawing.Color]::FromArgb(0, 255, 0) }
)

function Save-Role {
    param(
        [string]$SourcePath,
        [string]$OutputPath,
        [System.Drawing.Color]$Key
    )

    $source = [System.Drawing.Bitmap]::FromFile($SourcePath)
    $cutout = [RoleImageProcessor]::RemoveChroma($source, $Key)
    $bounds = [RoleImageProcessor]::GetAlphaBounds($cutout, 24, 24)
    $role = New-Object System.Drawing.Bitmap 768, 1024, ([System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
    $graphics = [System.Drawing.Graphics]::FromImage($role)
    $graphics.Clear([System.Drawing.Color]::FromArgb(0, 0, 0, 0))
    $graphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
    $graphics.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
    $graphics.CompositingQuality = [System.Drawing.Drawing2D.CompositingQuality]::HighQuality

    $targetMaxWidth = 660
    $targetMaxHeight = 930
    $scale = [Math]::Min($targetMaxWidth / $bounds.Width, $targetMaxHeight / $bounds.Height)
    $targetWidth = [int]($bounds.Width * $scale)
    $targetHeight = [int]($bounds.Height * $scale)
    $targetX = [int]((768 - $targetWidth) / 2)
    $targetY = [int](1024 - $targetHeight - 30)
    $target = [System.Drawing.Rectangle]::new($targetX, $targetY, $targetWidth, $targetHeight)

    $graphics.DrawImage($cutout, $target, $bounds, [System.Drawing.GraphicsUnit]::Pixel)
    $graphics.Dispose()
    $role.Save($OutputPath, [System.Drawing.Imaging.ImageFormat]::Png)

    $role.Dispose()
    $cutout.Dispose()
    $source.Dispose()

    [pscustomobject]@{
        File = Split-Path $OutputPath -Leaf
        SourceBounds = "$($bounds.X),$($bounds.Y),$($bounds.Width),$($bounds.Height)"
        Target = "$targetWidth x $targetHeight"
    }
}

function Draw-Image {
    param(
        [System.Drawing.Graphics]$Graphics,
        [string]$Path,
        [int]$X,
        [int]$Y,
        [int]$Width,
        [int]$Height
    )

    $image = [System.Drawing.Bitmap]::FromFile($Path)
    $Graphics.DrawImage($image, $X, $Y, $Width, $Height)
    $image.Dispose()
}

New-Item -ItemType Directory -Force $roleDir | Out-Null

foreach ($asset in $assets) {
    $sourcePath = Join-Path $sourceDir "$($asset.Id)_source.png"
    $outputPath = Join-Path $roleDir "$($asset.Id).png"
    Save-Role $sourcePath $outputPath $asset.Key
}

$preview = New-Object System.Drawing.Bitmap 1400, 760, ([System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
$previewGraphics = [System.Drawing.Graphics]::FromImage($preview)
$previewGraphics.Clear([System.Drawing.Color]::FromArgb(244, 247, 251))
$previewGraphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
$previewGraphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality

for ($i = 0; $i -lt $assets.Count; $i++) {
    Draw-Image $previewGraphics (Join-Path $roleDir "$($assets[$i].Id).png") (34 + $i * 340) 30 300 400
}

$previewGraphics.Dispose()
$preview.Save((Join-Path $roleDir 'roles-preview.png'), [System.Drawing.Imaging.ImageFormat]::Png)
$preview.Dispose()

$sheet = New-Object System.Drawing.Bitmap 2048, 1024, ([System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
$sheetGraphics = [System.Drawing.Graphics]::FromImage($sheet)
$sheetGraphics.Clear([System.Drawing.Color]::FromArgb(0, 0, 0, 0))
$sheetGraphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic

for ($i = 0; $i -lt $assets.Count; $i++) {
    Draw-Image $sheetGraphics (Join-Path $roleDir "$($assets[$i].Id).png") ($i * 512) 128 512 683
}

$sheetGraphics.Dispose()
$sheet.Save((Join-Path $roleDir 'roles-sheet.png'), [System.Drawing.Imaging.ImageFormat]::Png)
$sheet.Dispose()

$sheetKey = New-Object System.Drawing.Bitmap 2048, 1024, ([System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
$sheetKeyGraphics = [System.Drawing.Graphics]::FromImage($sheetKey)
$sheetKeyGraphics.Clear([System.Drawing.Color]::FromArgb(244, 247, 251))
$sheetKeyGraphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic

for ($i = 0; $i -lt $assets.Count; $i++) {
    Draw-Image $sheetKeyGraphics (Join-Path $roleDir "$($assets[$i].Id).png") ($i * 512) 128 512 683
}

$sheetKeyGraphics.Dispose()
$sheetKey.Save((Join-Path $roleDir 'roles-sheet-key.png'), [System.Drawing.Imaging.ImageFormat]::Png)
$sheetKey.Dispose()
