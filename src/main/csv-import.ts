import Database from 'better-sqlite3'

const CATEGORIAS: Record<string, string> = {
  'lactoval': 'Higiene Íntima',
  'iberdo': 'Higiene Íntima',
  'procicar': 'Cuidado Cicatrices',
  'thrombocid': 'Circulación',
  'betapirox': 'Cuidado Capilar',
  'infaderm': 'Cuidado Bebé',
  'medihealth': 'Cuidado Capilar'
}

function detectCategoria(texto: string): string {
  const lower = texto.toLowerCase()
  for (const [key, cat] of Object.entries(CATEGORIAS)) {
    if (lower.includes(key)) return cat
  }
  return 'Otros'
}

function parseNum(s: string): number {
  const n = parseFloat(String(s || '0').replace(/,/g, ''))
  return isNaN(n) ? 0 : n
}

function parseDate(s: string): string {
  // Handles "8/6/2026" → "2026-06-08"
  const parts = String(s).split('/')
  if (parts.length === 3) {
    const [d, m, y] = parts
    return `${y}-${m.padStart(2,'0')}-${d.padStart(2,'0')}`
  }
  return s
}

export interface ParsedRow {
  fecha: string
  tipo: string
  order_id: string
  producto_texto: string
  categoria: string
  cargos: number
  descuento_promo: number
  tarifa_amazon: number
  otros_ajustes: number
  total: number
}

export function parseAmazonCSV(csvContent: string): ParsedRow[] {
  // Strip BOM and normalize line endings
  const clean = csvContent.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n')
  const lines = clean.split('\n').filter(l => l.trim())
  if (lines.length < 2) return []

  // Auto-detect delimiter from header line
  const header = lines[0]
  const delimiter = header.includes(';') ? ';' : ','

  const rows: ParsedRow[] = []
  for (let i = 1; i < lines.length; i++) {
    const line = lines[i].trim()
    if (!line) continue

    const cols = parseCsvLine(line, delimiter)
    if (cols.length < 9) continue

    // Skip empty rows (all cols empty or '---')
    if (!cols[0] || cols[0] === '---') continue

    const tipoRaw = cols[1] || ''
    const tipo = tipoRaw.includes('Pago del pedido') ? 'pedido' : 'tarifa_servicio'
    const productoTexto = cols[3] || ''

    rows.push({
      fecha: parseDate(cols[0]),
      tipo,
      order_id: cols[2] || '',
      producto_texto: productoTexto,
      categoria: detectCategoria(productoTexto),
      cargos: parseNum(cols[4]),
      descuento_promo: parseNum(cols[5]),
      tarifa_amazon: parseNum(cols[6]),
      otros_ajustes: parseNum(cols[7]),
      total: parseNum(cols[8])
    })
  }
  return rows
}

function parseCsvLine(line: string, delimiter: string): string[] {
  const result: string[] = []
  let current = ''
  let inQuotes = false
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]
    if (ch === '"') {
      inQuotes = !inQuotes
    } else if (ch === delimiter && !inQuotes) {
      result.push(current.trim())
      current = ''
    } else {
      current += ch
    }
  }
  result.push(current.trim())
  return result
}

export function importarLiquidacion(
  db: Database.Database,
  nombre: string,
  archivo: string,
  rows: ParsedRow[]
): number {
  const pedidos = rows.filter(r => r.tipo === 'pedido')
  const totalIngresos = pedidos.reduce((a, r) => a + r.cargos, 0)
  const totalTarifas = rows.reduce((a, r) => a + r.tarifa_amazon + r.otros_ajustes, 0)
  const totalNeto = rows.reduce((a, r) => a + r.total, 0)
  const fechas = rows.map(r => r.fecha).filter(Boolean).sort()
  const fechaInicio = fechas[0] || ''
  const fechaFin = fechas[fechas.length - 1] || ''
  const now = new Date().toISOString().slice(0, 10)

  const insertLiq = db.prepare(`
    INSERT INTO liquidaciones (nombre, archivo, fecha_subida, fecha_inicio, fecha_fin, total_ingresos, total_tarifas, total_neto, num_pedidos)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `)
  const result = insertLiq.run(nombre, archivo, now, fechaInicio, fechaFin, totalIngresos, totalTarifas, totalNeto, pedidos.length)
  const liqId = result.lastInsertRowid as number

  const insertTx = db.prepare(`
    INSERT INTO transacciones (liquidacion_id, fecha, tipo, order_id, producto_texto, categoria, cargos, descuento_promo, tarifa_amazon, otros_ajustes, total)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `)

  const insertMany = db.transaction((txRows: ParsedRow[]) => {
    for (const r of txRows) {
      insertTx.run(liqId, r.fecha, r.tipo, r.order_id, r.producto_texto, r.categoria, r.cargos, r.descuento_promo, r.tarifa_amazon, r.otros_ajustes, r.total)
    }
  })
  insertMany(rows)

  return liqId
}
