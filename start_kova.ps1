param(
  [switch]$Desktop,
  [int]$Port = 8742
)

$Root = Split-Path -Parent $MyInvocation.MyCommand.Path
if ($Desktop) {
  Push-Location (Join-Path $Root "desktop")
  npm start
  Pop-Location
} else {
  Write-Host "Starting KOVA Engine on http://127.0.0.1:$Port ..."
  Push-Location (Join-Path $Root "backend")
  uv run uvicorn kova_core.main:app --host 127.0.0.1 --port $Port
  Pop-Location
}
