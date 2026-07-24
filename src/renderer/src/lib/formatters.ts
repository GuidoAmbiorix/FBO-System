export const nUSD = (v: number) =>
  (v < 0 ? '-' : '') + 'US$' + Math.abs(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

export const nLocal = (v: number, tasa: number, symbol: string) =>
  (v < 0 ? '-' : '') + symbol + Math.abs(v * tasa).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

// Legacy alias — still used in some places
export const nDOP = (v: number, tasa: number) => nLocal(v, tasa, 'RD$')

export const pct = (v: number) => v.toFixed(1) + '%'

export const hoy = () => {
  const d = new Date()
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset())
  return d.toISOString().slice(0, 10)
}
