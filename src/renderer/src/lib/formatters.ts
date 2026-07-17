export const nUSD = (v: number) =>
  (v < 0 ? '-' : '') + 'US$' + Math.abs(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

export const nDOP = (v: number, tasa: number) =>
  (v < 0 ? '-' : '') + 'RD$' + Math.abs(v * tasa).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

export const pct = (v: number) => v.toFixed(1) + '%'

export const hoy = () => {
  const d = new Date()
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset())
  return d.toISOString().slice(0, 10)
}
