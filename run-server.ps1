Param(
  [int]$Port = 8000,
  [string]$Directory = ".",
  [int]$RestartDelay = 2
)

# Use script directory as base
if ($PSScriptRoot) { Set-Location $PSScriptRoot }

if (Test-Path $Directory) { Set-Location $Directory } else { Write-Warning "Directory '$Directory' not found; using current directory." }

# pick python executable
$py = (Get-Command python -ErrorAction SilentlyContinue)?.Source
if (-not $py) { $py = (Get-Command python3 -ErrorAction SilentlyContinue)?.Source }
if (-not $py) { Write-Error "No python or python3 found on PATH. Install Python or adjust PATH."; exit 1 }

while ($true) {
  Write-Host "Starting python HTTP server on port $Port (serving $(Get-Location))..."
  & $py -m http.server $Port --bind 127.0.0.1
  $code = $LASTEXITCODE
  Write-Host "Server exited with code $code. Restarting in $RestartDelay seconds..."
  Start-Sleep -Seconds $RestartDelay
}
