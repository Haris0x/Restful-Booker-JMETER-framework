<#
.SYNOPSIS
  Runs one test type without the JMeter window, builds the HTML report and checks the limits.
.EXAMPLE
  .\scripts\run.ps1 -Type smoke
.EXAMPLE
  .\scripts\run.ps1 -Type load -JMeterHome C:\tools\apache-jmeter-5.6.3
#>
param(
    [Parameter(Mandatory)][ValidateSet('smoke', 'load', 'spike')][string]$Type,
    [string]$JMeterHome = $env:JMETER_HOME
)

$ErrorActionPreference = 'Stop'
$maxUsers = 10
$root = Split-Path $PSScriptRoot -Parent

function Stop-Run([string]$Message) {
    Write-Host $Message -ForegroundColor Red
    exit 1
}

function Read-Properties([string]$Path) {
    $values = @{}
    foreach ($line in Get-Content $Path) {
        if ($line -match '^\s*([^#!=\s][^=]*?)\s*=\s*(.*?)\s*$') { $values[$Matches[1]] = $Matches[2] }
    }
    $values
}

# Find JMeter
$onWindows = $env:OS -eq 'Windows_NT'
if ($JMeterHome) {
    $jmeter = Join-Path (Join-Path $JMeterHome 'bin') $(if ($onWindows) { 'jmeter.bat' } else { 'jmeter' })
    if (-not (Test-Path $jmeter)) { Stop-Run "JMeter was not found at $jmeter" }
}
else {
    $command = Get-Command jmeter -ErrorAction SilentlyContinue
    if (-not $command) { Stop-Run 'JMeter was not found. Set JMETER_HOME, or pass -JMeterHome <folder that contains bin>.' }
    $jmeter = $command.Source
}

# Check the settings before sending anything
$config = Join-Path $root 'config'
$local = Join-Path $config 'local.properties'
if (-not (Test-Path $local)) { Stop-Run 'config/local.properties is missing. Copy config/local.properties.example and fill it in.' }
$signIn = Read-Properties $local
if (-not $signIn['booker.username'] -or -not $signIn['booker.password']) {
    Stop-Run 'Fill in booker.username and booker.password in config/local.properties.'
}
$settings = Read-Properties (Join-Path $config "$Type.properties")
if ([int]$settings['users'] -gt $maxUsers) {
    Stop-Run "$($settings['users']) users requested. The limit is $maxUsers, because this is a shared practice site."
}

# Run
$results = Join-Path (Join-Path $root 'results') ('{0}-{1:yyyy-MM-dd_HH-mm-ss}' -f $Type, (Get-Date))
$null = New-Item -ItemType Directory -Path $results
$raw = Join-Path $results 'results.jtl'
$report = Join-Path $results 'report'
$temp = Join-Path $results 'temp'
$arguments = @(
    '-n'
    '-t', (Join-Path (Join-Path $root 'test-plans') 'booking-journey.jmx')
    '-q', (Join-Path $config 'common.properties')
    '-q', (Join-Path $config "$Type.properties")
    '-q', $local
    '-l', $raw
    '-j', (Join-Path $results 'jmeter.log')
    # Each run gets its own working folder, so two runs never clash
    "-Jjmeter.reportgenerator.temp_dir=$temp"
    '-e', '-o', $report
)
Write-Host "Running $Type with $($settings['users']) user(s)..."
$null | & $jmeter @arguments
$jmeterExit = $LASTEXITCODE
if (Test-Path $temp) { Remove-Item $temp -Recurse -Force }

# Failed requests, without the transaction totals
$failures = @()
if (Test-Path $raw) {
    $failures = @(Import-Csv $raw -Encoding UTF8 | Where-Object { $_.success -eq 'false' -and $_.responseMessage -notlike 'Number of samples in transaction*' })
}
if ($failures) {
    Write-Host "`nFailed requests:" -ForegroundColor Yellow
    $failures | Group-Object label, responseCode | ForEach-Object {
        $reason = (($_.Group[0].failureMessage, $_.Group[0].responseMessage | Where-Object { $_ } | Select-Object -First 1) -replace '\s+', ' ')
        Write-Host ('  {0} x {1}: {2}' -f $_.Count, $_.Name, $reason.Substring(0, [Math]::Min(300, $reason.Length)))
    }
}
if ($failures | Where-Object { $_.label -like 'setUp*' }) {
    Stop-Run "`nFAILED: the test stopped before the users started. Check the API and config/local.properties."
}

# The same figures as the HTML report
$statisticsFile = Join-Path $report 'statistics.json'
if ($jmeterExit -ne 0 -or -not (Test-Path $statisticsFile)) { Stop-Run "`nFAILED: JMeter did not finish. See $results" }
$statistics = Get-Content $statisticsFile -Raw -Encoding UTF8 | ConvertFrom-Json
$rows = $statistics.PSObject.Properties.Value
$rows | Sort-Object { $_.transaction -eq 'Total' }, transaction | Format-Table -AutoSize @(
    @{ Label = 'Request'; Expression = { $_.transaction } }
    @{ Label = 'Count'; Expression = { $_.sampleCount } }
    @{ Label = 'Failed'; Expression = { $_.errorCount } }
    @{ Label = 'Failed %'; Expression = { '{0:N2}' -f $_.errorPct }; Align = 'Right' }
    @{ Label = 'Average ms'; Expression = { '{0:N0}' -f $_.meanResTime }; Align = 'Right' }
    @{ Label = '95% ms'; Expression = { '{0:N0}' -f $_.pct2ResTime }; Align = 'Right' }
    @{ Label = 'Per second'; Expression = { '{0:N2}' -f $_.throughput }; Align = 'Right' }
) | Out-Host
Write-Host "Report: $(Join-Path $report 'index.html')"

# Limits
$total = $statistics.Total
$errorLimit = [double]$settings['limit.error.percent']
$timeLimit = [double]$settings['limit.p95.ms']
$broken = @()
if ($total.errorCount -gt 0 -and $total.errorPct -ge $errorLimit) {
    $broken += '{0:N2}% of requests failed (limit {1}%)' -f $total.errorPct, $errorLimit
}
if ($timeLimit -gt 0 -and $total.pct2ResTime -gt $timeLimit) {
    $broken += '95% of requests took up to {0:N0} ms (limit {1:N0} ms)' -f $total.pct2ResTime, $timeLimit
}
if ($broken) { Stop-Run ("`nFAILED: " + ($broken -join '; ')) }
Write-Host "`nPASSED: all limits met" -ForegroundColor Green
