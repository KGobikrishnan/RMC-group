// Opening groups stay stable while their editable display names change.
const kinds = new Set(['door', 'window', 'ventilator', 'other']);
const legacyKinds = {
  op1: 'door', op2: 'door', op3: 'door', op5: 'other', op6: 'ventilator', op7: 'door',
  op_win_4x4: 'window', op_win_3x3: 'window', op_win_3x4: 'window',
};

export function getOpeningKind(opening) {
  if (kinds.has(opening?.openingKind)) return opening.openingKind;
  if (legacyKinds[opening?.id]) return legacyKinds[opening.id];
  const name = String(opening?.type || '');
  if (/ventilat/i.test(name)) return 'ventilator';
  if (/window/i.test(name)) return 'window';
  if (/door/i.test(name)) return 'door';
  return 'other';
}

export function nextOpeningName(kind, openings) {
  const prefix = { door: 'Door', window: 'Window', ventilator: 'Ventilator', other: 'Wall Opening' }[kind];
  const names = new Set(openings.map((opening) => String(opening.type || '').trim().toLowerCase()));
  let number = 1;
  while (names.has(`${prefix.toLowerCase()} ${number}`)) number += 1;
  return `${prefix} ${number}`;
}
