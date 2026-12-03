$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot
if (-not $env:TUYA_CLIENT_ID -or -not $env:TUYA_SCHEMA) {
    throw "Configure authorized TUYA_CLIENT_ID and TUYA_SCHEMA before pairing."
}
if (-not (Test-Path ".venv\Scripts\python.exe")) {
    py -3 -m venv .venv
    if ($LASTEXITCODE -ne 0) { throw "Python virtual environment creation failed." }
}
& ".venv\Scripts\python.exe" -m pip install -r requirements.txt
if ($LASTEXITCODE -ne 0) { throw "Dependency installation failed." }
& ".venv\Scripts\python.exe" pair_test.py
exit $LASTEXITCODE
