import Database from 'better-sqlite3'
import { app } from 'electron'
import { join } from 'path'
import { mkdirSync } from 'fs'

export function initDB(): Database.Database {
  // Store DB next to the .exe so it travels with a USB drive
  const exeDir = join(app.getPath('exe'), '..')
  const dataDir = join(exeDir, 'data')
  mkdirSync(dataDir, { recursive: true })
  const dbPath = join(dataDir, 'queren.db')
  const db = new Database(dbPath)
  db.pragma('journal_mode = WAL')
  db.pragma('foreign_keys = ON')
  runMigrations(db)
  return db
}

function runMigrations(db: Database.Database): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS config (
      clave TEXT PRIMARY KEY,
      valor TEXT
    );

    CREATE TABLE IF NOT EXISTS productos (
      id TEXT PRIMARY KEY,
      nombre TEXT NOT NULL,
      alias TEXT DEFAULT '',
      codigos TEXT DEFAULT '',
      unidades INTEGER DEFAULT 0,
      costo_dop REAL DEFAULT 0,
      peso_kg REAL DEFAULT 0,
      region TEXT DEFAULT 'america',
      etiqueta_usd REAL DEFAULT 0,
      envio_manual_dop REAL DEFAULT 0,
      precio_venta_usd REAL DEFAULT 0,
      desc_amazon_usd REAL DEFAULT 0,
      estado TEXT DEFAULT 'abierto',
      fecha_cierre TEXT DEFAULT '',
      creado_en TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS liquidaciones (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nombre TEXT NOT NULL,
      archivo TEXT NOT NULL,
      fecha_subida TEXT NOT NULL,
      fecha_inicio TEXT,
      fecha_fin TEXT,
      total_ingresos REAL DEFAULT 0,
      total_tarifas REAL DEFAULT 0,
      total_neto REAL DEFAULT 0,
      num_pedidos INTEGER DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS transacciones (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      liquidacion_id INTEGER NOT NULL REFERENCES liquidaciones(id) ON DELETE CASCADE,
      fecha TEXT NOT NULL,
      tipo TEXT NOT NULL,
      order_id TEXT,
      producto_texto TEXT,
      producto_id TEXT REFERENCES productos(id),
      categoria TEXT DEFAULT '',
      cargos REAL DEFAULT 0,
      descuento_promo REAL DEFAULT 0,
      tarifa_amazon REAL DEFAULT 0,
      otros_ajustes REAL DEFAULT 0,
      total REAL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS ventas (
      id TEXT PRIMARY KEY,
      producto_id TEXT REFERENCES productos(id),
      producto_nombre TEXT,
      order_id TEXT UNIQUE,
      unidades INTEGER DEFAULT 1,
      fecha TEXT,
      origen TEXT DEFAULT 'manual',
      archivo TEXT DEFAULT '',
      importacion_id TEXT DEFAULT '',
      creado_en TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS devoluciones (
      id TEXT PRIMARY KEY,
      producto_id TEXT REFERENCES productos(id),
      monto_usd REAL DEFAULT 0,
      fecha TEXT NOT NULL,
      nota TEXT DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS gastos (
      id TEXT PRIMARY KEY,
      categoria TEXT NOT NULL,
      descripcion TEXT DEFAULT '',
      monto REAL DEFAULT 0,
      moneda TEXT DEFAULT 'USD',
      envio_dop REAL DEFAULT 0,
      etiqueta_usd REAL DEFAULT 0,
      fecha TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS retiros (
      id TEXT PRIMARY KEY,
      monto_usd REAL DEFAULT 0,
      fecha TEXT NOT NULL,
      nota TEXT DEFAULT ''
    );

    CREATE INDEX IF NOT EXISTS idx_transacciones_liquidacion ON transacciones(liquidacion_id);
    CREATE INDEX IF NOT EXISTS idx_transacciones_fecha ON transacciones(fecha);
    CREATE INDEX IF NOT EXISTS idx_ventas_producto ON ventas(producto_id);
    CREATE INDEX IF NOT EXISTS idx_ventas_order ON ventas(order_id);
  `)

  // Insert default config if not exists
  const insertConfig = db.prepare('INSERT OR IGNORE INTO config (clave, valor) VALUES (?, ?)')
  insertConfig.run('tasa_usd_dop', '60.00')
  insertConfig.run('nombre_negocio', 'My FBA Business')
  insertConfig.run('reparto_retiro', '40')
  insertConfig.run('reparto_reinv', '40')
  insertConfig.run('reparto_reserva', '20')
  insertConfig.run('idioma', 'en')
  insertConfig.run('pais', 'US')

  // Migration: update Spanish default business name to English
  db.prepare("UPDATE config SET valor = 'My FBA Business' WHERE clave = 'nombre_negocio' AND valor = 'Mi negocio FBA'").run()

  // Migration: add new columns to productos (P2, P8)
  try { db.exec('ALTER TABLE productos ADD COLUMN stock_alerta INTEGER DEFAULT 10') } catch {}
  try { db.exec('ALTER TABLE productos ADD COLUMN notas TEXT DEFAULT \'\'') } catch {}
  try { db.exec('ALTER TABLE retiros ADD COLUMN producto_id TEXT DEFAULT \'\'') } catch {}
  try { db.exec("ALTER TABLE productos ADD COLUMN lote_desde_fecha TEXT DEFAULT ''") } catch {}

  // Migration: reembolsos table
  db.exec(`
    CREATE TABLE IF NOT EXISTS reembolsos (
      id TEXT PRIMARY KEY,
      producto_id TEXT REFERENCES productos(id),
      producto_nombre TEXT DEFAULT '',
      tipo TEXT NOT NULL,
      unidades INTEGER DEFAULT 1,
      monto_estimado_usd REAL DEFAULT 0,
      monto_recibido_usd REAL DEFAULT 0,
      fecha_incidente TEXT NOT NULL,
      fecha_limite TEXT NOT NULL,
      estado TEXT DEFAULT 'pendiente',
      notas TEXT DEFAULT '',
      creado_en TEXT NOT NULL
    );
  `)

  // Migration: cortes table (lote closure snapshots)
  db.exec(`
    CREATE TABLE IF NOT EXISTS cortes (
      id TEXT PRIMARY KEY,
      producto_id TEXT REFERENCES productos(id),
      producto_nombre TEXT NOT NULL,
      fecha TEXT NOT NULL,
      unidades INTEGER DEFAULT 0,
      vendidas INTEGER DEFAULT 0,
      ingresos_usd REAL DEFAULT 0,
      inversion_usd REAL DEFAULT 0,
      ganancia_usd REAL DEFAULT 0,
      monto_retiro_usd REAL DEFAULT 0,
      monto_reinv_usd REAL DEFAULT 0,
      monto_reserva_usd REAL DEFAULT 0,
      notas TEXT DEFAULT '',
      creado_en TEXT NOT NULL
    );
  `)
}
