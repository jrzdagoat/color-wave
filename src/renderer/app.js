(() => {
  const $ = (s) => document.querySelector(s);
  let current = null;

  const bytes = (b) => {
    let n = Number(b);
    if (!n) return null;
    const u = ['B', 'KB', 'MB', 'GB', 'TB'];
    let i = 0;
    while (n >= 1024 && i < 4) { n /= 1024; i++; }
    return `${n.toFixed(i > 1 && n < 10 ? 2 : i > 1 ? 1 : 0)} ${u[i]}`;
  };
  const yn = (v) => (v === true ? { t: 'Yes', c: 'good' } : v === false ? { t: 'No', c: 'bad' } : null);
  const unit = (v, u) => (v ? `${v} ${u}` : null);

  // Each section builds a list of groups; each group is a card of [label, value, sensitive?] rows.
  const SECTIONS = [
    { id: 'system', title: 'System', hue: 300, build: (d) => [
      { rows: [
        ['Manufacturer', d.system.manufacturer], ['Model', d.system.model], ['Product', d.system.product],
        ['Version', d.system.version], ['Serial number', d.system.serial, 1], ['UUID', d.system.uuid, 1],
        ['Host name', d.system.hostname]] }] },
    { id: 'bios', title: 'BIOS', hue: 270, build: (d) => [
      { rows: [
        ['Vendor', d.bios.vendor], ['Version', d.bios.version], ['Release date', d.bios.releaseDate],
        ['Serial number', d.bios.serial, 1], ['Secure Boot', yn(d.bios.secureBoot)],
        ['Core Isolation', yn(d.bios.coreIsolation)], ['Virtualization', yn(d.bios.virtualization)],
        ['Hypervisor running', yn(d.bios.hypervisorRunning)]] }] },
    { id: 'board', title: 'Baseboard and chassis', hue: 240, build: (d) => [
      { title: 'Baseboard', rows: [
        ['Manufacturer', d.baseboard.manufacturer], ['Product', d.baseboard.product], ['Version', d.baseboard.version],
        ['Serial number', d.baseboard.serial, 1], ['Asset tag', d.baseboard.assetTag, 1]] },
      { title: 'Chassis', rows: [
        ['Manufacturer', d.chassis.manufacturer], ['Type', d.chassis.type],
        ['Serial number', d.chassis.serial, 1], ['Asset tag', d.chassis.assetTag, 1]] }] },
    { id: 'cpu', title: 'Processor', hue: 215, build: (d) => d.cpus.map((c, i) => ({
      title: d.cpus.length > 1 ? `CPU ${i + 1}` : c.name,
      rows: [['Name', c.name], ['Manufacturer', c.manufacturer], ['Socket', c.socket],
        ['Cores', c.cores], ['Threads', c.threads], ['Max clock', unit(c.maxClockMHz, 'MHz')],
        ['Processor ID', c.processorId, 1]] })) },
    { id: 'ram', title: 'Memory', hue: 190, build: (d) => d.ram.map((m) => ({
      title: `${m.slot || 'DIMM'} · ${bytes(m.capacity) || ''}`.replace(/ · $/, ''),
      rows: [['Manufacturer', m.manufacturer], ['Part number', m.partNumber], ['Serial number', m.serial, 1],
        ['Speed', unit(m.speed, 'MT/s')], ['Configured', unit(m.configuredSpeed, 'MT/s')], ['Bank', m.bank]] })) },
    { id: 'disks', title: 'Disks', hue: 165, build: (d) => [
      ...d.disks.map((k) => ({
        title: k.model,
        rows: [['Model', k.model], ['Serial number', k.serial, 1], ['Interface', k.interface],
          ['Firmware', k.firmware], ['Size', bytes(k.size)], ['PNP ID', k.pnp, 1]] })),
      ...d.volumes.map((v) => ({
        title: `Volume ${v.drive}`,
        rows: [['Label', v.label], ['File system', v.fs], ['Volume serial', v.volumeSerial, 1], ['Size', bytes(v.size)]] }))] },
    { id: 'net', title: 'Network', hue: 140, build: (d) => d.network.map((n) => ({
      title: n.name,
      rows: [['MAC address', n.mac, 1], ['Physical', yn(n.physical)], ['Connection', n.connection], ['PNP ID', n.pnp, 1]] })) },
    { id: 'gfx', title: 'GPU and monitor', hue: 110, build: (d) => [
      ...d.gpus.map((g) => ({
        title: g.name,
        rows: [['Name', g.name], ['Driver', g.driver], ['Driver date', g.driverDate],
          ['VRAM (reported)', bytes(g.vram)], ['PCI device', g.pci, 1]] })),
      ...d.monitors.map((m) => ({
        title: m.model || 'Monitor',
        rows: [['Model', m.model], ['Manufacturer', m.manufacturer], ['Product code', m.productCode],
          ['Serial number', m.serial, 1], ['Made', m.year ? `week ${m.week}, ${m.year}` : null], ['Instance', m.instance, 1]] }))] },
    { id: 'tpm', title: 'TPM', hue: 80, build: (d) => [
      { rows: [
        ['Present', yn(d.tpm.present)], ['Ready', yn(d.tpm.ready)], ['Spec version', d.tpm.specVersion],
        ['Manufacturer', d.tpm.manufacturer], ['Firmware version', d.tpm.manufacturerVersion],
        ['Enabled', yn(d.tpm.enabled)], ['Activated', yn(d.tpm.activated)]] }] }
  ];

  const el = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  };

  function renderRow([label, value, sensitive]) {
    const row = el('div', 'row');
    row.append(el('div', 'k', label));
    const v = el('div', 'v');
    let text = value, cls = '';
    if (value && typeof value === 'object') { text = value.t; cls = value.c; }
    if (text === null || text === undefined || text === '') {
      v.textContent = 'Not exposed'; v.classList.add('none');
    } else {
      v.textContent = String(text);
      if (cls) v.classList.add(cls);
      if (sensitive) v.classList.add('sensitive');
      v.title = 'Click to copy';
      v.addEventListener('click', () => copy(String(text)));
    }
    row.dataset.text = `${label} ${v.textContent}`.toLowerCase();
    row.append(v);
    return row;
  }

  function render(d) {
    const nav = $('#nav'), content = $('#content');
    nav.replaceChildren(); content.replaceChildren();
    for (const s of SECTIONS) {
      const groups = s.build(d);
      const sec = el('section'); sec.id = s.id; sec.style.setProperty('--h', s.hue);
      const h2 = el('h2', null, s.title); h2.style.setProperty('--h', s.hue);
      sec.append(h2);
      const wrap = el('div', 'groups');
      if (!groups.length) {
        const g = el('div', 'group'); g.style.setProperty('--h', s.hue);
        g.append(renderRow(['Status', null]));
        wrap.append(g);
      }
      for (const grp of groups) {
        const g = el('div', 'group'); g.style.setProperty('--h', s.hue);
        if (grp.title) g.append(el('h3', null, grp.title));
        grp.rows.forEach((r) => g.append(renderRow(r)));
        wrap.append(g);
      }
      sec.append(wrap); content.append(sec);

      const b = el('button', null, s.title); b.style.setProperty('--h', s.hue);
      b.addEventListener('click', () => sec.scrollIntoView({ behavior: 'smooth' }));
      nav.append(b);
    }
    applyFilter();
  }

  function applyFilter() {
    const q = $('#search').value.trim().toLowerCase();
    document.querySelectorAll('.group').forEach((g) => {
      let any = false;
      g.querySelectorAll('.row').forEach((r) => {
        const show = !q || r.dataset.text.includes(q);
        r.hidden = !show; any = any || show;
      });
      g.hidden = !any;
    });
    document.querySelectorAll('section').forEach((s) => {
      s.hidden = ![...s.querySelectorAll('.group')].some((g) => !g.hidden);
    });
  }

  let toastTimer;
  function toast(msg) {
    const t = $('#toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 1400);
  }
  async function copy(text) { await window.colorwave.copy(text); toast('Copied'); }

  async function scan() {
    $('#title').textContent = 'Reading your hardware…';
    $('#sub').textContent = '';
    $('#banner').hidden = true;
    const res = await window.colorwave.collect();
    if (!res.ok) {
      $('#title').textContent = 'Scan failed';
      const b = $('#banner'); b.className = 'banner err'; b.hidden = false;
      b.textContent = `Colorwave could not read your hardware: ${res.error}`;
      return;
    }
    current = res.data;
    $('#title').textContent = current.system.model || current.system.hostname || 'This PC';
    $('#sub').textContent = `${current.system.manufacturer || ''} · scanned ${new Date(current.collectedAt).toLocaleTimeString()}`.replace(/^ · /, '');
    const notes = [];
    if (current.demo) notes.push('Showing sample data. Colorwave reads real hardware on Windows only.');
    else if (!current.isAdmin) notes.push('Run Colorwave as administrator to read TPM details.');
    if (notes.length) { const b = $('#banner'); b.className = 'banner'; b.hidden = false; b.textContent = notes.join(' '); }
    render(current);
  }

  $('#refresh').addEventListener('click', scan);
  $('#search').addEventListener('input', applyFilter);
  $('#hide').addEventListener('change', (e) => document.body.classList.toggle('hide-ids', e.target.checked));
  $('#export').addEventListener('click', async () => {
    if (!current) return;
    const ok = await window.colorwave.exportJson(JSON.stringify(current, null, 2));
    if (ok) toast('Report saved');
  });

  scan();
})();
