# Colorwave

See every hardware ID your PC exposes to games and anti-cheats in one dashboard.

Colorwave is a **read-only** Windows desktop app (Electron). It queries WMI through built-in
PowerShell and lays the results out by category. It doesn't modify anything, doesn't install
drivers, and makes no network requests.

## What it reads

| Section | Fields |
| --- | --- |
| System | manufacturer, product, serial, UUID |
| BIOS | vendor, version, Secure Boot, Core Isolation, virtualization |
| Baseboard and chassis | manufacturer, serial, asset tags |
| Processor | name, socket, cores, processor ID |
| Memory | per-DIMM manufacturer, serial, speed |
| Disks | model, serial, interface, firmware, size (plus volume serials) |
| Network | every MAC address |
| GPU and monitor | PCI device, driver, model, serial |
| TPM | spec version, manufacturer, enabled and activated |

## Features

- One scan, one dashboard: dark card grid, frameless window, green/red/orange status values
- Hover the info icon on any row for what that field means
- Click any value to copy it
- **Hide IDs** blurs serials and IDs so you can screenshot safely (hover to reveal)
- Filter box searches every field
- Export the whole scan as JSON

## Run it

Requires [Node.js 18+](https://nodejs.org) on Windows.

```bash
npm install
npm start
```

On macOS or Linux the app starts with clearly labeled **sample data** so you can work on the UI.

TPM details need administrator rights. Start your terminal as administrator, or run the
installed app with "Run as administrator".

## Build the installer

```bash
npm run dist
```

You'll get an installer and a portable `.exe` in `dist/`.

## Build on GitHub

1. Create a new repo and push this folder.
2. Go to **Actions**, then **Build Colorwave**, then **Run workflow**, or push a version tag:

```bash
git tag v1.0.0
git push origin v1.0.0
```

Tagged builds attach the `.exe` files to a GitHub Release automatically.

Optional: drop a `build/icon.ico` (256x256) to give the app your own icon.

## Notes

- Some fields come back blank on VMs, OEM boards, or cheap hardware ("Default string",
  "To Be Filled By O.E.M."). That's what the firmware reports.
- Secure Boot is read from the registry, so it works without admin.
- Monitor serials come from the display's EDID.

## License

MIT
