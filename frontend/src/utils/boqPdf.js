import { loadLogo, makePdf } from './annexPdf';
import { groupBoqBySection } from './boqSections';

const format = value => Number(value || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 });

export async function downloadBoqPdf({ project, schedule = [] }) {
  const logo = await loadLogo();
  if (!logo) throw new Error('RMC logo could not be loaded.');
  const pages = [];
  const edges = [32, 60, 302, 342, 402, 478, 563];
  const width = 595;
  const bottom = 795;
  let canvas, ctx, y;
  const draw = (value, x, top, size = 9, bold = false, color = '#292332', align = 'left') => {
    ctx.font = `${bold ? 'bold ' : ''}${size}px Arial, sans-serif`;
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.fillText(String(value ?? ''), x, top);
    ctx.textAlign = 'left';
  };
  const wrap = (value, maxWidth, size = 9, bold = false) => {
    ctx.font = `${bold ? 'bold ' : ''}${size}px Arial, sans-serif`;
    const lines = [];
    for (const paragraph of String(value ?? '').split('\n')) {
      let line = '';
      for (const word of paragraph.split(/\s+/)) {
        if (line && ctx.measureText(line + ' ' + word).width > maxWidth) {
          lines.push(line); line = '';
        }
        let rest = word;
        while (rest && ctx.measureText(rest).width > maxWidth) {
          let cut = 1;
          while (cut < rest.length && ctx.measureText(rest.slice(0, cut + 1)).width <= maxWidth) cut++;
          lines.push(rest.slice(0, cut)); rest = rest.slice(cut);
        }
        if (rest) line += (line ? ' ' : '') + rest;
      }
      lines.push(line);
    }
    return lines;
  };
  const rules = (top, end) => {
    ctx.fillStyle = '#ded6e3';
    edges.forEach(x => ctx.fillRect(x, top, 0.6, end - top));
    ctx.fillRect(edges[0], end, edges[6] - edges[0], 0.6);
  };
  const tableHeader = () => {
    ctx.fillStyle = '#49225B'; ctx.fillRect(edges[0], y, edges[6] - edges[0], 23);
    const labels = ['Item #', 'Description of Work', 'Unit', 'Quantity', 'Rate (₹)', 'Amount (₹)'];
    labels.forEach((label, i) => draw(label, edges[i] + 5, y + 15, 8, true, '#ffffff'));
    y += 23;
  };
  const start = () => {
    canvas = document.createElement('canvas');
    canvas.width = 1190; canvas.height = 1684;
    ctx = canvas.getContext('2d'); ctx.scale(2, 2);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, width, 842);
    if (!pages.length) {
      if (logo) ctx.drawImage(logo, 32, 25, 48, 48);
      draw('RMC GROUP', 90, 39, 15, true, '#49225B');
      draw('Structural Engineering Consultancy', 90, 54, 9);
      draw('Project Estimation Suite', 90, 67, 9);
      const client = project.annexClient || {};
      const details = [
        ['Project', project.title],
        ['Client', client.name || project.client_name || project.clientName],
        ['Phone', client.phone || project.client_phone],
        ['Address', client.address || project.client_address || project.site_address],
      ];
      let top = 30;
      for (const [label, value] of details) {
        for (const line of wrap(`${label}: ${value || '—'}`, 235, 9, label === 'Project')) {
          draw(line, 563, top, 9, label === 'Project', '#534d5c', 'right'); top += 12;
        }
      }
      y = Math.max(88, top + 8);
      draw('CIVIL BILL OF QUANTITIES', 32, y, 13, true, '#49225B');
      y += 13;
    } else y = 30;
    tableHeader();
  };
  const finish = () => {
    ctx.fillStyle = '#ded6e3'; ctx.fillRect(32, 809, 531, 0.7);
    draw('RMC GROUP  /  CIVIL BOQ', 32, 824, 8, true, '#665473');
    draw(`Page ${pages.length + 1}`, 563, 824, 8, false, '#665473', 'right');
    const raw = atob(canvas.toDataURL('image/jpeg', 0.93).split(',')[1]);
    pages.push(Uint8Array.from(raw, c => c.charCodeAt(0)));
  };
  const next = () => { finish(); start(); };
  start();
  for (const section of groupBoqBySection(schedule)) {
    if (y + 45 > bottom) next();
    ctx.fillStyle = '#eee7f3'; ctx.fillRect(32, y, 531, 19);
    draw(section.title.toUpperCase(), 38, y + 13, 8.5, true, '#49225B');
    y += 19;
    for (const row of section.items) {
      const title = wrap(row.item, 230, 9, true).map(line => ({ line, bold: true }));
      const spec = row.spec ? wrap(row.spec, 230, 8.5).map(line => ({ line, bold: false })) : [];
      const lines = [...title, ...spec];
      let index = 0;
      while (index < lines.length) {
        if (y + 25 > bottom) next();
        const count = Math.min(lines.length - index, Math.max(1, Math.floor((bottom - y - 10) / 11)));
        const height = Math.max(23, count * 11 + 10);
        const top = y;
        if (index === 0) {
          draw(row.sno, edges[0] + 5, y + 13);
          draw(row.unit, edges[2] + 5, y + 13, 8.5);
          draw(format(row.qty), edges[4] - 5, y + 13, 9, false, '#292332', 'right');
          draw(format(row.pricing?.rate), edges[5] - 5, y + 13, 9, false, '#292332', 'right');
          draw(format(row.pricing?.amount), edges[6] - 5, y + 13, 9, true, '#292332', 'right');
        }
        for (let i = 0; i < count; i++) {
          const part = lines[index + i];
          draw(part.line, edges[1] + 5, y + 13 + i * 11, part.bold ? 9 : 8.5, part.bold, part.bold ? '#292332' : '#534d5c');
        }
        y += height; rules(top, y); index += count;
        if (index < lines.length) next();
      }
    }
  }
  if (y + 28 > bottom) next();
  const total = schedule.reduce((sum, row) => sum + Number(row.pricing?.amount || 0), 0);
  ctx.fillStyle = '#eee7f3'; ctx.fillRect(32, y, 531, 25);
  draw('Grand Total', 38, y + 16, 10, true, '#49225B');
  draw('INR ' + format(total), 557, y + 16, 10, true, '#49225B', 'right');
  finish();
  const url = URL.createObjectURL(makePdf(pages));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'Civil-BOQ-' + String(project.title || 'Project').replace(/[^a-z0-9]+/gi, '-') + '.pdf';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
