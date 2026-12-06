// Read-only hardware inventory. Uses built-in Windows PowerShell + WMI/CIM.
// Nothing is written, changed, or sent anywhere.
const { execFile } = require('child_process');
const fs = require('fs');
const { demoData } = require('./demo');

const PS = String.raw`
$ErrorActionPreference = 'SilentlyContinue'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

function D($a) { if ($a) { (-join ($a | Where-Object { $_ -ne 0 } | ForEach-Object { [char]$_ })).Trim() } }
function Q($cls, $ns = 'root\cimv2') { Get-CimInstance -Namespace $ns -ClassName $cls }
function RegVal($path, $name) { (Get-ItemProperty -Path $path -Name $name -ErrorAction SilentlyContinue).$name }

$r = [ordered]@{}
$r.isAdmin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)

$cs   = Q Win32_ComputerSystem | Select-Object -First 1
$csp  = Q Win32_ComputerSystemProduct | Select-Object -First 1
$bios = Q Win32_BIOS | Select-Object -First 1
$cpus = @(Q Win32_Processor)

$r.system = @{
  manufacturer = $cs.Manufacturer; model = $cs.Model; product = $csp.Name
  vendor = $csp.Vendor; version = $csp.Version
  serial = $csp.IdentifyingNumber; uuid = $csp.UUID; hostname = $env:COMPUTERNAME
}

$sb   = RegVal 'HKLM:\SYSTEM\CurrentControlSet\Control\SecureBoot\State' 'UEFISecureBootEnabled'
$hvci = RegVal 'HKLM:\SYSTEM\CurrentControlSet\Control\DeviceGuard\Scenarios\HypervisorEnforcedCodeIntegrity' 'Enabled'
$r.bios = @{
  vendor = $bios.Manufacturer; version = $bios.SMBIOSBIOSVersion; serial = $bios.SerialNumber
  releaseDate = if ($bios.ReleaseDate) { $bios.ReleaseDate.ToString('yyyy-MM-dd') } else { $null }
  secureBoot = if ($sb -ne $null) { [bool]$sb } else { $null }
  coreIsolation = if ($hvci -ne $null) { [bool]$hvci } else { $false }
  virtualization = if ($cpus.Count) { [bool]$cpus[0].VirtualizationFirmwareEnabled } else { $null }
  hypervisorRunning = [bool]$cs.HypervisorPresent
}

$bb = Q Win32_BaseBoard | Select-Object -First 1
$ch = Q Win32_SystemEnclosure | Select-Object -First 1
$r.baseboard = @{ manufacturer = $bb.Manufacturer; product = $bb.Product; version = $bb.Version; serial = $bb.SerialNumber; assetTag = $bb.Tag }
$r.chassis   = @{ manufacturer = $ch.Manufacturer; serial = $ch.SerialNumber; assetTag = $ch.SMBIOSAssetTag; type = (@($ch.ChassisTypes) -join ', ') }

$r.cpus = @($cpus | ForEach-Object { @{
  name = $_.Name.Trim(); manufacturer = $_.Manufacturer; socket = $_.SocketDesignation
  cores = $_.NumberOfCores; threads = $_.NumberOfLogicalProcessors
  processorId = $_.ProcessorId; maxClockMHz = $_.MaxClockSpeed
} })

$r.ram = @(Q Win32_PhysicalMemory | ForEach-Object { @{
  slot = $_.DeviceLocator; bank = $_.BankLabel; manufacturer = $_.Manufacturer
  partNumber = ($_.PartNumber + '').Trim(); serial = $_.SerialNumber
  speed = $_.Speed; configuredSpeed = $_.ConfiguredClockSpeed; capacity = $_.Capacity
} })

$r.disks = @(Q Win32_DiskDrive | ForEach-Object { @{
  model = $_.Model; serial = ($_.SerialNumber + '').Trim(); interface = $_.InterfaceType
  firmware = $_.FirmwareRevision; size = $_.Size; pnp = $_.PNPDeviceID
} })

$r.volumes = @(Q Win32_LogicalDisk | Where-Object { $_.DriveType -eq 3 } | ForEach-Object { @{
  drive = $_.DeviceID; label = $_.VolumeName; fs = $_.FileSystem
  volumeSerial = $_.VolumeSerialNumber; size = $_.Size
} })

$r.network = @(Q Win32_NetworkAdapter | Where-Object { $_.MACAddress } | ForEach-Object { @{
  name = $_.Name; mac = $_.MACAddress; physical = [bool]$_.PhysicalAdapter
  connection = $_.NetConnectionID; pnp = $_.PNPDeviceID
} })

$r.gpus = @(Q Win32_VideoController | ForEach-Object { @{
  name = $_.Name; driver = $_.DriverVersion; driverDate = if ($_.DriverDate) { $_.DriverDate.ToString('yyyy-MM-dd') } else { $null }
  pci = $_.PNPDeviceID; vram = $_.AdapterRAM
} })

$r.monitors = @(Q WmiMonitorID 'root\wmi' | ForEach-Object { @{
  manufacturer = (D $_.ManufacturerName); model = (D $_.UserFriendlyName)
  productCode = (D $_.ProductCodeID); serial = (D $_.SerialNumberID)
  week = $_.WeekOfManufacture; year = $_.YearOfManufacture; instance = $_.InstanceName
} })

$t  = Q Win32_Tpm 'root\cimv2\Security\MicrosoftTpm' | Select-Object -First 1
$gt = Get-Tpm
$r.tpm = @{
  present = if ($gt) { [bool]$gt.TpmPresent } else { $null }
  ready = if ($gt) { [bool]$gt.TpmReady } else { $null }
  manufacturer = $t.ManufacturerIdTxt; manufacturerVersion = $t.ManufacturerVersion
  specVersion = $t.SpecVersion
  enabled = $t.IsEnabled_InitialValue; activated = $t.IsActivated_InitialValue
  readable = [bool]$t
}

$r | ConvertTo-Json -Depth 6 -Compress
`;

const COLLECTOR_VERSION = 'collector v3';

function sysRoot() {
  return process.env.SystemRoot || process.env.windir || 'C:\\Windows';
}

function powershellCandidates() {
  const root = sysRoot();
  return [
    `${root}\\System32\\WindowsPowerShell\\v1.0\\powershell.exe`,
    `${root}\\Sysnative\\WindowsPowerShell\\v1.0\\powershell.exe`,
    `C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe`,
    'powershell.exe',
    'pwsh.exe'
  ].filter((p, i, a) => a.indexOf(p) === i);
}

function safeEnv() {
  const root = sysRoot();
  const extra = [`${root}\\System32`, root, `${root}\\System32\\WindowsPowerShell\\v1.0`];
  const cur = process.env.PATH || process.env.Path || '';
  return { ...process.env, PATH: [cur, ...extra].filter(Boolean).join(';') };
}

function runWith(exe, script) {
  return new Promise((resolve, reject) => {
    const enc = Buffer.from(script, 'utf16le').toString('base64');
    execFile(
      exe,
      ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', enc],
      {
        maxBuffer: 16 * 1024 * 1024,
        windowsHide: true,
        timeout: 60000,
        cwd: fs.existsSync(sysRoot()) ? sysRoot() : undefined, // a missing cwd also causes ENOENT
        env: safeEnv()
      },
      (err, stdout, stderr) => (err ? reject(Object.assign(err, { stderr })) : resolve(stdout))
    );
  });
}

// Last resort: let cmd.exe find PowerShell itself.
function runViaCmd(script) {
  return new Promise((resolve, reject) => {
    const enc = Buffer.from(script, 'utf16le').toString('base64');
    const cmd = process.env.ComSpec || `${sysRoot()}\\System32\\cmd.exe`;
    execFile(
      cmd,
      ['/d', '/s', '/c', `powershell -NoProfile -NonInteractive -ExecutionPolicy Bypass -EncodedCommand ${enc}`],
      { maxBuffer: 16 * 1024 * 1024, windowsHide: true, timeout: 60000, cwd: fs.existsSync(sysRoot()) ? sysRoot() : undefined, env: safeEnv() },
      (err, stdout, stderr) => (err ? reject(Object.assign(err, { stderr })) : resolve(stdout))
    );
  });
}

async function runPowerShell(script) {
  const log = [];
  for (const exe of powershellCandidates()) {
    try {
      return await runWith(exe, script);
    } catch (e) {
      log.push(`${exe}: ${e.code || ''} ${(e.stderr || e.message || '').toString().trim().slice(0, 200)}`);
      if (e.code !== 'ENOENT') throw new Error(`${COLLECTOR_VERSION}\n${log.join('\n')}`);
    }
  }
  try {
    return await runViaCmd(script);
  } catch (e) {
    log.push(`cmd.exe: ${e.code || ''} ${(e.stderr || e.message || '').toString().trim().slice(0, 200)}`);
  }
  throw new Error(`${COLLECTOR_VERSION}. PowerShell could not be started. Tried:\n${log.join('\n')}`);
}

const arr = (x) => (x == null ? [] : Array.isArray(x) ? x : [x]);

async function collect() {
  if (process.platform !== 'win32') return { ...demoData(), demo: true };
  const out = await runPowerShell(PS);
  const start = out.indexOf('{');
  if (start < 0) throw new Error('PowerShell returned no data.');
  const d = JSON.parse(out.slice(start));
  for (const k of ['cpus', 'ram', 'disks', 'volumes', 'network', 'gpus', 'monitors']) d[k] = arr(d[k]);
  d.collectedAt = new Date().toISOString();
  d.demo = false;
  return d;
}

module.exports = { collect };
