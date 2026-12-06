(() => {
  const $ = (s) => document.querySelector(s);
  let current = null;

  const bytes = (b) => {
    let n = Number(b);
    if (!n) return null;
    const u = ['B', 'KB', 'MB', 'GB', 'TB'];
    let i = 0;
    while (n >= 1024 && i < 3) { n /= 1024; i++; }
    return `${Math.round(n)} ${u[i]}`;
  };
  const state = (v, on = 'Enabled', off = 'Disabled') =>
    v === true ? { t: on, c: 'good' } : v === false ? { t: off, c: 'bad' } : null;
  const OEM = /^(default string|to be filled by o\.e\.m\.?|none|not specified|base board.*|system.*version|unknown)$/i;

  // Row = [label, value, opts]. opts: { s: sensitive, tip: help text, caps: uppercase label }
  const TIPS = {
    serial: 'A serial number programmed by the manufacturer. Games and anti-cheats can read it.',
    uuid: 'Unique ID the system firmware assigns to this machine.',
    mac: 'Hardware address of a network adapter.',
    pci: 'PCI vendor/device ID of the graphics card.',
    cpuid: 'Processor ID value reported by the CPU itself.',
    secure: 'Whether UEFI Secure Boot is on.',
    core: 'Core Isolation / HVCI (memory integrity) status.',
    virt: 'Whether CPU virtualization is turned on in firmware.',
    tag: 'Asset tag string set by the OEM. Often a placeholder.'
  };

  const CARDS = [
    { title: 'System Information', glyph: '▣', hue: 215, build: (d) => [[
      ['Manufacturer', d.system.manufacturer], ['Product Name', d.system.product], ['Name', d.system.hostname],
      ['Family', d.system.model], ['Version', d.system.version],
      ['System Serial', d.system.serial, { s: 1, tip: TIPS.serial }],
      ['System UUID', d.system.uuid, { s: 1, tip: TIPS.uuid }]]] },
    { title: 'BIOS Information', glyph: '◈', hue: 35, build: (d) => [[
      ['BIOS Vendor', d.bios.vendor], ['BIOS Version', d.bios.version], ['Release Date', d.bios.releaseDate],
      ['BIOS Serial', d.bios.serial, { s: 1, tip: TIPS.serial }],
      ['Secure Boot', state(d.bios.secureBoot), { tip: TIPS.secure }],
      ['Core Isolation', state(d.bios.coreIsolation), { tip: TIPS.core }],
      ['Virtualization', state(d.bios.virtualization), { tip: TIPS.virt }],
      ['Hypervisor Running', state(d.bios.hypervisorRunning, 'Yes', 'No')]]] },
    { title: 'Baseboard Information', glyph: '▦', hue: 225, build: (d) => [[
      ['Manufacturer', d.baseboard.manufacturer], ['Version Index', d.baseboard.version],
      ['Product Name', d.baseboard.product],
      ['Serial Number', d.baseboard.serial, { s: 1, tip: TIPS.serial }],
      ['Asset Number', d.baseboard.assetTag, { s: 1, tip: TIPS.tag }]]] },
    { title: 'Chassis / Enclosure', glyph: '▤', hue: 40, build: (d) => [[
      ['Manufacturer', d.chassis.manufacturer], ['Chassis Type', d.chassis.type],
      ['Serial Number', d.chassis.serial, { s: 1, tip: TIPS.serial }],
      ['Asset Number', d.chassis.assetTag, { s: 1, tip: TIPS.tag }]]] },
    { title: 'Processor Information', glyph: '⚙', hue: 30, build: (d) => d.cpus.map((c) => [
      ['CPU Manufacturer', c.manufacturer], ['Processor Type', c.name],
      ['Processor ID', c.processorId, { s: 1, tip: TIPS.cpuid }],
      ['Cores', c.cores], ['Threads', c.threads], ['Processor Socket', c.socket],
      ['Max Clock', c.maxClockMHz ? `${c.maxClockMHz} MHz` : null]]) },
    { title: 'RAM Information', glyph: '▥', hue: 45, build: (d) => d.ram.map((m) => [
      [m.partNumber || m.slot || 'DIMM',
        `${m.serial || 'n/a'} @ ${m.configuredSpeed || m.speed || '?'} MHz`, { s: 1, tip: `Part number, serial and speed of ${m.slot || 'this DIMM'} (${bytes(m.capacity) || '?'}, ${m.manufacturer || 'unknown maker'}).` }]]) },
    { title: 'Disk Drive Information', glyph: '⛁', hue: 40, build: (d) => [
      ...d.disks.map((k) => [
        ['MODEL', k.model, { caps: 1 }], ['SERIAL', k.serial, { s: 1, caps: 1, tip: TIPS.serial }],
        ['INTERFACE', k.interface, { caps: 1 }], ['FIRMWARE', k.firmware, { caps: 1 }], ['SIZE', bytes(k.size), { caps: 1 }]]),
      ...d.volumes.map((v) => [
        [`VOLUME ${v.drive}`, v.volumeSerial, { s: 1, caps: 1, tip: 'Volume serial assigned when the drive was formatted.' }]])] },
    { title: 'Network Information', glyph: '⌁', hue: 175, build: (d) => [
      d.network.map((n, i) => [`MAC [${i + 1}]`, n.mac, { s: 1, tip: `${n.name}${n.connection ? ' (' + n.connection + ')' : ''}. ${TIPS.mac}` }])] },
    { title: 'GPU Information', glyph: '▭', hue: 230, build: (d) => d.gpus.map((g) => [
      ['PCI Device', g.pci, { s: 1, tip: TIPS.pci }], ['GPU Name', g.name], ['Driver', g.driver]]) },
    { title: 'Monitor Information', glyph: '▭', hue: 210, build: (d) => d.monitors.length
      ? d.monitors.map((m) => [
        ['Manufacturer', m.manufacturer], ['Model Name', m.model],
        ['Monitor Serial', m.serial, { s: 1, tip: 'Serial from the display’s EDID.' }], ['Product Code', m.productCode]])
      : [[['Manufacturer', null], ['Model Name', null], ['Monitor Serial', null], ['Product Code', null]]] },
    { title: 'TPM Information', glyph: '⬡', hue: 290, build: (d) => [[
      ['TPM', d.tpm.present === false ? { t: 'Not available', c: '' } : d.tpm.present ? { t: 'Present', c: 'good' } : null],
      ['Ready', state(d.tpm.ready, 'Yes', 'No')], ['Spec Version', d.tpm.specVersion],
      ['Manufacturer', d.tpm.manufacturer], ['Firmware Version', d.tpm.manufacturerVersion],
      ['Enabled', state(d.tpm.enabled, 'Yes', 'No')], ['Activated', state(d.tpm.activated, 'Yes', 'No')]]] }
  ];

  const el = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  };

  function row([label, value, o = {}]) {
    const r = el('div', 'row');
    r.append(el('span', o.caps ? 'k caps' : 'k', label));
    const v = el('span', 'v');
    let text = value, cls = '';
    if (value && typeof value === 'object') { text = value.t; cls = value.c; }
    if (text === null || text === undefined || text === '') {
      v.textContent = '–'; v.classList.add('none');
    } else {
      text = String(text);
      v.textContent = text;
      if (cls) v.classList.add(cls);
      else if (OEM.test(text.trim())) v.classList.add('warn');
      if (o.s) v.classList.add('sensitive');
      v.title = text;
      v.addEventListener('click', () => copy(text));
    }
    r.append(v);
    const i = el('i', 'info', 'i');
    i.title = o.tip || `${label}: value reported by your hardware.`;
    r.append(i);
    r.dataset.text = `${label} ${v.textContent}`.toLowerCase();
    return r;
  }

  function render(d) {
    const grid = $('#grid');
    grid.replaceChildren();
    for (const c of CARDS) {
      const card = el('section', 'card');
      card.style.setProperty('--h', c.hue);
      const head = el('header');
      head.append(el('span', 'ico', c.glyph), el('h2', null, c.title));
      const body = el('div', 'body');
      c.build(d).forEach((rows, idx) => {
        if (idx > 0) body.append(el('div', 'sep'));
        rows.forEach((r) => body.append(row(r)));
      });
      card.append(head, body);
      grid.append(card);
    }
    applyFilter();
  }

  function applyFilter() {
    const q = $('#search').value.trim().toLowerCase();
    document.querySelectorAll('.card').forEach((c) => {
      let any = false;
      c.querySelectorAll('.row').forEach((r) => {
        const show = !q || r.dataset.text.includes(q);
        r.hidden = !show; any = any || show;
      });
      c.hidden = !any;
    });
  }

  let tt;
  function toast(msg) {
    const t = $('#toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(tt); tt = setTimeout(() => t.classList.remove('show'), 1300);
  }
  async function copy(text) { await window.colorwave.copy(text); toast('Copied'); }

  function chip(id, cls, text) {
    const c = $(id); c.className = `chip ${cls}`; c.lastElementChild.textContent = text;
  }

  async function scan() {
    chip('#chip-mode', '', 'Scanning…');
    $('#banner').hidden = true;
    const res = await window.colorwave.collect();
    if (!res.ok) {
      chip('#chip-mode', 'warn', 'Scan failed');
      const b = $('#banner'); b.className = 'banner err'; b.hidden = false;
      b.textContent = `Colorwave could not read your hardware: ${res.error}`;
      return;
    }
    current = res.data;
    chip('#chip-mode', current.demo ? 'warn' : 'ok',
      current.demo ? 'Sample data' : `Scanned ${new Date(current.collectedAt).toLocaleTimeString()}`);
    chip('#chip-admin', current.isAdmin || current.demo ? 'ok' : 'warn',
      current.isAdmin ? 'Administrator' : current.demo ? 'Not Windows' : 'Standard user: TPM limited');
    if (current.demo) {
      const b = $('#banner'); b.className = 'banner'; b.hidden = false;
      b.textContent = 'Showing sample data. Colorwave reads real hardware on Windows only.';
    }
    render(current);
  }

  $('#refresh').addEventListener('click', scan);
  $('#search').addEventListener('input', applyFilter);
  $('#min').addEventListener('click', () => window.colorwave.minimize());
  $('#close').addEventListener('click', () => window.colorwave.close());
  $('#hide').addEventListener('click', (e) => {
    const on = e.currentTarget.getAttribute('aria-pressed') !== 'true';
    e.currentTarget.setAttribute('aria-pressed', on);
    document.body.classList.toggle('hide-ids', on);
  });
  $('#export').addEventListener('click', async () => {
    if (!current) return;
    if (await window.colorwave.exportJson(JSON.stringify(current, null, 2))) toast('Report saved');
  });

  scan();
})();
