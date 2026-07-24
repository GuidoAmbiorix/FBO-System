/**
 * Seed script: inserts comprehensive test data into the FBO-System SQLite DB.
 * Run from project root: node tools/seed-test-data.js
 *
 * This populates: productos, ventas, devoluciones, gastos, retiros, reembolsos
 * (liquidaciones + transacciones come from CSV imports via the app UI)
 */

const Database = require('better-sqlite3')
const { join } = require('path')
const { existsSync } = require('fs')

// Locate DB - in dev mode it's inside node_modules/electron/dist/data/
const projectRoot = process.cwd()
// Try dev location first, then portable location
const candidates = [
  join(projectRoot, 'node_modules', 'electron', 'dist', 'data', 'queren.db'),
  join(projectRoot, 'data', 'queren.db'),
]
const dbPath = candidates.find(p => existsSync(p))
if (!dbPath) {
  console.error('DB not found in any of these locations:')
  candidates.forEach(p => console.error('  -', p))
  console.error('Run the app at least once first to create the database.')
  process.exit(1)
}


const db = new Database(dbPath)
db.pragma('journal_mode = WAL')
db.pragma('foreign_keys = ON')

const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6)
const today = '2026-07-23'

console.log('Connected to DB:', dbPath)

// ─── PRODUCTOS (8 products) ──────────────────────────────────────
const productos = [
  {
    id: 'prod_lactoval', nombre: 'Lactoval Feminine Wash', alias: 'Lactoval Jabon intimo,Lactoval Jabon',
    codigos: 'B09LCTV001', unidades: 30, costo_dop: 18000, peso_kg: 8.5, region: 'america',
    etiqueta_usd: 15.00, envio_manual_dop: 0, precio_venta_usd: 33.93, desc_amazon_usd: 11.40,
    estado: 'abierto', fecha_cierre: '', lote_desde_fecha: '2026-06-01', stock_alerta: 5, notas: 'Best seller - lote junio 2026'
  },
  {
    id: 'prod_iberdo', nombre: 'Iberdo Crema Intima', alias: 'Iberdo Crema',
    codigos: 'B09IBRD002', unidades: 20, costo_dop: 14000, peso_kg: 4.2, region: 'america',
    etiqueta_usd: 10.00, envio_manual_dop: 0, precio_venta_usd: 28.50, desc_amazon_usd: 9.85,
    estado: 'abierto', fecha_cierre: '', lote_desde_fecha: '2026-06-01', stock_alerta: 5, notas: ''
  },
  {
    id: 'prod_procicar', nombre: 'Procicar Gel Cicatrizante', alias: 'Procicar Gel',
    codigos: 'B09PRCC003', unidades: 15, costo_dop: 12000, peso_kg: 3.0, region: 'america',
    etiqueta_usd: 8.00, envio_manual_dop: 0, precio_venta_usd: 42.00, desc_amazon_usd: 14.10,
    estado: 'abierto', fecha_cierre: '', lote_desde_fecha: '2026-06-15', stock_alerta: 3, notas: 'Margen alto'
  },
  {
    id: 'prod_thrombocid', nombre: 'Thrombocid Forte Gel', alias: 'Thrombocid Forte,Thrombocid',
    codigos: 'B09THRB004', unidades: 18, costo_dop: 16200, peso_kg: 5.5, region: 'europa',
    etiqueta_usd: 12.00, envio_manual_dop: 0, precio_venta_usd: 38.75, desc_amazon_usd: 13.20,
    estado: 'abierto', fecha_cierre: '', lote_desde_fecha: '2026-06-01', stock_alerta: 4, notas: 'Importado de Espana'
  },
  {
    id: 'prod_betapirox', nombre: 'Betapirox Shampoo Anticaspa', alias: 'Betapirox Shampoo',
    codigos: 'B09BTPX005', unidades: 25, costo_dop: 10000, peso_kg: 7.0, region: 'america',
    etiqueta_usd: 12.50, envio_manual_dop: 0, precio_venta_usd: 25.99, desc_amazon_usd: 8.95,
    estado: 'abierto', fecha_cierre: '', lote_desde_fecha: '2026-06-01', stock_alerta: 5, notas: ''
  },
  {
    id: 'prod_infaderm', nombre: 'Infaderm Crema Bebe', alias: 'Infaderm Crema',
    codigos: 'B09INFD006', unidades: 12, costo_dop: 7200, peso_kg: 2.8, region: 'america',
    etiqueta_usd: 6.00, envio_manual_dop: 0, precio_venta_usd: 19.99, desc_amazon_usd: 7.20,
    estado: 'abierto', fecha_cierre: '', lote_desde_fecha: '2026-06-01', stock_alerta: 3, notas: 'Producto sensible - revisar expiracion'
  },
  {
    id: 'prod_medihealth', nombre: 'Medihealth Shampoo Ketoconazol', alias: 'Medihealth Shampoo',
    codigos: 'B09MDHL007', unidades: 20, costo_dop: 11000, peso_kg: 5.8, region: 'america',
    etiqueta_usd: 11.00, envio_manual_dop: 0, precio_venta_usd: 31.50, desc_amazon_usd: 10.80,
    estado: 'abierto', fecha_cierre: '', lote_desde_fecha: '2026-06-01', stock_alerta: 4, notas: ''
  },
  {
    id: 'prod_oldlactoval', nombre: 'Lactoval Feminine Wash (Lote May)', alias: 'Lactoval',
    codigos: 'B09LCTV001', unidades: 20, costo_dop: 12000, peso_kg: 6.0, region: 'america',
    etiqueta_usd: 10.00, envio_manual_dop: 4500, precio_venta_usd: 33.93, desc_amazon_usd: 11.40,
    estado: 'cerrado', fecha_cierre: '2026-05-30', lote_desde_fecha: '2026-04-01', stock_alerta: 5, notas: 'Lote anterior - cerrado'
  }
]

const insertProd = db.prepare(`
  INSERT OR REPLACE INTO productos (id, nombre, alias, codigos, unidades, costo_dop, peso_kg, region,
    etiqueta_usd, envio_manual_dop, precio_venta_usd, desc_amazon_usd, estado, fecha_cierre,
    lote_desde_fecha, stock_alerta, notas, creado_en)
  VALUES (@id, @nombre, @alias, @codigos, @unidades, @costo_dop, @peso_kg, @region,
    @etiqueta_usd, @envio_manual_dop, @precio_venta_usd, @desc_amazon_usd, @estado, @fecha_cierre,
    @lote_desde_fecha, @stock_alerta, @notas, @creado_en)
`)

const insertProds = db.transaction(() => {
  for (const p of productos) {
    insertProd.run({ ...p, creado_en: '2026-06-01' })
  }
})
insertProds()
console.log(`Inserted ${productos.length} productos`)

// ─── VENTAS (18 records) ─────────────────────────────────────────
const ventas = [
  // Manual sales
  { producto_id: 'prod_lactoval', producto_nombre: 'Lactoval Feminine Wash', order_id: '112-0241169-5289053', unidades: 1, fecha: '2026-07-07', origen: 'manual' },
  { producto_id: 'prod_lactoval', producto_nombre: 'Lactoval Feminine Wash', order_id: '112-7734521-8823456', unidades: 1, fecha: '2026-07-07', origen: 'manual' },
  { producto_id: 'prod_iberdo', producto_nombre: 'Iberdo Crema Intima', order_id: '112-9928374-1123789', unidades: 1, fecha: '2026-07-07', origen: 'manual' },
  { producto_id: 'prod_procicar', producto_nombre: 'Procicar Gel Cicatrizante', order_id: '112-5567823-4490122', unidades: 1, fecha: '2026-07-08', origen: 'manual' },
  { producto_id: 'prod_thrombocid', producto_nombre: 'Thrombocid Forte Gel', order_id: '112-3341256-7781234', unidades: 1, fecha: '2026-07-08', origen: 'manual' },
  { producto_id: 'prod_betapirox', producto_nombre: 'Betapirox Shampoo Anticaspa', order_id: '112-6654321-9987654', unidades: 1, fecha: '2026-07-08', origen: 'manual' },
  { producto_id: 'prod_infaderm', producto_nombre: 'Infaderm Crema Bebe', order_id: '112-1122334-5566778', unidades: 1, fecha: '2026-07-09', origen: 'manual' },
  { producto_id: 'prod_medihealth', producto_nombre: 'Medihealth Shampoo Ketoconazol', order_id: '112-3344556-7788990', unidades: 1, fecha: '2026-07-09', origen: 'manual' },
  { producto_id: 'prod_lactoval', producto_nombre: 'Lactoval Feminine Wash', order_id: '112-2233445-6677889', unidades: 1, fecha: '2026-07-09', origen: 'manual' },
  { producto_id: 'prod_procicar', producto_nombre: 'Procicar Gel Cicatrizante', order_id: '112-5566778-9900112', unidades: 1, fecha: '2026-07-09', origen: 'manual' },
  // CSV-origin sales
  { producto_id: 'prod_lactoval', producto_nombre: 'Lactoval Feminine Wash', order_id: '112-7788990-1122334', unidades: 1, fecha: '2026-07-10', origen: 'csv' },
  { producto_id: 'prod_thrombocid', producto_nombre: 'Thrombocid Forte Gel', order_id: '112-6677889-0011223', unidades: 1, fecha: '2026-07-10', origen: 'csv' },
  { producto_id: 'prod_betapirox', producto_nombre: 'Betapirox Shampoo Anticaspa', order_id: '112-8899001-2233445', unidades: 1, fecha: '2026-07-10', origen: 'csv' },
  { producto_id: 'prod_iberdo', producto_nombre: 'Iberdo Crema Intima', order_id: '112-4455667-8899001', unidades: 1, fecha: '2026-07-09', origen: 'csv' },
  { producto_id: 'prod_lactoval', producto_nombre: 'Lactoval Feminine Wash', order_id: '112-1234567-8901234', unidades: 1, fecha: '2026-07-11', origen: 'csv' },
  { producto_id: 'prod_medihealth', producto_nombre: 'Medihealth Shampoo Ketoconazol', order_id: '112-5678901-2345678', unidades: 1, fecha: '2026-07-11', origen: 'csv' },
  // Earlier period sales
  { producto_id: 'prod_lactoval', producto_nombre: 'Lactoval Feminine Wash', order_id: '112-9001122-3344556', unidades: 1, fecha: '2026-06-23', origen: 'csv' },
  { producto_id: 'prod_procicar', producto_nombre: 'Procicar Gel Cicatrizante', order_id: '112-9223344-5566778', unidades: 1, fecha: '2026-06-24', origen: 'csv' },
]

const insertVenta = db.prepare(`
  INSERT OR IGNORE INTO ventas (id, producto_id, producto_nombre, order_id, unidades, fecha, origen, archivo, importacion_id, creado_en)
  VALUES (@id, @producto_id, @producto_nombre, @order_id, @unidades, @fecha, @origen, @archivo, @importacion_id, @creado_en)
`)

const insertVentas = db.transaction(() => {
  for (const v of ventas) {
    insertVenta.run({ id: uid(), creado_en: today, archivo: '', importacion_id: '', ...v })
  }
})
insertVentas()
console.log(`Inserted ${ventas.length} ventas`)

// ─── DEVOLUCIONES (6 records) ────────────────────────────────────
const devoluciones = [
  { producto_id: 'prod_lactoval', monto_usd: 33.93, fecha: '2026-07-05', nota: 'Cliente dice que no era lo esperado' },
  { producto_id: 'prod_thrombocid', monto_usd: 38.75, fecha: '2026-07-10', nota: 'Producto llego danado' },
  { producto_id: 'prod_betapirox', monto_usd: 25.99, fecha: '2026-06-28', nota: 'Devolucion automatica Amazon' },
  { producto_id: 'prod_iberdo', monto_usd: 28.50, fecha: '2026-07-12', nota: 'Producto equivocado enviado' },
  { producto_id: 'prod_procicar', monto_usd: 42.00, fecha: '2026-07-01', nota: '' },
  { producto_id: 'prod_infaderm', monto_usd: 19.99, fecha: '2026-07-15', nota: 'Cliente cambio de opinion' },
]

const insertDev = db.prepare('INSERT OR IGNORE INTO devoluciones (id, producto_id, monto_usd, fecha, nota) VALUES (@id, @producto_id, @monto_usd, @fecha, @nota)')
const insertDevs = db.transaction(() => {
  for (const d of devoluciones) {
    insertDev.run({ id: uid(), ...d })
  }
})
insertDevs()
console.log(`Inserted ${devoluciones.length} devoluciones`)

// ─── GASTOS (12 records) ─────────────────────────────────────────
const gastos = [
  // envio-fba (uses envio_dop + etiqueta_usd)
  { categoria: 'envio-fba', descripcion: 'Envio lote Lactoval junio', monto: 0, moneda: 'USD', envio_dop: 4200, etiqueta_usd: 15.00, fecha: '2026-06-05' },
  { categoria: 'envio-fba', descripcion: 'Envio lote Iberdo + Procicar', monto: 0, moneda: 'USD', envio_dop: 3800, etiqueta_usd: 18.00, fecha: '2026-06-10' },
  { categoria: 'envio-fba', descripcion: 'Envio Thrombocid desde Espana', monto: 0, moneda: 'USD', envio_dop: 6500, etiqueta_usd: 12.00, fecha: '2026-06-12' },
  // etiquetas
  { categoria: 'etiquetas', descripcion: 'Rollo etiquetas FNSKU x500', monto: 12.50, moneda: 'USD', envio_dop: 0, etiqueta_usd: 0, fecha: '2026-06-03' },
  { categoria: 'etiquetas', descripcion: 'Etiquetas de caja FBA', monto: 8.00, moneda: 'USD', envio_dop: 0, etiqueta_usd: 0, fecha: '2026-06-15' },
  // publicidad
  { categoria: 'publicidad', descripcion: 'Sponsored Products - Lactoval', monto: 85.00, moneda: 'USD', envio_dop: 0, etiqueta_usd: 0, fecha: '2026-07-01' },
  { categoria: 'publicidad', descripcion: 'Sponsored Brands - General', monto: 45.00, moneda: 'USD', envio_dop: 0, etiqueta_usd: 0, fecha: '2026-07-10' },
  // herramientas
  { categoria: 'herramientas', descripcion: 'Helium10 suscripcion mensual', monto: 79.00, moneda: 'USD', envio_dop: 0, etiqueta_usd: 0, fecha: '2026-07-01' },
  { categoria: 'herramientas', descripcion: 'Keepa API tokens', monto: 19.00, moneda: 'USD', envio_dop: 0, etiqueta_usd: 0, fecha: '2026-07-01' },
  // empaque
  { categoria: 'empaque', descripcion: 'Cajas de carton x50', monto: 1500, moneda: 'DOP', envio_dop: 0, etiqueta_usd: 0, fecha: '2026-06-08' },
  // legal
  { categoria: 'legal', descripcion: 'Registro marca IMPI', monto: 350.00, moneda: 'USD', envio_dop: 0, etiqueta_usd: 0, fecha: '2026-05-15' },
  // otro
  { categoria: 'otro', descripcion: 'Muestras de producto nuevas', monto: 2800, moneda: 'DOP', envio_dop: 0, etiqueta_usd: 0, fecha: '2026-07-05' },
]

const insertGasto = db.prepare(`
  INSERT OR IGNORE INTO gastos (id, categoria, descripcion, monto, moneda, envio_dop, etiqueta_usd, fecha)
  VALUES (@id, @categoria, @descripcion, @monto, @moneda, @envio_dop, @etiqueta_usd, @fecha)
`)
const insertGastos = db.transaction(() => {
  for (const g of gastos) {
    insertGasto.run({ id: uid(), ...g })
  }
})
insertGastos()
console.log(`Inserted ${gastos.length} gastos`)

// ─── RETIROS (5 records) ─────────────────────────────────────────
const retiros = [
  { monto_usd: 150.00, fecha: '2026-06-30', nota: 'Retiro quincenal junio', producto_id: '' },
  { monto_usd: 200.00, fecha: '2026-07-15', nota: 'Retiro quincenal julio', producto_id: '' },
  { monto_usd: 75.00, fecha: '2026-07-08', nota: 'Retiro parcial Lactoval', producto_id: 'prod_lactoval' },
  { monto_usd: 50.00, fecha: '2026-07-12', nota: 'Retiro emergencia', producto_id: '' },
  { monto_usd: 120.00, fecha: '2026-05-31', nota: 'Corte de lote - Lactoval Feminine Wash (Lote May)', producto_id: 'prod_oldlactoval' },
]

const insertRetiro = db.prepare('INSERT OR IGNORE INTO retiros (id, monto_usd, fecha, nota, producto_id) VALUES (@id, @monto_usd, @fecha, @nota, @producto_id)')
const insertRetiros = db.transaction(() => {
  for (const r of retiros) {
    insertRetiro.run({ id: uid(), ...r })
  }
})
insertRetiros()
console.log(`Inserted ${retiros.length} retiros`)

// ─── REEMBOLSOS (8 records) ──────────────────────────────────────
const reembolsos = [
  // pendiente - proximos a vencer (dentro de 30 dias)
  { producto_id: 'prod_lactoval', producto_nombre: 'Lactoval Feminine Wash', tipo: 'devolucion_no_reembolsada', unidades: 1, monto_estimado_usd: 33.93, monto_recibido_usd: 0, fecha_incidente: '2026-06-01', fecha_limite: '2026-07-31', estado: 'pendiente', notas: 'Cliente devolvio pero Amazon no reembolso al vendedor' },
  { producto_id: 'prod_betapirox', producto_nombre: 'Betapirox Shampoo Anticaspa', tipo: 'cobro_incorrecto', unidades: 2, monto_estimado_usd: 18.50, monto_recibido_usd: 0, fecha_incidente: '2026-05-15', fecha_limite: '2026-08-13', estado: 'pendiente', notas: 'Peso incorrecto cobrado en FBA fees' },
  // pendiente - vencidos
  { producto_id: 'prod_thrombocid', producto_nombre: 'Thrombocid Forte Gel', tipo: 'devolucion_no_reembolsada', unidades: 1, monto_estimado_usd: 38.75, monto_recibido_usd: 0, fecha_incidente: '2026-04-10', fecha_limite: '2026-06-09', estado: 'pendiente', notas: 'Ya vencido - verificar si aun aplica' },
  // pendiente - largo plazo
  { producto_id: 'prod_procicar', producto_nombre: 'Procicar Gel Cicatrizante', tipo: 'perdida_almacen', unidades: 3, monto_estimado_usd: 126.00, monto_recibido_usd: 0, fecha_incidente: '2026-07-01', fecha_limite: '2027-12-28', estado: 'pendiente', notas: 'Inventario perdido en FC - caso abierto' },
  { producto_id: 'prod_infaderm', producto_nombre: 'Infaderm Crema Bebe', tipo: 'dano_almacen', unidades: 2, monto_estimado_usd: 39.98, monto_recibido_usd: 0, fecha_incidente: '2026-06-20', fecha_limite: '2027-12-17', estado: 'pendiente', notas: 'Danado en almacen FBA' },
  // reclamado
  { producto_id: 'prod_iberdo', producto_nombre: 'Iberdo Crema Intima', tipo: 'perdida_almacen', unidades: 1, monto_estimado_usd: 28.50, monto_recibido_usd: 0, fecha_incidente: '2026-05-20', fecha_limite: '2027-11-16', estado: 'reclamado', notas: 'Caso #12345 abierto con Seller Support' },
  // recibido
  { producto_id: 'prod_medihealth', producto_nombre: 'Medihealth Shampoo Ketoconazol', tipo: 'cobro_incorrecto', unidades: 1, monto_estimado_usd: 15.00, monto_recibido_usd: 12.80, fecha_incidente: '2026-04-01', fecha_limite: '2026-06-30', estado: 'recibido', notas: 'Reembolso parcial recibido' },
  // rechazado
  { producto_id: 'prod_lactoval', producto_nombre: 'Lactoval Feminine Wash', tipo: 'otro', unidades: 1, monto_estimado_usd: 33.93, monto_recibido_usd: 0, fecha_incidente: '2026-03-15', fecha_limite: '2026-09-11', estado: 'rechazado', notas: 'Amazon rechazo el reclamo - fuera de politica' },
]

const insertReembolso = db.prepare(`
  INSERT OR IGNORE INTO reembolsos (id, producto_id, producto_nombre, tipo, unidades, monto_estimado_usd, monto_recibido_usd, fecha_incidente, fecha_limite, estado, notas, creado_en)
  VALUES (@id, @producto_id, @producto_nombre, @tipo, @unidades, @monto_estimado_usd, @monto_recibido_usd, @fecha_incidente, @fecha_limite, @estado, @notas, @creado_en)
`)
const insertReembolsos = db.transaction(() => {
  for (const r of reembolsos) {
    insertReembolso.run({ id: uid(), creado_en: today, ...r })
  }
})
insertReembolsos()
console.log(`Inserted ${reembolsos.length} reembolsos`)

// ─── CORTES (1 historical record for the closed lot) ─────────────
const cortes = [
  {
    id: uid(), producto_id: 'prod_oldlactoval', producto_nombre: 'Lactoval Feminine Wash (Lote May)',
    fecha: '2026-05-30', unidades: 20, vendidas: 20,
    ingresos_usd: 420.00, inversion_usd: 300.00, ganancia_usd: 120.00,
    monto_retiro_usd: 48.00, monto_reinv_usd: 48.00, monto_reserva_usd: 24.00,
    notas: 'Primer lote cerrado exitosamente', creado_en: '2026-05-30'
  }
]

const insertCorte = db.prepare(`
  INSERT OR IGNORE INTO cortes (id, producto_id, producto_nombre, fecha, unidades, vendidas,
    ingresos_usd, inversion_usd, ganancia_usd, monto_retiro_usd, monto_reinv_usd, monto_reserva_usd, notas, creado_en)
  VALUES (@id, @producto_id, @producto_nombre, @fecha, @unidades, @vendidas,
    @ingresos_usd, @inversion_usd, @ganancia_usd, @monto_retiro_usd, @monto_reinv_usd, @monto_reserva_usd, @notas, @creado_en)
`)
const insertCortes = db.transaction(() => {
  for (const c of cortes) {
    insertCorte.run(c)
  }
})
insertCortes()
console.log(`Inserted ${cortes.length} cortes`)

// ─── CONFIG updates ──────────────────────────────────────────────
db.prepare("INSERT OR REPLACE INTO config (clave, valor) VALUES ('tasa_usd_dop', '58.50')").run()
db.prepare("INSERT OR REPLACE INTO config (clave, valor) VALUES ('nombre_negocio', 'Queren FBA Store')").run()
db.prepare("INSERT OR REPLACE INTO config (clave, valor) VALUES ('reparto_retiro', '40')").run()
db.prepare("INSERT OR REPLACE INTO config (clave, valor) VALUES ('reparto_reinv', '40')").run()
db.prepare("INSERT OR REPLACE INTO config (clave, valor) VALUES ('reparto_reserva', '20')").run()
console.log('Updated config (tasa=58.50, negocio=Queren FBA Store)')

db.close()

console.log('\n=== SEED COMPLETE ===')
console.log('Data inserted:')
console.log(`  - ${productos.length} productos (7 abiertos + 1 cerrado)`)
console.log(`  - ${ventas.length} ventas`)
console.log(`  - ${devoluciones.length} devoluciones`)
console.log(`  - ${gastos.length} gastos (7 categorias)`)
console.log(`  - ${retiros.length} retiros`)
console.log(`  - ${reembolsos.length} reembolsos (5 tipos/estados)`)
console.log(`  - ${cortes.length} corte historico`)
console.log('\nNext steps:')
console.log('  1. Open the app')
console.log('  2. Import the 2 CSV files via Liquidaciones:')
console.log('     - "Transacciones durante el periodo de liquidacion 23_6_2026 - 7_7_2026.csv"')
console.log('     - "Transacciones durante el periodo de liquidacion 7_7_2026 - 14_7_2026.csv"')
console.log('  3. Check Dashboard, Productos, Ventas, Gastos, Retiros, Reembolsos, Lotes')
