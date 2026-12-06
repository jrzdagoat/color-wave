// Fake sample data so the UI can be developed on macOS/Linux. Not real hardware.
function demoData() {
  return {
    isAdmin: false,
    collectedAt: new Date().toISOString(),
    system: { manufacturer: 'Demo Corp', model: 'Wave 9000', product: 'Wave 9000', vendor: 'Demo Corp', version: '1.0', serial: 'DEMO-SERIAL-0001', uuid: '00000000-0000-0000-0000-DEMO00000001', hostname: 'DEMO-PC' },
    bios: { vendor: 'Demo BIOS', version: 'F12', serial: 'DEMO-BIOS-01', releaseDate: '2025-01-15', secureBoot: true, coreIsolation: false, virtualization: true, hypervisorRunning: false },
    baseboard: { manufacturer: 'Demo Corp', product: 'DB-X1', version: '1.0', serial: 'DEMO-BB-0001', assetTag: 'Default string' },
    chassis: { manufacturer: 'Demo Corp', serial: 'DEMO-CH-0001', assetTag: 'No Asset Tag', type: '3' },
    cpus: [{ name: 'Demo Processor 8-Core', manufacturer: 'DemoCPU', socket: 'AM5', cores: 8, threads: 16, processorId: 'BFEBFBFF00000000', maxClockMHz: 4500 }],
    ram: [
      { slot: 'DIMM_A1', bank: 'BANK 0', manufacturer: 'DemoRAM', partNumber: 'DR5-6000', serial: 'AAAA0001', speed: 6000, configuredSpeed: 6000, capacity: 17179869184 },
      { slot: 'DIMM_B1', bank: 'BANK 2', manufacturer: 'DemoRAM', partNumber: 'DR5-6000', serial: 'AAAA0002', speed: 6000, configuredSpeed: 6000, capacity: 17179869184 }
    ],
    disks: [{ model: 'Demo NVMe 1TB', serial: 'DEMO_DISK_0001', interface: 'SCSI', firmware: 'FW1.0', size: 1000204886016, pnp: 'SCSI\\DISK&VEN_NVME&PROD_DEMO\\0001' }],
    volumes: [{ drive: 'C:', label: 'Windows', fs: 'NTFS', volumeSerial: 'DEADBEEF', size: 999000000000 }],
    network: [
      { name: 'Demo Ethernet', mac: '00:00:5E:00:53:01', physical: true, connection: 'Ethernet', pnp: 'PCI\\VEN_0000&DEV_0000' },
      { name: 'Demo Wi-Fi', mac: '00:00:5E:00:53:02', physical: true, connection: 'Wi-Fi', pnp: 'PCI\\VEN_0000&DEV_0001' }
    ],
    gpus: [{ name: 'Demo GPU 12GB', driver: '1.2.3.4', driverDate: '2026-01-01', pci: 'PCI\\VEN_0000&DEV_1234&SUBSYS_00000000&REV_A1\\4&0&0&0', vram: 4293918720 }],
    monitors: [{ manufacturer: 'DEM', model: 'Demo 27"', productCode: '1234', serial: 'DEMOMON01', week: 12, year: 2024, instance: 'DISPLAY\\DEM1234\\5&0&0&UID1' }],
    tpm: { present: true, ready: true, manufacturer: 'DEMO', manufacturerVersion: '1.0', specVersion: '2.0', enabled: true, activated: true, readable: true },
    demo: true
  };
}
module.exports = { demoData };
