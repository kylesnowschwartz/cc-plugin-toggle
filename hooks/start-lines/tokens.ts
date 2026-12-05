/** `2468` → `2.5k`, `340` → `340`. */
export const formatTokens = (tokens: number): string => {
  const whole = Math.round(tokens)
  if (whole < 1000) return String(whole)
  const thousands = whole / 1000
  return `${thousands >= 100 ? Math.round(thousands) : Number(thousands.toFixed(1))}k`
}

/** An item's measured cost: schemas and lists always in the window, and tool schemas loaded only when used. */
export type ItemCost = { alwaysOn: number; onDemand: number }

/** Reads a stored cost; a bare number is an always-on figure. */
export const readItemCost = (value: unknown): ItemCost | undefined => {
  if (typeof value === 'number') return { alwaysOn: value, onDemand: 0 }
  if (typeof value !== 'object' || value === null) return undefined
  const { alwaysOn, onDemand } = value as Record<string, unknown>
  return typeof alwaysOn === 'number' ? { alwaysOn, onDemand: typeof onDemand === 'number' ? onDemand : 0 } : undefined
}

/** `/toggle` text: `2.5k tokens always on`, or `0 always on, 834 on demand`. */
export const costText = (cost: ItemCost | undefined): string => {
  if (cost === undefined) return 'not measured yet'
  if (cost.onDemand === 0) return `${formatTokens(cost.alwaysOn)} tokens always on`
  return `${formatTokens(cost.alwaysOn)} always on, ${formatTokens(cost.onDemand)} on demand`
}

/** `/toggle` text for a parked item: `353 always on when loaded, 1.1k on demand`, or `cost not measured yet`. */
export const parkedCostText = (cost: ItemCost | undefined): string => {
  if (cost === undefined) return 'cost not measured yet'
  const always = `${formatTokens(cost.alwaysOn)} always on when loaded`
  return cost.onDemand === 0 ? always : `${always}, ${formatTokens(cost.onDemand)} on demand`
}

export const costKey = (id: string): string => `cost:${id}`
