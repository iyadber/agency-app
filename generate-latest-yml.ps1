# PowerShell script to generate latest.yml for electron-updater
param(
    [string]$Version = "1.1.0",
    [string]$SetupFile = "out\make\squirrel.windows\x64\Algerian Travel Agency-1.1.0 Setup.exe",
    [string]$NupkgFile = ""
)

Write-Host "Generating latest.yml for version $Version..." -ForegroundColor Green

# Function to calculate SHA512
function Get-SHA512 {
    param([string]$FilePath)
    if (Test-Path $FilePath) {
        $hash = Get-FileHash -Path $FilePath -Algorithm SHA512
        return $hash.Hash.ToLower()
    }
    return $null
}

# Function to get file size
function Get-FileSize {
    param([string]$FilePath)
    if (Test-Path $FilePath) {
        $file = Get-Item $FilePath
        return $file.Length
    }
    return 0
}

# Check if setup file exists
if (-not (Test-Path $SetupFile)) {
    Write-Host "Setup file not found: $SetupFile" -ForegroundColor Red
    Write-Host "Please ensure you have built the application first." -ForegroundColor Yellow
    exit 1
}

# Get setup file info
$setupFileName = Split-Path $SetupFile -Leaf
$setupSha512 = Get-SHA512 $SetupFile
$setupSize = Get-FileSize $SetupFile

Write-Host "Setup file: $setupFileName" -ForegroundColor Cyan
Write-Host "SHA512: $setupSha512" -ForegroundColor Cyan
Write-Host "Size: $setupSize bytes" -ForegroundColor Cyan

# Look for nupkg file in the same directory
$setupDir = Split-Path $SetupFile -Parent
$nupkgPattern = Join-Path $setupDir "*-full.nupkg"
$nupkgFiles = Get-ChildItem $nupkgPattern -ErrorAction SilentlyContinue

$ymlContent = @"
version: $Version
files:
  - url: $setupFileName
    sha512: $setupSha512
    size: $setupSize
"@

if ($nupkgFiles) {
    $nupkgFile = $nupkgFiles[0].FullName
    $nupkgFileName = $nupkgFiles[0].Name
    $nupkgSha512 = Get-SHA512 $nupkgFile
    $nupkgSize = Get-FileSize $nupkgFile
    
    Write-Host "NUPKG file: $nupkgFileName" -ForegroundColor Cyan
    Write-Host "SHA512: $nupkgSha512" -ForegroundColor Cyan
    Write-Host "Size: $nupkgSize bytes" -ForegroundColor Cyan
    
    $ymlContent += @"

  - url: $nupkgFileName
    sha512: $nupkgSha512
    size: $nupkgSize
"@
}

$ymlContent += @"

path: $setupFileName
sha512: $setupSha512
releaseDate: '$((Get-Date).ToUniversalTime().ToString("yyyy-MM-ddTHH:mm:ss.fffZ"))'
"@

# Write the yml file
$outputFile = "latest.yml"
$ymlContent | Out-File -FilePath $outputFile -Encoding UTF8 -NoNewline

Write-Host "`nGenerated $outputFile successfully!" -ForegroundColor Green
Write-Host "`nContent of $outputFile`:" -ForegroundColor Yellow
Get-Content $outputFile

Write-Host "`n=== Next Steps ===" -ForegroundColor Magenta
Write-Host "1. Upload the following files to your GitHub release v$Version" -ForegroundColor White
Write-Host "   - $setupFileName" -ForegroundColor Gray
if ($nupkgFiles) {
    Write-Host "   - $nupkgFileName" -ForegroundColor Gray
}
Write-Host "   - latest.yml (the file we just generated)" -ForegroundColor Yellow
Write-Host "`n2. Make sure the release is published (not draft)" -ForegroundColor White
Write-Host "3. Test the update system in your app" -ForegroundColor White
