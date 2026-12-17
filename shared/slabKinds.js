export function isParanSlab(slab) {
  return slab?.kind === 'paran' || /\bpar[ar]+n\b/i.test(String(slab?.name || ''));
}
