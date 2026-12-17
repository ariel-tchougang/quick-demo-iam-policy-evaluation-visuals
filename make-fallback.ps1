# Regenerates the fallback screenshots (fallback/<lang>/NN-<name>.png): the menu, the 10 scenes and
# 3 variants, requests already sent (?run=1). Uses headless Edge, or Chrome if Edge is missing.
#   powershell -ExecutionPolicy Bypass -File .\make-fallback.ps1
#   powershell -ExecutionPolicy Bypass -File .\make-fallback.ps1 -Theme dark -Width 1920
#   powershell -ExecutionPolicy Bypass -File .\make-fallback.ps1 -Only slide,mfa-ifexists

param(
  [ValidateSet('light', 'dark')] [string] $Theme = 'light',
  [int] $Width = 1366,
  [int] $Height = 1900,
  [string[]] $Only = @()
)

$ErrorActionPreference = 'Stop'
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$browser = @(
  "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe",
  "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe",
  "$env:ProgramFiles\Google\Chrome\Application\chrome.exe"
) | Where-Object { Test-Path $_ } | Select-Object -First 1
if (-not $browser) { throw 'Neither Edge nor Chrome found.' }

# Each shot: page, extra query, file name
$shots = @(
  @('menu', '&expert=1', 'menu'),
  @('slide', '', 'slide'),
  @('nobody', '', 'nobody'),
  @('denyWins', '', 'denyWins'),
  @('wildcards', '', 'wildcards'),
  @('compose', '', 'compose'),
  @('mfa', '', 'mfa'),
  @('mfa', '&set=op:BoolIfExists', 'mfa-ifexists'),
  @('sourceIp', '', 'sourceIp'),
  @('boundary', '', 'boundary'),
  @('boundary', '&set=grantTo:session', 'boundary-session'),
  @('crossAccount', '', 'crossAccount'),
  @('org', '', 'org'),
  @('org', '&set=guard:rcp', 'org-rcp')
)
$page = 'file:///' + ((Join-Path $here 'index.html') -replace '\\', '/')
$profiles = Join-Path $env:TEMP 'iam-eval-headless'
$failed = 0

foreach ($lang in 'en', 'fr') {
  $out = Join-Path $here "fallback\$lang"
  New-Item -ItemType Directory -Force $out | Out-Null
  for ($i = 0; $i -lt $shots.Count; $i++) {
    $p, $extra, $label = $shots[$i]
    if ($Only.Count -and $Only -notcontains $label) { continue }
    $name = '{0:D2}-{1}.png' -f ($i + 1), $label
    $file = Join-Path $out $name
    if (Test-Path $file) { Remove-Item $file }
    $url = "$page`?run=1&theme=$Theme&lang=$lang$extra#$p"
    # One profile per shot, so a browser still closing never swallows the next command line.
    $arguments = @('--headless=new', '--disable-gpu', '--hide-scrollbars', "--user-data-dir=$(Join-Path $profiles "$lang-$label")",
      "--window-size=$Width,$Height", '--virtual-time-budget=3000', "--screenshot=$file", "`"$url`"")
    # The browser sometimes stays open after writing the file: wait 60 s at most, then close it.
    $proc = Start-Process -FilePath $browser -ArgumentList $arguments -NoNewWindow -PassThru
    if (-not $proc.WaitForExit(60000)) { Stop-Process -Id $proc.Id -Force -ErrorAction SilentlyContinue }
    if (Test-Path $file) { Write-Host "fallback\$lang\$name" }
    else { Write-Warning "fallback\$lang\$name - FAILED (no screenshot)"; $failed++ }
  }
}

# Browsers may still be closing their profiles: retry, then give up quietly.
for ($n = 0; $n -lt 5 -and (Test-Path $profiles); $n++) {
  Remove-Item -Recurse -Force $profiles -ErrorAction SilentlyContinue
  if (Test-Path $profiles) { Start-Sleep -Seconds 1 }
}
if ($failed) { throw "$failed screenshot(s) failed." }
