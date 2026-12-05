/** `2468` → `2.5k`, `340` → `340`. */
export const formatTokens = (tokens: number): string => {
  const whole = Math.round(tokens)
  if (whole < 1000) return String(whole)
  const thousands = whole / 1000
  return `${thousands >= 100 ? Math.round(thousands) : Number(thousands.toFixed(1))}k`
}

export const costKey = (id: string): string => `cost:${id}`
