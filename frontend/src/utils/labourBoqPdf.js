import { loadLogo, makePdf } from './annexPdf';
import { groupLabourBoq } from './labourBoqSections';
import { labourActivityBasis } from '../../../shared/groupLabour.js';
import { priceBoqRow } from '../../../shared/boqPricing.js';

const format = value => Number(value || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 });
const quantity = value => Number(value || 0).toLocaleString('en-IN', { maximumFractionDigits: 3 });

export async function downloadLabourBoqPdf({ project, schedule = [], marginPct = 0, builtupArea = 0 }) {
  const logo = await loadLogo();
  if (!logo) throw new Error('RMC logo could not be loaded.');
  const pages = [];
  const adjusted = schedule.some(row => row.unitRateOverride !== undefined);
  const columns = [
    ['Item', 26], ['Description', adjusted ? 224 : 249], ['Unit', 38], ['Qty', 54],
    ['Mat. rate', 61], ['Mat. amount', 73], ['Lab. rate', 58], ['Lab. amount', 73],
    ...(adjusted ? [['Adjustment', 55]] : []),
    ['Direct total', 62], ['Total', adjusted ? 70 : 100],
  ];
  const edges = [24];
  columns.forEach(([, width]) => edges.push(edges[edges.length - 1] + width));
  const right = edges[edges.length - 1];
  const bottom = 552;
  let canvas, ctx, y;

  const draw = (value, x, baseline, size = 8, bold = false, color = '#292332', align = 'left') => {
    ctx.font = `${bold ? 'bold ' : ''}${size}px Arial, sans-serif`;
    ctx.fillStyle = color; ctx.textAlign = align;
    ctx.fillText(String(value ?? ''), x, baseline);
    ctx.textAlign = 'left';
  };
  const wrap = (value, width, size = 8, bold = false) => {
    ctx.font = `${bold ? 'bold ' : ''}${size}px Arial, sans-serif`;
    const lines = [];
    let line = '';
    for (let word of String(value ?? '').split(/\s+/)) {
      if (line && ctx.measureText(line + ' ' + word).width > width) { lines.push(line); line = ''; }
      while (word && ctx.measureText(word).width > width) {
        let n = 1;
        while (n < word.length && ctx.measureText(word.slice(0, n + 1)).width <= width) n++;
        lines.push(word.slice(0, n)); word = word.slice(n);
      }
      if (word) line += (line ? ' ' : '') + word;
    }
    if (line || !lines.length) lines.push(line);
    return lines;
  };
  const cellText = (value, col, baseline, bold = false, color = '#292332') => {
    const width = edges[col + 1] - edges[col] - 8;
    let size = 7.5;
    ctx.font = `${bold ? 'bold ' : ''}${size}px Arial, sans-serif`;
    while (size > 6 && ctx.measureText(String(value)).width > width) {
      size -= 0.25; ctx.font = `${bold ? 'bold ' : ''}${size}px Arial, sans-serif`;
    }
    draw(value, edges[col + 1] - 4, baseline, size, bold, color, 'right');
  };
  const rules = (top, height) => {
    ctx.fillStyle = '#ded6e3';
    edges.forEach(x => ctx.fillRect(x, top, 0.5, height));
    ctx.fillRect(edges[0], top + height - 0.5, right - edges[0], 0.5);
  };
  const header = () => {
    ctx.fillStyle = '#49225B'; ctx.fillRect(edges[0], y, right - edges[0], 22);
    columns.forEach(([label], i) => draw(label, edges[i] + 4, y + 14, 7.2, true, '#ffffff'));
    y += 22;
  };
  const start = () => {
    canvas = document.createElement('canvas'); canvas.width = 1684; canvas.height = 1190;
    ctx = canvas.getContext('2d'); ctx.scale(2, 2);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, 842, 595);
    if (!pages.length) {
      ctx.drawImage(logo, 24, 13, 42, 42);
      draw('RMC GROUP', 75, 27, 14, true, '#49225B');
      draw('Structural Engineering Consultancy', 75, 40, 8);
      draw('Project Estimation Suite', 75, 52, 8);
      const client = project.annexClient || {};
      const details = [
        ['Project', project.title], ['Client', client.name || project.client_name || project.clientName],
        ['Phone', client.phone || project.client_phone], ['Address', client.address || project.client_address || project.site_address],
      ];
      let top = 19;
      for (const [label, value] of details) {
        for (const line of wrap(`${label}: ${value || '—'}`, 300, 8, label === 'Project')) {
          draw(line, right, top, 8, label === 'Project', '#534d5c', 'right'); top += 10;
        }
      }
      y = Math.max(70, top + 5);
      draw('MATERIAL & LABOUR COST BOQ', 24, y, 12, true, '#49225B');
      draw(`Built-up area: ${format(builtupArea)} sq.ft`, right, y, 8, true, '#49225B', 'right');
      y += 10;
    } else y = 22;
    header();
  };
  const finish = () => {
    ctx.fillStyle = '#ded6e3'; ctx.fillRect(24, 566, right - 24, 0.7);
    draw('RMC GROUP  /  MATERIAL & LABOUR BOQ  /  Amounts in INR', 24, 580, 8, true, '#665473');
    draw(`Page ${pages.length + 1}`, right, 580, 8, false, '#665473', 'right');
    const raw = atob(canvas.toDataURL('image/jpeg', 0.94).split(',')[1]);
    pages.push(Uint8Array.from(raw, c => c.charCodeAt(0)));
  };
  const next = () => { finish(); start(); };
  const sectionHeader = (title, continued = false) => {
    ctx.fillStyle = '#eee7f3'; ctx.fillRect(24, y, right - 24, 18);
    draw(title + (continued ? ' (continued)' : ''), 29, y + 12, 8, true, '#49225B'); y += 18;
  };
  const amounts = row => {
    const pricing = priceBoqRow(row, marginPct);
    const basis = labourActivityBasis(row);
    return [quantity(row.qty), format(row.qty ? row.materialCost / row.qty : 0), format(row.materialCost),
      format(basis.quantity ? row.labourCost / basis.quantity : 0) + (basis.unit === 'piece' ? ' /pc' : ''), format(row.labourCost),
      ...(adjusted ? [format(row.rateAdjustment)] : []), format(pricing.costAmount),
      format(pricing.amount)];
  };
  const totals = rows => {
    let material = 0, labour = 0, adjustment = 0, direct = 0, total = 0;
    rows.forEach(row => {
      const pricing = priceBoqRow(row, marginPct);
      material += Number(row.materialCost) || 0; labour += Number(row.labourCost) || 0;
      adjustment += Number(row.rateAdjustment) || 0; direct += pricing.costAmount;
      total += pricing.amount;
    });
    return [format(material), '', format(labour), ...(adjusted ? [format(adjustment)] : []),
      format(direct), format(total)];
  };
  const subtotal = (label, rows, grand = false) => {
    if (y + 20 > bottom) next();
    ctx.fillStyle = grand ? '#e4d5ec' : '#f5f0f8'; ctx.fillRect(24, y, right - 24, 20);
    draw(label, 29, y + 13, 8, true, '#49225B');
    const values = totals(rows);
    const first = 5;
    values.forEach((value, i) => cellText(value, first + i, y + 13, true, '#49225B'));
    rules(y, 20); y += 20;
  };

  start();
  for (const section of groupLabourBoq(schedule)) {
    if (!section.items.length) continue;
    if (y + 43 > bottom) next();
    sectionHeader(section.title);
    for (const row of section.items) {
      const lines = wrap(row.item, columns[1][1] - 10, 8, true);
      let index = 0;
      while (index < lines.length) {
        if (y + 19 > bottom) { next(); sectionHeader(section.title, true); }
        const count = Math.min(lines.length - index, Math.max(1, Math.floor((bottom - y - 7) / 10)));
        const height = Math.max(19, count * 10 + 7);
        if (index === 0) {
          draw(row.sno, edges[0] + 4, y + 12, 7.5);
          draw(row.unit, edges[2] + 4, y + 12, 7.2);
          amounts(row).forEach((value, i) => cellText(value, i + 3, y + 12, i === amounts(row).length - 1));
        }
        for (let i = 0; i < count; i++) draw(lines[index + i], edges[1] + 4, y + 12 + i * 10, 8, true);
        rules(y, height); y += height; index += count;
        if (index < lines.length) { next(); sectionHeader(section.title, true); }
      }
    }
    subtotal('Section subtotal', section.items);
  }
  subtotal('Project total', schedule, true);
  finish();
  const url = URL.createObjectURL(makePdf(pages, true));
  const link = document.createElement('a'); link.href = url;
  link.download = 'Material-Labour-BOQ-' + String(project.title || 'Project').replace(/[^a-z0-9]+/gi, '-') + '.pdf';
  link.click(); setTimeout(() => URL.revokeObjectURL(url), 10000);
}
