#Requires -RunAsAdministrator
<#
.SYNOPSIS
  Install or upgrade CampusDesk as a Windows startup service.

.DESCRIPTION
  Uses only free, built-in Windows components:
    - Node.js 22 (downloaded from nodejs.org when needed)
    - A scheduled task that starts at boot and restarts on failure
    - A Windows Firewall rule for the helpdesk port
    - A local SQLite database under C:\ProgramData\CampusDesk

  Run from an elevated PowerShell prompt in a copy of the project:
    .\deploy\windows\install.ps1

  Uninstall the service and firewall rule (data is preserved):
    .\deploy\windows\install.ps1 -Uninstall
#>
[CmdletBinding()]
param(
  [string]$InstallDir = (Join-Path $env:ProgramFiles "CampusDesk"),
  [string]$DataDir = (Join-Path $env:ProgramData "CampusDesk\data"),
  [int]$Port = 3000,
  [string]$AdminEmail,
  [string]$AdminPassword,
  [string]$DistrictName,
  [string]$BuildingName,
  [string]$EmailDomain,
  [ValidateSet("true", "false")]
  [string]$CookieSecure = "false",
  [switch]$SkipFirewall,
  [switch]$Uninstall
)

$ErrorActionPreference = "Stop"
$TaskName = "CampusDesk"
$FirewallRuleName = "CampusDesk"
$LogDir = Join-Path $env:ProgramData "CampusDesk\logs"
$EnvFile = Join-Path $InstallDir ".env.production"

function Write-Step([string]$Message) {
  Write-Host "==> $Message" -ForegroundColor Green
}

function Write-Warn([string]$Message) {
  Write-Host "WARN: $Message" -ForegroundColor Yellow
}

function Fail([string]$Message) {
  Write-Host "ERROR: $Message" -ForegroundColor Red
  exit 1
}

function Get-EnvValue([string]$Path, [string]$Key) {
  if (-not (Test-Path $Path)) { return $null }
  $match = Select-String -Path $Path -Pattern "^$([regex]::Escape($Key))=" | Select-Object -First 1
  if (-not $match) { return $null }
  $value = $match.Line.Substring($Key.Length + 1).Trim()
  if ($value.StartsWith('"') -and $value.EndsWith('"') -and $value.Length -ge 2) {
    $value = $value.Substring(1, $value.Length - 2)
  }
  return $value
}

function Escape-EnvValue([string]$Value) {
  if ($null -eq $Value) { return "" }
  return $Value.Replace('\', '\\').Replace('"', '\"')
}

function Write-Utf8NoBom([string]$Path, [string[]]$Lines) {
  $utf8 = New-Object System.Text.UTF8Encoding($false)
  [System.IO.File]::WriteAllLines($Path, $Lines, $utf8)
}

function Read-PlainPassword([string]$Prompt) {
  $secure = Read-Host -Prompt $Prompt -AsSecureString
  $bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
  try {
    return [Runtime.InteropServices.Marshal]::PtrToStringBSTR($bstr)
  } finally {
    [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr)
  }
}

if ($Uninstall) {
  Write-Step "Stopping and removing the CampusDesk scheduled task"
  Stop-ScheduledTask -TaskName $TaskName -ErrorAction SilentlyContinue
  Unregister-ScheduledTask -TaskName $TaskName -Confirm:$false -ErrorAction SilentlyContinue
  Remove-NetFirewallRule -DisplayName $FirewallRuleName -ErrorAction SilentlyContinue
  Write-Host ""
  Write-Host "The CampusDesk task and firewall rule were removed."
  Write-Host "Application files were left in: $InstallDir"
  Write-Host "Database and logs were left in:  $DataDir"
  exit 0
}

$SourceDir = (Resolve-Path (Join-Path $PSScriptRoot "..\..")).Path
if (-not (Test-Path (Join-Path $SourceDir "package.json"))) {
  Fail "Could not find package.json in $SourceDir"
}
if (-not (Test-Path (Join-Path $SourceDir "package-lock.json"))) {
  Fail "Could not find package-lock.json in $SourceDir"
}

[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

$NodeDir = Join-Path $env:ProgramFiles "nodejs"
$NodeExe = Join-Path $NodeDir "node.exe"
$NpmCmd = Join-Path $NodeDir "npm.cmd"

function Test-Node22([string]$Path) {
  if (-not (Test-Path $Path)) { return $false }
  try {
    $version = (& $Path --version).Trim()
    return ($version -match '^v(\d+)\.' -and [int]$Matches[1] -eq 22)
  } catch {
    return $false
  }
}

if (-not (Test-Node22 $NodeExe)) {
  Write-Step "Downloading and installing Node.js 22"
  try {
    $releases = Invoke-RestMethod -Uri "https://nodejs.org/dist/index.json" -UseBasicParsing
    $release = $releases | Where-Object { $_.version -match '^v22\.' } | Select-Object -First 1
    if (-not $release) { Fail "Could not find a Node.js 22 release on nodejs.org." }
    $version = $release.version
    $msi = Join-Path $env:TEMP "node-$version-x64.msi"
    Invoke-WebRequest -Uri "https://nodejs.org/dist/$version/node-$version-x64.msi" -OutFile $msi -UseBasicParsing
    $process = Start-Process -FilePath "msiexec.exe" -ArgumentList @("/i", "`"$msi`"", "/qn", "/norestart") -Wait -PassThru
    Remove-Item $msi -Force -ErrorAction SilentlyContinue
    if ($process.ExitCode -ne 0) {
      Fail "Node.js installer exited with code $($process.ExitCode)."
    }
  } catch {
    Fail "Could not install Node.js 22: $($_.Exception.Message)"
  }
  $env:Path = "$NodeDir;$env:Path"
}

if (-not (Test-Node22 $NodeExe)) {
  Fail "Node.js 22 is required at $NodeExe."
}
$NodeVersion = (& $NodeExe --version).Trim()
Write-Step "Using Node.js $NodeVersion"

Write-Step "Copying application files to $InstallDir"
New-Item -ItemType Directory -Force -Path $InstallDir | Out-Null
New-Item -ItemType Directory -Force -Path $DataDir | Out-Null
New-Item -ItemType Directory -Force -Path $LogDir | Out-Null

if (Get-ScheduledTask -TaskName $TaskName -ErrorAction SilentlyContinue) {
  Write-Step "Stopping the existing CampusDesk task for the upgrade"
  Stop-ScheduledTask -TaskName $TaskName -ErrorAction SilentlyContinue
  Start-Sleep -Seconds 1
}

$excludeDirs = @("node_modules", ".next", "data", ".git", ".tools")
$excludeFiles = @(".env", ".env.local", ".env.production", "server.log", "server.pid")
& robocopy $SourceDir $InstallDir /E /XD $excludeDirs /XF $excludeFiles /NFL /NDL /NJH /NJS /NP | Out-Null
if ($LASTEXITCODE -ge 8) {
  Fail "robocopy failed with exit code $LASTEXITCODE."
}

if (Test-Path $EnvFile) {
  Write-Step "Keeping existing configuration at $EnvFile"
  $configuredDataDir = Get-EnvValue $EnvFile "CAMPUSDESK_DATA_DIR"
  if ($configuredDataDir) { $DataDir = $configuredDataDir.Replace('/', '\') }
  $configuredCookieSecure = Get-EnvValue $EnvFile "COOKIE_SECURE"
  if ($configuredCookieSecure -eq "true" -or $configuredCookieSecure -eq "false") {
    $CookieSecure = $configuredCookieSecure
  }
  if (-not $DistrictName) { $DistrictName = Get-EnvValue $EnvFile "DISTRICT_NAME" }
  if (-not $BuildingName) { $BuildingName = Get-EnvValue $EnvFile "BUILDING_NAME" }
  if (-not $EmailDomain) { $EmailDomain = Get-EnvValue $EnvFile "EMAIL_DOMAIN" }
} else {
  if (-not $DistrictName) {
    $answer = Read-Host "District name [My School District]"
    if ($answer) { $DistrictName = $answer } else { $DistrictName = "My School District" }
  }
  if (-not $BuildingName) {
    $answer = Read-Host "First building name [District Office]"
    if ($answer) { $BuildingName = $answer } else { $BuildingName = "District Office" }
  }
}
if (-not $DistrictName) { $DistrictName = "My School District" }
if (-not $BuildingName) { $BuildingName = "District Office" }

New-Item -ItemType Directory -Force -Path $DataDir | Out-Null
New-Item -ItemType Directory -Force -Path $LogDir | Out-Null

# The database, session secret, and logs should be readable only by the
# service account and local administrators.
& icacls.exe $DataDir /inheritance:r /grant:r "*S-1-5-18:(OI)(CI)F" "*S-1-5-32-544:(OI)(CI)F" | Out-Null
if ($LASTEXITCODE -ne 0) { Write-Warn "Could not restrict permissions on $DataDir." }
& icacls.exe $LogDir /inheritance:r /grant:r "*S-1-5-18:(OI)(CI)F" "*S-1-5-32-544:(OI)(CI)F" | Out-Null
if ($LASTEXITCODE -ne 0) { Write-Warn "Could not restrict permissions on $LogDir." }

Set-Location $InstallDir
$env:NEXT_TELEMETRY_DISABLED = "1"
$env:CAMPUSDESK_DATA_DIR = $DataDir
$env:Path = "$NodeDir;$env:Path"

Write-Step "Installing npm dependencies (this can take a few minutes)"
& $NpmCmd ci --no-audit --no-fund
if ($LASTEXITCODE -ne 0) { Fail "npm ci failed with exit code $LASTEXITCODE." }

$countText = (& $NodeExe (Join-Path $InstallDir "scripts\create-admin.mjs") --check 2>$null | Select-Object -Last 1)
$userCount = 0
if ($countText -and ($countText.ToString().Trim() -match '^\d+$')) {
  $userCount = [int]$countText.ToString().Trim()
}

if ($userCount -eq 0) {
  if (-not $AdminEmail) {
    $AdminEmail = Read-Host "Initial administrator email"
  }
  if (-not $AdminPassword) {
    $AdminPassword = Read-PlainPassword "Initial administrator password (minimum 8 characters)"
    $confirm = Read-PlainPassword "Confirm administrator password"
    if ($AdminPassword -ne $confirm) { Fail "Passwords do not match." }
  }
  if (-not $AdminEmail) { Fail "An administrator email is required." }
  if ($AdminPassword.Length -lt 8) { Fail "The administrator password must be at least 8 characters." }
  if (-not $EmailDomain) { $EmailDomain = $AdminEmail.Split("@")[-1] }
}

if (-not (Test-Path $EnvFile)) {
  Write-Step "Writing production configuration"
  $secretBytes = New-Object byte[] 32
  [System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($secretBytes)
  $sessionSecret = -join ($secretBytes | ForEach-Object { $_.ToString("x2") })

  $dataDirEnv = $DataDir.Replace('\', '/')
  $envLines = @(
    "DEMO_MODE=false",
    "SESSION_SECRET=$sessionSecret",
    "COOKIE_SECURE=$CookieSecure",
    "CAMPUSDESK_DATA_DIR=`"$(Escape-EnvValue $dataDirEnv)`"",
    "DISTRICT_NAME=`"$(Escape-EnvValue $DistrictName)`"",
    "BUILDING_NAME=`"$(Escape-EnvValue $BuildingName)`""
  )
  if ($EmailDomain) {
    $envLines += "EMAIL_DOMAIN=`"$(Escape-EnvValue $EmailDomain)`""
  }
  Write-Utf8NoBom -Path $EnvFile -Lines $envLines
  & icacls.exe $EnvFile /inheritance:r /grant:r "*S-1-5-18:(R)" "*S-1-5-32-544:(F)" | Out-Null
  if ($LASTEXITCODE -ne 0) {
    Write-Warn "Could not restrict permissions on $EnvFile; check its ACL manually."
  }
}

Write-Step "Building CampusDesk"
& $NpmCmd run build
if ($LASTEXITCODE -ne 0) { Fail "npm run build failed with exit code $LASTEXITCODE." }

$runScriptPath = Join-Path $InstallDir "run-campusdesk.ps1"
$runTemplate = @'
$ErrorActionPreference = "Stop"
Set-Location "__INSTALL_DIR__"
$env:NODE_ENV = "production"
$env:NEXT_TELEMETRY_DISABLED = "1"
$env:PORT = "__PORT__"
$env:HOSTNAME = "0.0.0.0"
$env:CAMPUSDESK_DATA_DIR = "__DATA_DIR__"
$logDir = "__LOG_DIR__"
$logFile = Join-Path $logDir "server.log"
New-Item -ItemType Directory -Force -Path $logDir | Out-Null
if ((Test-Path $logFile) -and ((Get-Item $logFile).Length -gt 10MB)) {
  Move-Item -Force $logFile "$logFile.1"
}
Add-Content -Path $logFile -Value "[$(Get-Date -Format o)] Starting CampusDesk on port __PORT__"
& "__NODE_EXE__" "__NEXT_BIN__" start -p __PORT__ -H 0.0.0.0 *>> $logFile
exit $LASTEXITCODE
'@

$runScript = $runTemplate
$runScript = $runScript.Replace("__INSTALL_DIR__", $InstallDir)
$runScript = $runScript.Replace("__DATA_DIR__", $DataDir.Replace('\', '/'))
$runScript = $runScript.Replace("__LOG_DIR__", $LogDir)
$runScript = $runScript.Replace("__NODE_EXE__", $NodeExe)
$runScript = $runScript.Replace("__NEXT_BIN__", (Join-Path $InstallDir "node_modules\next\dist\bin\next"))
$runScript = $runScript.Replace("__PORT__", $Port.ToString())
$utf8NoBom = New-Object System.Text.UTF8Encoding($false)
[System.IO.File]::WriteAllText($runScriptPath, $runScript, $utf8NoBom)

Write-Step "Registering the CampusDesk startup task"
$action = New-ScheduledTaskAction -Execute "powershell.exe" `
  -Argument "-NoProfile -ExecutionPolicy Bypass -File `"$runScriptPath`"" `
  -WorkingDirectory $InstallDir
$trigger = New-ScheduledTaskTrigger -AtStartup
$settings = New-ScheduledTaskSettingsSet `
  -AllowStartIfOnBatteries `
  -DontStopIfGoingOnBatteries `
  -StartWhenAvailable `
  -RestartCount 999 `
  -RestartInterval (New-TimeSpan -Minutes 1) `
  -ExecutionTimeLimit ([TimeSpan]::Zero)
$principal = New-ScheduledTaskPrincipal -UserId "SYSTEM" -LogonType ServiceAccount -RunLevel Highest
Register-ScheduledTask -TaskName $TaskName `
  -Action $action `
  -Trigger $trigger `
  -Settings $settings `
  -Principal $principal `
  -Description "CampusDesk education helpdesk" `
  -Force | Out-Null
Start-ScheduledTask -TaskName $TaskName

if (-not $SkipFirewall) {
  Write-Step "Adding Windows Firewall rule for TCP $Port"
  Remove-NetFirewallRule -DisplayName $FirewallRuleName -ErrorAction SilentlyContinue
  New-NetFirewallRule `
    -DisplayName $FirewallRuleName `
    -Direction Inbound `
    -Protocol TCP `
    -LocalPort $Port `
    -Action Allow `
    -Profile Domain,Private `
    -Description "Allow access to the CampusDesk helpdesk" | Out-Null
}

Write-Step "Waiting for CampusDesk to start"
$healthy = $false
for ($i = 0; $i -lt 60; $i++) {
  try {
    $response = Invoke-WebRequest -Uri "http://127.0.0.1:$Port/api/health" -UseBasicParsing -TimeoutSec 2
    if ($response.StatusCode -eq 200) {
      $healthy = $true
      break
    }
  } catch {
    # Keep waiting while the build output starts up.
  }
  Start-Sleep -Seconds 1
}

if (-not $healthy) {
  $logFile = Join-Path $LogDir "server.log"
  if (Test-Path $logFile) {
    Write-Host ""
    Get-Content $logFile -Tail 40
  }
  Fail "CampusDesk did not become healthy. Check the log at $logFile."
}

if ($userCount -eq 0) {
  Write-Step "Creating the initial administrator"
  $env:CAMPUSDESK_DATA_DIR = $DataDir
  $env:ADMIN_EMAIL = $AdminEmail
  $env:ADMIN_PASSWORD = $AdminPassword
  $env:ADMIN_NAME = "System Administrator"
  $env:DISTRICT_NAME = $DistrictName
  $env:BUILDING_NAME = $BuildingName
  $env:PORT = $Port.ToString()
  & $NodeExe (Join-Path $InstallDir "scripts\create-admin.mjs")
  $adminExit = $LASTEXITCODE
  Remove-Item Env:ADMIN_PASSWORD -ErrorAction SilentlyContinue
  if ($adminExit -ne 0) { Fail "Could not create the initial administrator." }
}

$computerName = $env:COMPUTERNAME
Write-Host ""
Write-Step "CampusDesk is running"
Write-Host "  URL:      http://${computerName}:$Port"
if ($AdminEmail) {
  Write-Host "  Login:    $AdminEmail"
} else {
  Write-Host "  Login:    use your existing CampusDesk account"
}
Write-Host "  App:      $InstallDir"
Write-Host "  Data:     $DataDir"
Write-Host "  Logs:     $(Join-Path $LogDir 'server.log')"
Write-Host "  Task:     Get-ScheduledTask -TaskName $TaskName"
Write-Host "  Backup:   `$env:CAMPUSDESK_DATA_DIR='$DataDir'; & `"$NodeExe`" `"$(Join-Path $InstallDir 'scripts\backup-db.mjs')`""
Write-Host ""
if ($CookieSecure -eq "false") {
  Write-Host "Plain HTTP was selected for LAN access. If an HTTPS proxy is placed in front,"
  Write-Host "set COOKIE_SECURE=true in $EnvFile and restart the CampusDesk task."
}
