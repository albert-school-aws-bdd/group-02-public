# Windows version of scripts/run_slice.sh (PowerShell).
# Run one computer's share of the full-text download, then share ONLY the short evidence
# passages and the provenance log (never full texts or PDFs: challenge rules).
#
# Usage (from the repository root, in PowerShell):
#   powershell -ExecutionPolicy Bypass -File scripts\run_slice.ps1 5 6 you@albertschool.com
#   powershell -ExecutionPolicy Bypass -File scripts\run_slice.ps1 5 6 you@albertschool.com -InputFile data/candidates/candidates_mturk.parquet   # Mechanical Turk pass
#
# Safe to stop (Ctrl+C) and restart at any time: finished works are never fetched twice.
param(
    [Parameter(Mandatory = $true)][string]$Slice,
    [int]$N = 6,
    [Parameter(Mandatory = $true)][string]$Email,
    [string]$InputFile = "data/candidates/candidates_2016_2026.parquet"   # data/candidates/candidates_mturk.parquet for the Mechanical Turk pass
)
$ErrorActionPreference = "Stop"
$Input_ = $InputFile
$Prefix = if ($Input_ -like "*mturk*") { "mturk_" } else { "" }
$Tag = $Prefix + $(if ($Slice -eq "arxiv") { "arxiv" } else { "slice$($Slice)of$N" })

Set-Location (Join-Path $PSScriptRoot "..")
$env:PYTHONUTF8 = "1"   # UTF-8 everywhere, whatever the Windows code page

function Check($what) { if ($LASTEXITCODE -ne 0) { throw "$what failed (exit code $LASTEXITCODE)" } }

# Python: the "py" launcher from python.org, else "python" (not the Microsoft Store stub).
$Py = $null
if (Get-Command py -ErrorAction SilentlyContinue) { $Py = "py"; $PyArgs = @("-3") }
elseif (Get-Command python -ErrorAction SilentlyContinue) { $Py = "python"; $PyArgs = @() }
if (-not $Py) { throw "Install Python 3 from python.org (tick 'Add python.exe to PATH'), then run this again." }

if (-not (Test-Path ".venv\Scripts\python.exe")) { & $Py @PyArgs -m venv .venv; Check "Creating the Python environment" }
$VPy = ".venv\Scripts\python.exe"
& $VPy -m pip install -q -r requirements.txt; Check "Installing the Python packages"

New-Item -ItemType Directory -Force -Path "data\interim", "data\raw\text" | Out-Null   # not versioned
if (-not (Test-Path ".env")) { New-Item -ItemType File -Path ".env" | Out-Null }
if (-not (Select-String -Path ".env" -Pattern "^OPENALEX_MAILTO=" -Quiet)) {
    # UTF-8 without BOM, so the first key stays readable by config.py
    [IO.File]::AppendAllText((Resolve-Path ".env"), "OPENALEX_MAILTO=$Email`n", (New-Object Text.UTF8Encoding $false))
}

# Keep Windows awake while it works (the screen may still turn off).
Add-Type -Namespace Win32 -Name Power -MemberDefinition '[DllImport("kernel32.dll")] public static extern uint SetThreadExecutionState(uint esFlags);'
[Win32.Power]::SetThreadExecutionState([uint32]2147483649) | Out-Null   # ES_CONTINUOUS | ES_SYSTEM_REQUIRED

# Each computer writes its own log, so logs never collide when shared.
$env:FETCH_LOG_TAG = $Tag
try {
    if ($Slice -eq "arxiv") {
        & $VPy code/fetch_text.py --input $Input_ --arxiv only; Check "Download"
    } else {
        # Mechanical Turk pass: no separate arXiv computer, each computer falls back on arXiv itself
        $Arx = if ($Prefix) { "include" } else { "skip" }
        & $VPy code/fetch_text.py --input $Input_ --slice "$Slice/$N" --arxiv $Arx; Check "Download"
    }
    & $VPy code/extract_mentions.py --input $Input_ --tag $Tag --logs "fetch_log_$Tag.jsonl"; Check "Passage extraction"
} finally {
    [Win32.Power]::SetThreadExecutionState([uint32]2147483648) | Out-Null   # back to normal sleep settings
}

# Share the short passages + provenance log only.
# A computer where git was never used has no author name: set one for this repository only.
git config user.email | Out-Null; if ($LASTEXITCODE -ne 0) { git config user.email $Email }
git config user.name | Out-Null;  if ($LASTEXITCODE -ne 0) { git config user.name ($Email -split "@")[0] }
$Out = "data/shared/$Tag"
New-Item -ItemType Directory -Force -Path $Out | Out-Null
Copy-Item "data/interim/fetch_log_$Tag.jsonl" "$Out/fetch_log.jsonl" -Force
Copy-Item "data/interim/mentions_$Tag.parquet" "$Out/mentions.parquet" -Force
Copy-Item "data/interim/rules_$Tag.parquet" "$Out/rules.parquet" -Force
git add $Out; Check "git add"
git commit -m "Full-text pass ${Tag}: passages and provenance log" | Out-Null   # nothing new to commit is fine
git pull --rebase --autostash -q; Check "git pull"
git push -q; Check "git push"
Write-Host "Done: $Tag shared on GitHub. You can run this again later to resume or retry."
