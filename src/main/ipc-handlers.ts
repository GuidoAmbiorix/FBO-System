import { ipcMain, dialog } from 'electron'
import { readFileSync } from 'fs'
import Database from 'better-sqlite3'
import { parseAmazonCSV, importarLiquidacion } from './csv-import'
import { costoEnvioINPOSDOM } from './inposdom'
import * as spApi from './api/sp-api'
import * as keepa from './api/keepa'

const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6)

function envioUSDFromProducto(p: Record<string, unknown>, tasa: number): number {
  const envioManual = p.envio_manual_dop as number
  if (envioManual > 0) return tasa > 0 ? envioManual / tasa : 0
  const pesoKg = p.peso_kg as number
  if (pesoKg > 0) {
    const { costoDOP } = costoEnvioINPOSDOM(pesoKg, (p.region as string) || 'america')
    return tasa > 0 ? costoDOP / tasa : 0
  }
  return 0
}

export function registerHandlers(db: Database.Database): void {
  // CONFIG
  ipcMain.handle('config:get', () => {
    const rows = db.prepare('SELECT clave, valor FROM config').all() as { clave: string; valor: string }[]
    return Object.fromEntries(rows.map(r => [r.clave, r.valor]))
  })
  ipcMain.handle('config:set', (_e, updates: Record<string, string>) => {
    const stmt = db.prepare('INSERT OR REPLACE INTO config (clave, valor) VALUES (?, ?)')
    const tx = db.transaction(() => {
      for (const [k, v] of Object.entries(updates)) stmt.run(k, v)
    })
    tx()
    return true
  })

  // LIQUIDACIONES
  ipcMain.handle('liquidaciones:list', () => {
    return db.prepare('SELECT * FROM liquidaciones ORDER BY fecha_subida DESC').all()
  })
  ipcMain.handle('liquidaciones:get', (_e, id: number) => {
    return db.prepare('SELECT * FROM liquidaciones WHERE id = ?').get(id)
  })
  ipcMain.handle('liquidaciones:transacciones', (_e, id: number) => {
    return db.prepare('SELECT * FROM transacciones WHERE liquidacion_id = ? ORDER BY fecha DESC').all(id)
  })
  ipcMain.handle('liquidaciones:import', (_e, csvContent: string, nombre: string, archivo: string) => {
    const rows = parseAmazonCSV(csvContent)
    const id = importarLiquidacion(db, nombre, archivo, rows)
    return { id, count: rows.length }
  })
  ipcMain.handle('liquidaciones:delete', (_e, id: number) => {
    db.prepare('DELETE FROM liquidaciones WHERE id = ?').run(id)
    return true
  })

  // DIALOG
  ipcMain.handle('dialog:openFile', async (_e, filters: Electron.FileFilter[]) => {
    const result = await dialog.showOpenDialog({ properties: ['openFile'], filters })
    if (result.canceled || !result.filePaths.length) return null
    const filePath = result.filePaths[0]
    const content = readFileSync(filePath, 'utf-8')
    const name = filePath.split(/[/\\]/).pop() || 'archivo'
    return { content, name, path: filePath }
  })

  // PRODUCTOS
  ipcMain.handle('productos:list', () => {
    return db.prepare('SELECT * FROM productos ORDER BY creado_en DESC').all()
  })
  ipcMain.handle('productos:create', (_e, p: Record<string, unknown>) => {
    const id = uid()
    const now = new Date().toISOString().slice(0, 10)
    db.prepare(`
      INSERT INTO productos (id, nombre, alias, codigos, unidades, costo_dop, peso_kg, region, etiqueta_usd, envio_manual_dop, precio_venta_usd, desc_amazon_usd, estado, fecha_cierre, lote_desde_fecha, creado_en)
      VALUES (@id, @nombre, @alias, @codigos, @unidades, @costo_dop, @peso_kg, @region, @etiqueta_usd, @envio_manual_dop, @precio_venta_usd, @desc_amazon_usd, @estado, @fecha_cierre, @lote_desde_fecha, @creado_en)
    `).run({ id, creado_en: now, estado: 'abierto', fecha_cierre: '', lote_desde_fecha: now, alias: '', codigos: '', envio_manual_dop: 0, ...p })
    return id
  })

  ipcMain.handle('productos:nuevo-lote', (_e, id: string, unidades: number, notas: string) => {
    const now = new Date().toISOString().slice(0, 10)
    db.prepare(`
      UPDATE productos SET estado = 'abierto', unidades = ?, lote_desde_fecha = ?, fecha_cierre = '', notas = ? WHERE id = ?
    `).run(unidades, now, notas, id)
    return true
  })
  ipcMain.handle('productos:update', (_e, id: string, p: Record<string, unknown>) => {
    const fields = Object.keys(p).map(k => `${k} = @${k}`).join(', ')
    db.prepare(`UPDATE productos SET ${fields} WHERE id = @id`).run({ ...p, id })
    return true
  })
  ipcMain.handle('productos:delete', (_e, id: string) => {
    db.prepare('DELETE FROM productos WHERE id = ?').run(id)
    return true
  })

  // VENTAS
  ipcMain.handle('ventas:list', () => {
    return db.prepare('SELECT * FROM ventas ORDER BY fecha DESC, creado_en DESC').all()
  })
  ipcMain.handle('ventas:create', (_e, v: Record<string, unknown>) => {
    const id = uid()
    const now = new Date().toISOString().slice(0, 10)
    db.prepare(`
      INSERT OR IGNORE INTO ventas (id, producto_id, producto_nombre, order_id, unidades, fecha, origen, archivo, importacion_id, creado_en)
      VALUES (@id, @producto_id, @producto_nombre, @order_id, @unidades, @fecha, @origen, @archivo, @importacion_id, @creado_en)
    `).run({ id, creado_en: now, origen: 'manual', archivo: '', importacion_id: '', ...v })
    return id
  })
  ipcMain.handle('ventas:delete', (_e, id: string) => {
    db.prepare('DELETE FROM ventas WHERE id = ?').run(id)
    return true
  })

  // DEVOLUCIONES
  ipcMain.handle('devoluciones:list', () => {
    return db.prepare('SELECT * FROM devoluciones ORDER BY fecha DESC').all()
  })
  ipcMain.handle('devoluciones:create', (_e, d: Record<string, unknown>) => {
    const id = uid()
    db.prepare('INSERT INTO devoluciones (id, producto_id, monto_usd, fecha, nota) VALUES (@id, @producto_id, @monto_usd, @fecha, @nota)').run({ id, nota: '', ...d })
    return id
  })
  ipcMain.handle('devoluciones:delete', (_e, id: string) => {
    db.prepare('DELETE FROM devoluciones WHERE id = ?').run(id)
    return true
  })

  // GASTOS
  ipcMain.handle('gastos:list', () => {
    return db.prepare('SELECT * FROM gastos ORDER BY fecha DESC').all()
  })
  ipcMain.handle('gastos:create', (_e, g: Record<string, unknown>) => {
    const id = uid()
    db.prepare(`
      INSERT INTO gastos (id, categoria, descripcion, monto, moneda, envio_dop, etiqueta_usd, fecha)
      VALUES (@id, @categoria, @descripcion, @monto, @moneda, @envio_dop, @etiqueta_usd, @fecha)
    `).run({ id, descripcion: '', envio_dop: 0, etiqueta_usd: 0, moneda: 'USD', ...g })
    return id
  })
  ipcMain.handle('gastos:update', (_e, id: string, g: Record<string, unknown>) => {
    const fields = Object.keys(g).map(k => `${k} = @${k}`).join(', ')
    db.prepare(`UPDATE gastos SET ${fields} WHERE id = @id`).run({ ...g, id })
    return true
  })
  ipcMain.handle('gastos:delete', (_e, id: string) => {
    db.prepare('DELETE FROM gastos WHERE id = ?').run(id)
    return true
  })

  // RETIROS
  ipcMain.handle('retiros:list', () => {
    return db.prepare('SELECT * FROM retiros ORDER BY fecha DESC').all()
  })
  ipcMain.handle('retiros:create', (_e, r: Record<string, unknown>) => {
    const id = uid()
    db.prepare('INSERT INTO retiros (id, monto_usd, fecha, nota, producto_id) VALUES (@id, @monto_usd, @fecha, @nota, @producto_id)').run({ id, nota: '', producto_id: '', ...r })
    return id
  })
  ipcMain.handle('retiros:delete', (_e, id: string) => {
    db.prepare('DELETE FROM retiros WHERE id = ?').run(id)
    return true
  })
  ipcMain.handle('retiros:suma-por-producto', () => {
    const rows = db.prepare('SELECT producto_id, SUM(monto_usd) as total FROM retiros WHERE producto_id != \'\' GROUP BY producto_id').all() as { producto_id: string; total: number }[]
    const map: Record<string, number> = {}
    for (const r of rows) map[r.producto_id] = r.total
    return map
  })

  // ANALYTICS
  ipcMain.handle('analytics:ventas-por-dia', (_e, dias = 30) => {
    return db.prepare(`
      SELECT fecha, SUM(total) as total_dia, COUNT(*) as num_tx
      FROM transacciones
      WHERE tipo = 'pedido'
      GROUP BY fecha
      ORDER BY fecha ASC
      LIMIT ?
    `).all(dias)
  })

  ipcMain.handle('analytics:ingresos-por-producto', () => {
    return db.prepare(`
      SELECT
        producto_texto,
        SUM(CASE WHEN tipo='pedido' THEN total ELSE 0 END) as ingresos,
        COUNT(CASE WHEN tipo='pedido' THEN 1 END) as num_pedidos,
        SUM(CASE WHEN tipo='pedido' THEN cargos ELSE 0 END) as cargos_brutos,
        SUM(CASE WHEN tipo='pedido' THEN tarifa_amazon ELSE 0 END) as tarifas
      FROM transacciones
      WHERE producto_texto IS NOT NULL AND producto_texto != ''
      GROUP BY producto_texto
      ORDER BY ingresos DESC
      LIMIT 8
    `).all()
  })

  ipcMain.handle('analytics:stock-por-producto', () => {
    const productos = db.prepare('SELECT * FROM productos').all() as Record<string, unknown>[]
    const result = productos.map((p) => {
      const aliases = [p.nombre as string, ...((p.alias as string) || '').split(',').map((a: string) => a.trim())].filter(Boolean)
      const desdeDate = (p.lote_desde_fecha as string) || ''
      let vendidas = 0
      let primerVenta: string | null = null
      if (aliases.length > 0) {
        const likeConditions = aliases.map(() => 'LOWER(producto_texto) LIKE ?').join(' OR ')
        const fechaCond = desdeDate ? ` AND fecha >= '${desdeDate}'` : ''
        const params = aliases.map((a: string) => `%${a.toLowerCase()}%`)
        const row = db.prepare(`SELECT COUNT(*) as n FROM transacciones WHERE tipo='pedido'${fechaCond} AND (${likeConditions})`).get(...params) as { n: number } | undefined
        vendidas = row?.n || 0
        const primerRow = db.prepare(`SELECT MIN(fecha) as f FROM transacciones WHERE tipo='pedido'${fechaCond} AND (${likeConditions})`).get(...params) as { f: string | null } | undefined
        primerVenta = primerRow?.f || null
      }
      return { ...p, vendidas_tx: vendidas, primera_venta: primerVenta }
    })
    return result
  })

  ipcMain.handle('analytics:ganancia-por-producto', () => {
    const config = db.prepare('SELECT clave, valor FROM config').all() as { clave: string; valor: string }[]
    const cfg = Object.fromEntries(config.map(r => [r.clave, r.valor]))
    const tasa = parseFloat(cfg.tasa_usd_dop || '60')

    const productos = db.prepare('SELECT * FROM productos').all() as Record<string, unknown>[]

    return productos.map(p => {
      const aliases = [p.nombre as string, ...((p.alias as string) || '').split(',').map((a: string) => a.trim())].filter(Boolean)
      const desdeDate = (p.lote_desde_fecha as string) || ''

      let ingresosReales = 0
      let numPedidos = 0

      if (aliases.length > 0) {
        const likeConditions = aliases.map(() => 'LOWER(producto_texto) LIKE ?').join(' OR ')
        const fechaCond = desdeDate ? ` AND fecha >= '${desdeDate}'` : ''
        const params = aliases.map((a: string) => `%${a.toLowerCase()}%`)
        const row = db.prepare(
          `SELECT SUM(CASE WHEN tipo='pedido' THEN total ELSE 0 END) as ingresos, COUNT(CASE WHEN tipo='pedido' THEN 1 END) as pedidos FROM transacciones WHERE (${likeConditions})${fechaCond}`
        ).get(...params) as { ingresos: number | null; pedidos: number } | undefined
        ingresosReales = row?.ingresos || 0
        numPedidos = row?.pedidos || 0
      }

      const unidades = p.unidades as number
      const costoProdUSD = tasa > 0 ? (p.costo_dop as number) / tasa : 0
      const envioUSD = envioUSDFromProducto(p, tasa)
      // costo_dop y envio_manual_dop son TOTALES — sumar directo
      const inversionUSD = costoProdUSD + envioUSD + (p.etiqueta_usd as number)
      const gananciaReal = ingresosReales - inversionUSD
      const roiPct = inversionUSD > 0 ? (gananciaReal / inversionUSD) * 100 : 0

      return {
        id: p.id,
        nombre: p.nombre,
        unidades,
        ingresos_reales: ingresosReales,
        num_pedidos: numPedidos,
        inversion_usd: inversionUSD,
        ganancia_real: gananciaReal,
        roi_pct: roiPct
      }
    })
  })

  ipcMain.handle('analytics:comparar-periodos', (_e, id1: number, id2: number) => {
    const get = (id: number) => db.prepare('SELECT * FROM liquidaciones WHERE id = ?').get(id)
    const getTx = (id: number) => db.prepare('SELECT * FROM transacciones WHERE liquidacion_id = ?').all(id)
    return {
      a: { liquidacion: get(id1), transacciones: getTx(id1) },
      b: { liquidacion: get(id2), transacciones: getTx(id2) }
    }
  })

  ipcMain.handle('export:pdf-data', (_e, liquidacionId: number) => {
    const liq = db.prepare('SELECT * FROM liquidaciones WHERE id = ?').get(liquidacionId)
    const txs = db.prepare('SELECT * FROM transacciones WHERE liquidacion_id = ? ORDER BY fecha DESC').all(liquidacionId)
    const cfg = db.prepare('SELECT clave, valor FROM config').all() as { clave: string; valor: string }[]
    const config = Object.fromEntries(cfg.map((r) => [r.clave, r.valor]))
    return { liquidacion: liq, transacciones: txs, config }
  })

  // DASHBOARD STATS
  ipcMain.handle('dashboard:stats', () => {
    const config = db.prepare('SELECT clave, valor FROM config').all() as { clave: string; valor: string }[]
    const cfg = Object.fromEntries(config.map(r => [r.clave, r.valor]))
    const tasa = parseFloat(cfg.tasa_usd_dop || '60')

    const productos = db.prepare('SELECT * FROM productos').all() as Record<string, number | string>[]
    const devoluciones = db.prepare('SELECT * FROM devoluciones').all() as Record<string, number>[]
    const gastos = db.prepare('SELECT * FROM gastos').all() as Record<string, number | string>[]
    const retiros = db.prepare('SELECT * FROM retiros').all() as Record<string, number>[]
    const liqStats = db.prepare('SELECT SUM(total_neto) as neto, SUM(total_tarifas) as tarifas, SUM(num_pedidos) as pedidos FROM liquidaciones').get() as Record<string, number>

    const totalRetirosUSD = retiros.reduce((a, r) => a + (r.monto_usd as number), 0)
    const totalDevUSD = devoluciones.reduce((a, d) => a + (d.monto_usd as number), 0)

    let totalGastosUSD = 0
    const gastosPorCat: Record<string, number> = {}
    for (const g of gastos) {
      let montoUSD = 0
      if (g.categoria === 'envio-fba') {
        montoUSD = (tasa > 0 ? (g.envio_dop as number) / tasa : 0) + (g.etiqueta_usd as number)
      } else {
        montoUSD = g.moneda === 'DOP' ? (tasa > 0 ? (g.monto as number) / tasa : 0) : (g.monto as number)
      }
      totalGastosUSD += montoUSD
      gastosPorCat[g.categoria as string] = (gastosPorCat[g.categoria as string] || 0) + montoUSD
    }
    const gastosPorCategoria = Object.entries(gastosPorCat).map(([categoria, total]) => ({ categoria, total }))

    let inversionTotal = 0
    for (const p of productos) {
      const costoProdUSD = tasa > 0 ? (p.costo_dop as number) / tasa : 0
      const envioUSD = envioUSDFromProducto(p as Record<string, unknown>, tasa)
      // costo_dop y envio_manual_dop son TOTALES (no por unidad) — sumar directo
      inversionTotal += costoProdUSD + envioUSD + (p.etiqueta_usd as number)
    }

    const totalVentasUnidadesTx = (db.prepare(`SELECT COUNT(*) as n FROM transacciones WHERE tipo='pedido'`).get() as { n: number }).n
    const netoLiquidaciones = liqStats?.neto || 0
    const gananciaEstimada = netoLiquidaciones - inversionTotal - totalGastosUSD - totalDevUSD

    return {
      inversionTotal,
      totalGastosUSD,
      totalDevUSD,
      totalRetirosUSD,
      netoLiquidaciones,
      gananciaEstimada,
      totalVentasUnidadesTx,
      numProductos: productos.length,
      numLiquidaciones: (db.prepare('SELECT COUNT(*) as n FROM liquidaciones').get() as { n: number }).n,
      gastosPorCategoria,
      config: cfg
    }
  })

  // ─── API CONFIG ───────────────────────────────────────────
  ipcMain.handle('api:get-config', () => {
    const rows = db.prepare("SELECT clave, valor FROM config WHERE clave LIKE 'api_%'").all() as { clave: string; valor: string }[]
    return Object.fromEntries(rows.map(r => [r.clave, r.valor]))
  })

  ipcMain.handle('api:set-config', (_e, updates: Record<string, string>) => {
    const stmt = db.prepare('INSERT OR REPLACE INTO config (clave, valor) VALUES (?, ?)')
    const tx = db.transaction(() => {
      for (const [k, v] of Object.entries(updates)) stmt.run(k, v)
    })
    tx()
    return true
  })

  // ─── SP-API ───────────────────────────────────────────────
  function getSPAPIConfig(): spApi.SPAPIConfig | null {
    const rows = db.prepare("SELECT clave, valor FROM config WHERE clave LIKE 'api_sp_%'").all() as { clave: string; valor: string }[]
    const cfg = Object.fromEntries(rows.map(r => [r.clave, r.valor]))
    if (!cfg.api_sp_client_id || !cfg.api_sp_client_secret || !cfg.api_sp_refresh_token) return null
    return {
      client_id: cfg.api_sp_client_id,
      client_secret: cfg.api_sp_client_secret,
      refresh_token: cfg.api_sp_refresh_token,
      marketplace_id: cfg.api_sp_marketplace_id || 'ATVPDKIKX0DER',
      region: cfg.api_sp_region || 'na'
    }
  }

  ipcMain.handle('api:sp-test', async () => {
    const cfg = getSPAPIConfig()
    if (!cfg) return { ok: false, message: 'SP-API credentials not configured' }
    return spApi.testConnection(cfg)
  })

  ipcMain.handle('api:sp-orders', async (_e, createdAfter: string) => {
    const cfg = getSPAPIConfig()
    if (!cfg) throw new Error('SP-API not configured')
    return spApi.getOrders(cfg, createdAfter)
  })

  ipcMain.handle('api:sp-inventory', async () => {
    const cfg = getSPAPIConfig()
    if (!cfg) throw new Error('SP-API not configured')
    return spApi.getInventorySummaries(cfg)
  })

  ipcMain.handle('api:sp-finances', async (_e, postedAfter: string) => {
    const cfg = getSPAPIConfig()
    if (!cfg) throw new Error('SP-API not configured')
    return spApi.getFinancialEvents(cfg, postedAfter)
  })

  ipcMain.handle('api:sp-fees', async (_e, asin: string, price: number) => {
    const cfg = getSPAPIConfig()
    if (!cfg) throw new Error('SP-API not configured')
    return spApi.getMyFeesEstimate(cfg, asin, price)
  })

  // ─── KEEPA ────────────────────────────────────────────────
  function getKeepaConfig(): keepa.KeepaConfig | null {
    const row = db.prepare("SELECT valor FROM config WHERE clave = 'api_keepa_key'").get() as { valor: string } | undefined
    if (!row?.valor) return null
    return { api_key: row.valor }
  }

  ipcMain.handle('api:keepa-test', async () => {
    const cfg = getKeepaConfig()
    if (!cfg) return { ok: false, message: 'Keepa API key not configured' }
    return keepa.testConnection(cfg)
  })

  ipcMain.handle('api:keepa-product', async (_e, asin: string, domain?: string) => {
    const cfg = getKeepaConfig()
    if (!cfg) throw new Error('Keepa not configured')
    return keepa.getProduct(cfg, asin, domain)
  })

  ipcMain.handle('api:keepa-search', async (_e, term: string, domain?: string) => {
    const cfg = getKeepaConfig()
    if (!cfg) throw new Error('Keepa not configured')
    return keepa.searchProducts(cfg, term, domain)
  })

  ipcMain.handle('api:keepa-tokens', async () => {
    const cfg = getKeepaConfig()
    if (!cfg) throw new Error('Keepa not configured')
    return keepa.getTokenStatus(cfg)
  })

  // ─── REEMBOLSOS ───────────────────────────────────────────
  ipcMain.handle('reembolsos:list', () => {
    return db.prepare('SELECT * FROM reembolsos ORDER BY fecha_limite ASC').all()
  })

  ipcMain.handle('reembolsos:create', (_e, r: Record<string, unknown>) => {
    const id = uid()
    const now = new Date().toISOString().slice(0, 10)
    // Calculate deadline based on type
    const fechaIncidente = r.fecha_incidente as string
    const tipo = r.tipo as string
    let diasLimite = 18 * 30 // 18 months default (lost/damaged FBA)
    if (tipo === 'devolucion_no_reembolsada') diasLimite = 60
    if (tipo === 'cobro_incorrecto') diasLimite = 90
    const fechaLimite = r.fecha_limite as string || new Date(new Date(fechaIncidente).getTime() + diasLimite * 86400000).toISOString().slice(0, 10)
    db.prepare(`
      INSERT INTO reembolsos (id, producto_id, producto_nombre, tipo, unidades, monto_estimado_usd, monto_recibido_usd, fecha_incidente, fecha_limite, estado, notas, creado_en)
      VALUES (@id, @producto_id, @producto_nombre, @tipo, @unidades, @monto_estimado_usd, @monto_recibido_usd, @fecha_incidente, @fecha_limite, @estado, @notas, @creado_en)
    `).run({
      id, creado_en: now, estado: 'pendiente', monto_recibido_usd: 0, notas: '',
      producto_id: null, producto_nombre: '', ...r, fecha_limite: fechaLimite
    })
    return id
  })

  ipcMain.handle('reembolsos:update', (_e, id: string, r: Record<string, unknown>) => {
    const fields = Object.keys(r).map(k => `${k} = @${k}`).join(', ')
    db.prepare(`UPDATE reembolsos SET ${fields} WHERE id = @id`).run({ ...r, id })
    return true
  })

  ipcMain.handle('reembolsos:delete', (_e, id: string) => {
    db.prepare('DELETE FROM reembolsos WHERE id = ?').run(id)
    return true
  })

  ipcMain.handle('reembolsos:stats', () => {
    const all = db.prepare('SELECT * FROM reembolsos').all() as Record<string, number | string>[]
    const hoy = new Date().toISOString().slice(0, 10)
    const en30dias = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10)
    const pendientes = all.filter(r => r.estado === 'pendiente')
    const proximosAVencer = pendientes.filter(r => (r.fecha_limite as string) <= en30dias)
    const vencidos = pendientes.filter(r => (r.fecha_limite as string) < hoy)
    const totalEstimado = pendientes.reduce((a, r) => a + (r.monto_estimado_usd as number), 0)
    const totalRecibido = all.filter(r => r.estado === 'recibido').reduce((a, r) => a + (r.monto_recibido_usd as number), 0)
    return { total: all.length, pendientes: pendientes.length, proximosAVencer: proximosAVencer.length, vencidos: vencidos.length, totalEstimado, totalRecibido }
  })

  // ─── CORTES (historial de lotes) ──────────────────────────
  ipcMain.handle('cortes:list', () => {
    return db.prepare('SELECT * FROM cortes ORDER BY fecha DESC').all()
  })

  ipcMain.handle('cortes:crear', (_e, productoId: string) => {
    const config = db.prepare('SELECT clave, valor FROM config').all() as { clave: string; valor: string }[]
    const cfg = Object.fromEntries(config.map(r => [r.clave, r.valor]))
    const tasa = parseFloat(cfg.tasa_usd_dop || '60')
    const pRetiro = parseFloat(cfg.reparto_retiro || '40') / 100
    const pReinv = parseFloat(cfg.reparto_reinv || '40') / 100
    const pReserva = parseFloat(cfg.reparto_reserva || '20') / 100

    const p = db.prepare('SELECT * FROM productos WHERE id = ?').get(productoId) as Record<string, unknown> | undefined
    if (!p) return { ok: false, message: 'Producto no encontrado' }

    // Count vendidas via transacciones alias-matching, scoped to current lote
    const aliases = [p.nombre as string, ...((p.alias as string) || '').split(',').map((a: string) => a.trim())].filter(Boolean)
    const desdeDate = (p.lote_desde_fecha as string) || ''
    let vendidas = 0
    let ingresosReales = 0
    if (aliases.length > 0) {
      const likeConditions = aliases.map(() => 'LOWER(producto_texto) LIKE ?').join(' OR ')
      const fechaCond = desdeDate ? ` AND fecha >= '${desdeDate}'` : ''
      const params = aliases.map((a: string) => `%${a.toLowerCase()}%`)
      const row = db.prepare(`SELECT COUNT(*) as n, SUM(CASE WHEN tipo='pedido' THEN total ELSE 0 END) as ingresos FROM transacciones WHERE tipo='pedido'${fechaCond} AND (${likeConditions})`).get(...params) as { n: number; ingresos: number | null }
      vendidas = row?.n || 0
      ingresosReales = row?.ingresos || 0
    }

    const unidades = p.unidades as number
    if (vendidas < unidades) return { ok: false, message: `Stock incompleto: ${vendidas}/${unidades} vendidas` }

    // Calc inversion
    const costoProdUSD = tasa > 0 ? (p.costo_dop as number) / tasa : 0
    const envioUSD = envioUSDFromProducto(p, tasa)
    const inversionUSD = costoProdUSD + envioUSD + (p.etiqueta_usd as number)

    const gananciaUSD = ingresosReales - inversionUSD
    const montoRetiro = gananciaUSD * pRetiro
    const montoReinv = gananciaUSD * pReinv
    const montoReserva = gananciaUSD * pReserva

    const id = uid()
    const now = new Date().toISOString().slice(0, 10)

    const tx = db.transaction(() => {
      // Insert corte
      db.prepare(`
        INSERT INTO cortes (id, producto_id, producto_nombre, fecha, unidades, vendidas, ingresos_usd, inversion_usd, ganancia_usd, monto_retiro_usd, monto_reinv_usd, monto_reserva_usd, notas, creado_en)
        VALUES (@id, @producto_id, @producto_nombre, @fecha, @unidades, @vendidas, @ingresos_usd, @inversion_usd, @ganancia_usd, @monto_retiro_usd, @monto_reinv_usd, @monto_reserva_usd, @notas, @creado_en)
      `).run({
        id,
        producto_id: productoId,
        producto_nombre: p.nombre as string,
        fecha: now,
        unidades,
        vendidas,
        ingresos_usd: ingresosReales,
        inversion_usd: inversionUSD,
        ganancia_usd: gananciaUSD,
        monto_retiro_usd: montoRetiro,
        monto_reinv_usd: montoReinv,
        monto_reserva_usd: montoReserva,
        notas: '',
        creado_en: now
      })

      // Insert retiro linked to product
      const retiroId = uid()
      db.prepare('INSERT INTO retiros (id, monto_usd, fecha, nota, producto_id) VALUES (@id, @monto_usd, @fecha, @nota, @producto_id)').run({
        id: retiroId,
        monto_usd: montoRetiro,
        fecha: now,
        nota: `Corte de lote — ${p.nombre as string}`,
        producto_id: productoId
      })

      // Close the lote
      db.prepare("UPDATE productos SET estado = 'cerrado', fecha_cierre = ? WHERE id = ?").run(now, productoId)
    })

    tx()
    return {
      ok: true,
      corteId: id,
      gananciaUSD,
      montoRetiro,
      montoReinv,
      montoReserva
    }
  })

  // ─── CAPITAL EN RIESGO ────────────────────────────────────
  ipcMain.handle('analytics:capital-riesgo', () => {
    const config = db.prepare('SELECT clave, valor FROM config').all() as { clave: string; valor: string }[]
    const cfg = Object.fromEntries(config.map(r => [r.clave, r.valor]))
    const tasa = parseFloat(cfg.tasa_usd_dop || '60')
    const productos = db.prepare("SELECT * FROM productos WHERE estado = 'abierto'").all() as Record<string, number | string>[]

    const capitalPorProducto = productos.map(p => {
      const aliases = [p.nombre as string, ...((p.alias as string) || '').split(',').map((a: string) => a.trim())].filter(Boolean)
      const desdeDate = (p.lote_desde_fecha as string) || ''
      let vendidas = 0
      if (aliases.length > 0) {
        const likeConditions = aliases.map(() => 'LOWER(producto_texto) LIKE ?').join(' OR ')
        const fechaCond = desdeDate ? ` AND fecha >= '${desdeDate}'` : ''
        const params = aliases.map((a: string) => `%${a.toLowerCase()}%`)
        const row = db.prepare(`SELECT COUNT(*) as n FROM transacciones WHERE tipo='pedido'${fechaCond} AND (${likeConditions})`).get(...params) as { n: number }
        vendidas = row?.n || 0
      }
      const restantes = Math.max((p.unidades as number) - vendidas, 0)
      const costoProdUSD = tasa > 0 ? (p.costo_dop as number) / tasa : 0
      const envioUSD = envioUSDFromProducto(p as Record<string, unknown>, tasa)
      const invTotal = costoProdUSD + envioUSD + (p.etiqueta_usd as number)
      const invUnit = (p.unidades as number) > 0 ? invTotal / (p.unidades as number) : 0
      const capitalFrozen = invUnit * restantes
      return { nombre: p.nombre, restantes, invUnit, capitalFrozen }
    })

    const totalCapitalFrozen = capitalPorProducto.reduce((a, p) => a + p.capitalFrozen, 0)
    return { totalCapitalFrozen, porProducto: capitalPorProducto }
  })
}
