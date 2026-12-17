export function isStandardBrickMortar(mix, id = mix?.id) {
  return id === 'mortar_brick_1_6' || (mix?.category === 'mortar_mix'
    && /^1\s*:\s*6$/.test(String(mix.mixRatio || '').trim())
    && /^brickwork mortar\s*(\(1\s*:\s*6\))?$/i.test(String(mix.name || '').trim()));
}
