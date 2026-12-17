import logoUrl from '../assets/logo-rmc.png';

const loadLogo = () => new Promise(resolve => {
  const image = new Image();
  image.onload = () => resolve(image);
  image.onerror = () => resolve(null);
  image.src = logoUrl;
});

function makePdf(images) {
  const enc = new TextEncoder();
  const parts = [];
  let size = 0;
  const add = value => { const bytes = typeof value === 'string' ? enc.encode(value) : value; parts.push(bytes); size += bytes.length; };
  const offsets = [0];
  const obj = (id, body) => { offsets[id] = size; add(`${id} 0 obj\n`); add(body); add('\nendobj\n'); };
  add('%PDF-1.4\n');
  obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
  obj(2, `<< /Type /Pages /Count ${images.length} /Kids [${images.map((_,i) => `${3+i*3} 0 R`).join(' ')}] >>`);
  images.forEach((img,i) => {
    const id = 3+i*3;
    obj(id, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /XObject << /Im ${id+1} 0 R >> >> /Contents ${id+2} 0 R >>`);
    offsets[id+1] = size;
    add(`${id+1} 0 obj\n<< /Type /XObject /Subtype /Image /Width 1190 /Height 1684 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${img.length} >>\nstream\n`);
    add(img); add('\nendstream\nendobj\n');
    const cmd = 'q 595.28 0 0 841.89 0 0 cm /Im Do Q';
    obj(id+2, `<< /Length ${cmd.length} >>\nstream\n${cmd}\nendstream`);
  });
  const xref = size;
  add(`xref\n0 ${offsets.length}\n0000000000 65535 f \n`);
  for (let i=1;i<offsets.length;i++) add(`${String(offsets[i]).padStart(10,'0')} 00000 n \n`);
  add(`trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`);
  return new Blob(parts, { type: 'application/pdf' });
}

export async function downloadAnnexPdf({ project, schedule, textOverrides = {} }) {
  const logo = await loadLogo();
  const images = [];
  let canvas, ctx, y;
  const width = 595, height = 842;
  const text = (value, x, top, size = 9, bold = false, color = '#252032') => {
    ctx.font = `${bold ? 'bold ' : ''}${size}px Arial, sans-serif`;
    ctx.fillStyle = color; ctx.fillText(String(value ?? ''), x, top);
  };
  const wrap = (value, maxWidth, size, bold) => {
    ctx.font = `${bold ? 'bold ' : ''}${size}px Arial, sans-serif`;
    const lines = [];
    for (const paragraph of String(value ?? '').split('\n')) {
      let line = '';
      for (const word of paragraph.split(/\s+/)) {
        if (line && ctx.measureText(line+' '+word).width > maxWidth) { lines.push(line); line = ''; }
        let remaining = word;
        while (ctx.measureText(remaining).width > maxWidth) {
          let cut = 1;
          while (cut < remaining.length && ctx.measureText(remaining.slice(0,cut+1)).width <= maxWidth) cut++;
          if (line) { lines.push(line); line = ''; }
          lines.push(remaining.slice(0,cut)); remaining = remaining.slice(cut);
        }
        line += (line ? ' ' : '') + remaining;
      }
      lines.push(line);
    }
    return lines;
  };
  const finish = () => {
    if (!canvas) return;
    text(`RMC Group  •  Annex-B  |  Page ${images.length+1}`, 32, 820, 9, false, '#665473');
    const raw = atob(canvas.toDataURL('image/jpeg', .92).split(',')[1]);
    images.push(Uint8Array.from(raw, c => c.charCodeAt(0)));
  };
  const start = () => {
    canvas = document.createElement('canvas'); canvas.width = 1190; canvas.height = 1684;
    ctx = canvas.getContext('2d'); ctx.scale(2,2); ctx.fillStyle = '#fff'; ctx.fillRect(0,0,width,height);
    if (images.length === 0) {
      if (logo) ctx.drawImage(logo,32,24,48,48);
      text('RMC GROUP',90,39,15,true,'#49225B');
      text('Structural Engineering Consultancy',90,54,9);
      text('Project Estimation Suite',90,67,9);
      text('ANNEX-B',310,26,13,true,'#49225B');
      text('Civil Works Schedule',310,40,10,true,'#49225B');
      const client = project.annexClient || {};
      const details = [
        ['Project', project.title],
        ['Client', client.name || project.client_name || project.clientName],
        ['Phone', client.phone || project.client_phone],
        ['Address', client.address || project.client_address || project.site_address],
      ];
      y = 55;
      for (const [label, value] of details) {
        for (const line of wrap(label + ': ' + (value || '—'), 250, 9, false)) {
          text(line,310,y,9,label === 'Project'); y += 12;
        }
      }
      y = Math.max(y, 116) + 8;
    } else {
      y = 30;
    }
    ctx.fillStyle = '#49225B'; ctx.fillRect(30,y,535,21);
    ['No.','Work description','Unit','Qty','Rate (INR)','Amount (INR)'].forEach((v,i) => text(v,[35,62,300,340,390,471][i],y+14,8,true,'#fff'));
    y += 29;
  };
  start();
  let group;
  for (const row of schedule) {
    const units = { CFT: ['m³',.028316846592], 'SQ.FT':['m²',.09290304], RFT:['m',.3048] };
    const [unit,factor] = units[String(row.unit).toUpperCase()] || [row.unit,1];
    const qty = Number(row.qty || 0)*factor;
    const fmt = v => Number(v || 0).toLocaleString('en-IN',{maximumFractionDigits:2});
    const heading = wrap(textOverrides[row.sno]?.heading ?? row.item,230,9,true);
    const desc = wrap(textOverrides[row.sno]?.description ?? row.spec ?? '',230,8,false);
    if (group !== row.category) {
      if (y > 755) { finish(); start(); }
      group = row.category; ctx.fillStyle = '#eee6f3'; ctx.fillRect(30,y,535,17);
      text(String(group).toUpperCase(),35,y+12,9,true,'#49225B'); y += 22;
    }
    const lines = [...heading.map(v => [v,true]), ...desc.map(v => [v,false])];
    if (y + Math.min(lines.length*12+10, 600) > 795) { finish(); start(); }
    text(row.sno,35,y+9); text(unit,300,y+9); text(fmt(qty),340,y+9,8);
    text(qty ? fmt(row.totalCost/qty) : '—',390,y+9,8); text(fmt(row.totalCost),471,y+9,8);
    for (const [line,bold] of lines) {
      if (y > 785) { finish(); start(); }
      text(line,62,y+9,bold ? 9 : 8,bold); y += 12;
    }
    ctx.fillStyle = '#ded8e2'; ctx.fillRect(30,y+3,535,.5); y += 10;
  }
  if (y > 775) { finish(); start(); }
  text('Direct works total: INR '+Number(schedule.reduce((s,r) => s+Number(r.totalCost || 0),0)).toLocaleString('en-IN',{maximumFractionDigits:2}),32,y+12,10,true,'#49225B');
  finish();
  const url = URL.createObjectURL(makePdf(images));
  const a = document.createElement('a'); a.href = url;
  a.download = 'Annex-B-'+String(project.title || 'Project').replace(/[^a-z0-9]+/gi,'-')+'.pdf';
  a.click(); setTimeout(() => URL.revokeObjectURL(url), 10000);
}
