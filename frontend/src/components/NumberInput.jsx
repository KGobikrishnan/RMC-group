/**
 * Number fields use zero as the calculation fallback, but keep zero visually blank
 * so users can enter or clear measurements without fighting a seeded 0.
 */
export function NumberInput({ value, ...props }) {
  const displayValue = value === 0 || value === '0' || value === null || value === undefined
    ? ''
    : value;

  return <input {...props} type="number" value={displayValue} />;
}
