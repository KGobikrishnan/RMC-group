import { measurementTotals } from './annexMeasurements';
import logoUrl from '../assets/logo-rmc.png';

export const loadLogo = () => new Promise(resolve => {
  const image = new Image();
  image.onload = () => resolve(image);
  image.onerror = () => resolve(null);
  image.src = logoUrl;
});

export function makePdf(images, landscape = false) {
  const pageWidth = landscape ? 841.89 : 595.28, pageHeight = landscape ? 595.28 : 841.89;
  const imageWidth = landscape ? 1684 : 1190, imageHeight = landscape ? 1190 : 1684;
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
    obj(id, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWidth} ${pageHeight}] /Resources << /XObject << /Im ${id+1} 0 R >> >> /Contents ${id+2} 0 R >>`);
    offsets[id+1] = size;
    add(`${id+1} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${imageWidth} /Height ${imageHeight} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${img.length} >>\nstream\n`);
    add(img); add('\nendstream\nendobj\n');
    const cmd = `q ${pageWidth} 0 0 ${pageHeight} 0 0 cm /Im Do Q`;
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
  const rightText = (value, right, top, size = 9, bold = false, color = '#252032') => {
    ctx.font = `${bold ? 'bold ' : ''}${size}px Arial, sans-serif`;
    text(value, right - ctx.measureText(String(value ?? '')).width, top, size, bold, color);
  };
  const justifiedText = (line, x, top, maxWidth, size, justify) => {
    ctx.font = `${size}px Arial, sans-serif`;
    ctx.fillStyle = '#534d5c';
    const words = line.trim().split(/\s+/);
    const measured = ctx.measureText(words.join(' ')).width;
    if (!justify || words.length < 2 || measured >= maxWidth) {
      ctx.fillText(words.join(' '), x, top);
      return;
    }
    const wordWidth = words.reduce((sum, word) => sum + ctx.measureText(word).width, 0);
    const gap = (maxWidth - wordWidth) / (words.length - 1);
    let cursor = x;
    words.forEach(word => { ctx.fillText(word, cursor, top); cursor += ctx.measureText(word).width + gap; });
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
  const columnEdges = [32, 59, 314, 346, 400, 480, 563];
  const tableRules = (top, bottom, color = '#d9d0e0') => {
    ctx.fillStyle = color;
    for (const x of columnEdges) ctx.fillRect(x, top, .65, bottom - top);
    ctx.fillRect(32, bottom, 531, .65);
  };
  const finish = () => {
    if (!canvas) return;
    ctx.fillStyle = '#d9d0e0'; ctx.fillRect(32, 802, 531, .7);
    text('RMC GROUP  /  ANNEX-B', 32, 818, 8, true, '#665473');
    rightText('Page '+(images.length+1), 563, 818, 8, false, '#665473');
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
      rightText('ANNEX-B',563,26,13,true,'#49225B');
      rightText('Civil Works Schedule',563,40,10,true,'#49225B');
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
          rightText(line,563,y,9,label === 'Project', '#534d5c'); y += 12;
        }
      }
      y = Math.max(y, 116) + 8;
    } else {
      y = 30;
    }
    ctx.fillStyle = '#49225B'; ctx.fillRect(32,y,531,23);
    text('No.',38,y+15,9,true,'#fff');
    text('Work description',65,y+15,9,true,'#fff');
    text('Unit',321,y+15,9,true,'#fff');
    rightText('Qty',391,y+15,9,true,'#fff');
    rightText('Rate (INR)',472,y+15,9,true,'#fff');
    rightText('Amount (INR)',557,y+15,9,true,'#fff');
    tableRules(y, y+23, '#806392');
    y += 23;
  };
  start();
  let group;
  let rowIndex = 0;
  for (const row of schedule) {
    const units = { CFT: ['m³',.028316846592], 'SQ.FT':['m²',.09290304], RFT:['m',.3048] };
    const [unit,factor] = units[String(row.unit).toUpperCase()] || [row.unit,1];
    const qty = Number(row.qty || 0)*factor;
    const fmt = v => Number(v || 0).toLocaleString('en-IN',{maximumFractionDigits:2});
    const heading = wrap(textOverrides[row.sno]?.heading ?? row.item,246,10,true);
    const desc = String(textOverrides[row.sno]?.description ?? row.spec ?? '').split('\n').flatMap(paragraph => {
      const wrapped = wrap(paragraph,246,9,false);
      return wrapped.map((line, index) => ({ line, justify: index < wrapped.length - 1 }));
    });
    if (group !== row.category) {
      if (y > 755) { finish(); start(); }
      group = row.category; ctx.fillStyle = '#f0eaf4'; ctx.fillRect(32,y,531,21);
      text(String(group).toUpperCase(),39,y+14,9,true,'#49225B');
      ctx.fillStyle = '#d9d0e0'; ctx.fillRect(32,y, .65,21); ctx.fillRect(562.35,y,.65,21); y += 21;
    }
    const lines = [...heading.map(v => [v,true,false]), ...desc.map(v => [v.line,false,v.justify])];
    if (y + Math.min(lines.length*13+13, 600) > 792) { finish(); start(); }
    let rowTop = y;
    const rowHeight = lines.length * 13 + 10;
    if (rowIndex % 2 === 1 && y + rowHeight < 792) {
      ctx.fillStyle = '#faf8fb'; ctx.fillRect(32,y,531,rowHeight);
    }
    y += 5;
    text(row.sno,38,y+10,9,false,'#665473'); text(unit,321,y+10,9);
    rightText(fmt(qty),391,y+10,9);
    rightText(qty ? fmt(row.totalCost/qty) : '—',472,y+10,9);
    rightText(fmt(row.totalCost),557,y+10,9,true);
    for (const [line,bold,justify] of lines) {
      if (y > 780) {
        tableRules(rowTop, y+3);
        finish(); start(); rowTop = y; y += 5;
      }
      if (bold) text(line,65,y+10,10,true,'#252032');
      else justifiedText(line,65,y+10,246,9,justify);
      y += 13;
    }
    y += 5;
    tableRules(rowTop, y);
    rowIndex++;
  }
  if (y > 775) { finish(); start(); }
  ctx.fillStyle = '#f0eaf4'; ctx.fillRect(32,y,531,25);
  text('Direct works total',39,y+16,10,true,'#49225B');
  rightText('INR '+Number(schedule.reduce((s,r) => s+Number(r.totalCost || 0),0)).toLocaleString('en-IN',{maximumFractionDigits:2}),557,y+16,10,true,'#49225B');
  finish();
  const url = URL.createObjectURL(makePdf(images));
  const a = document.createElement('a'); a.href = url;
  a.download = 'Annex-B-'+String(project.title || 'Project').replace(/[^a-z0-9]+/gi,'-')+'.pdf';
  a.click(); setTimeout(() => URL.revokeObjectURL(url), 10000);
}

export function downloadMeasurementPdf(blocks, textOverrides = {}) {
  const images = [];
  let canvas, ctx, y;
  const left = 32, right = 810, bottom = 551;
  const label = (value, x, baseline, bold = false, color = '#30243b') => {
    ctx.font = `${bold ? 'bold ' : ''}10px Arial, sans-serif`;
    ctx.fillStyle = color; ctx.fillText(String(value ?? ''), x, baseline);
  };
  const wrapCell = (value, width) => {
    ctx.font = '10px Arial, sans-serif';
    const lines = []; let line = '';
    for (const word of String(value ?? '').split(/\s+/)) {
      if (line && ctx.measureText(line+' '+word).width > width) { lines.push(line); line = ''; }
      let rest = word;
      while (ctx.measureText(rest).width > width && rest.length > 1) {
        let cut = 1;
        while (cut < rest.length && ctx.measureText(rest.slice(0,cut+1)).width <= width) cut++;
        if (line) { lines.push(line); line = ''; }
        lines.push(rest.slice(0,cut)); rest = rest.slice(cut);
      }
      line += (line ? ' ' : '') + rest;
    }
    lines.push(line); return lines;
  };
  const finish = () => {
    ctx.fillStyle = '#d9d0e0'; ctx.fillRect(left,563,right-left,.7);
    label('ANNEX-B (2)  /  MEASUREMENT BREAKDOWN',left,578,true,'#665473');
    label('Page '+(images.length+1),755,578,false,'#665473');
    const raw = atob(canvas.toDataURL('image/jpeg',.93).split(',')[1]);
    images.push(Uint8Array.from(raw,c => c.charCodeAt(0)));
  };
  const start = () => {
    canvas = document.createElement('canvas'); canvas.width = 1684; canvas.height = 1190;
    ctx = canvas.getContext('2d'); ctx.scale(2,2);
    ctx.fillStyle = '#fff'; ctx.fillRect(0,0,842,595);
    label('ANNEX-B (2)',left,29,true,'#49225B');
    label('Measurement Breakdown',left,45,false,'#49225B'); y = 60;
  };
  start();
  for (const block of blocks) {
    if (!block.rows.length) continue;
    const count = block.headers.length;
    const first = count > 7 ? 95 : 190, remark = count > 7 ? 100 : 180, other = (right-left-first-remark)/Math.max(1,count-1);
    const widths = [first,...Array(count-1).fill(other),remark];
    const edges = [left]; widths.forEach(w => edges.push(edges.at(-1)+w));
    const header = () => {
      ctx.fillStyle = '#f0eaf4'; ctx.fillRect(left,y,right-left,20);
      label(block.title.toUpperCase(),left+6,y+14,true,'#49225B'); y += 20;
      const headings = [...block.headers,'Remarks'].map((h,i) => wrapCell(h,widths[i]-10));
      const headerHeight = Math.max(...headings.map(h => h.length))*12+10;
      ctx.fillStyle = '#49225B'; ctx.fillRect(left,y,right-left,headerHeight);
      headings.forEach((lines,i) => lines.forEach((h,j) => label(h,edges[i]+5,y+13+j*12,true,'#fff')));
      y += headerHeight;
    };
    if (y > bottom-75) { finish(); start(); }
    header();
    block.rows.forEach((row,index) => {
      const values = [...row, textOverrides[`b2:${block.title}:${index}`]?.remark || ''];
      const cells = values.map((v,i) => wrapCell(v,widths[i]-12));
      const maxLines = Math.max(...cells.map(c => c.length));
      let offset = 0;
      while (offset < maxLines) {
        if (y > bottom-25) { finish(); start(); header(); }
        const take = Math.min(maxLines-offset, Math.floor((bottom-y-10)/13));
        const h = take*13+10;
        if (index%2) { ctx.fillStyle = '#faf8fb'; ctx.fillRect(left,y,right-left,h); }
        ctx.fillStyle = '#d9d0e0';
        edges.forEach(x => ctx.fillRect(x,y,.65,h)); ctx.fillRect(left,y+h,right-left,.65);
        cells.forEach((lines,i) => lines.slice(offset,offset+take).forEach((line,j) =>
          label(line,edges[i]+5,y+14+j*13,i===0)));
        y += h; offset += take;
      }
    });
    const totals = measurementTotals(block);
    if (totals.length) {
      if (y > bottom-30) { finish(); start(); }
      ctx.fillStyle = '#f0eaf4'; ctx.fillRect(left,y,right-left,22);
      label('SECTION TOTAL  |  '+totals.join('  |  '),left+6,y+15,true,'#49225B');
      y += 22;
    }
    y += 12;
  }
  finish();
  const url = URL.createObjectURL(makePdf(images,true));
  const a = document.createElement('a'); a.href = url; a.download = 'Annex-B-2-Measurements.pdf';
  a.click(); setTimeout(() => URL.revokeObjectURL(url),10000);
}
