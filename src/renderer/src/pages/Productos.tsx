import { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Plus, Trash2, Package, Edit3, X, Check } from 'lucide-react'
import { nUSD, nDOP } from '../lib/formatters'
import { costoEnvioINPOSDOM } from '../lib/inposdom'

interface Producto {
  id: string
  nombre: string
  alias: string
  codigos: string
  unidades: number
  costo_dop: number
  peso_kg: number
  region: string
  etiqueta_usd: number
  envio_manual_dop: number
  precio_venta_usd: number
  desc_amazon_usd: number
  estado: string
  fecha_cierre: string
  creado_en: string
  stock_alerta: number
  notas: string
}

interface StockData {
  id: string
  vendidas_tx: number
  primera_venta: string | null
}

const page = {
  initial: { opacity: 0, y: 8 },
  animate: { opacity: 1, y: 0, transition: { duration: 0.2, ease: 'easeOut' } },
  exit: { opacity: 0, transition: { duration: 0.1 } }
}

const containerVariants = {
  animate: { transition: { staggerChildren: 0.06 } }
}

const itemVariants = {
  initial: { opacity: 0, y: 12 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -8, transition: { duration: 0.15 } }
}

function Skeleton({ className }: { className: string }) {
  return (
    <div
      className={`rounded ${className}`}
      style={{
        background: 'linear-gradient(90deg, #0D1525 25%, #162035 50%, #0D1525 75%)',
        backgroundSize: '200% 100%',
        animation: 'shimmer 1.4s ease infinite'
      }}
    />
  )
}

const emptyForm = () => ({
  nombre: '',
  alias: '',
  codigos: '',
  unidades: '',
  costo_dop: '',
  peso_kg: '',
  region: 'america',
  etiqueta_usd: '',
  envio_manual_dop: '',
  precio_venta_usd: '',
  desc_amazon_usd: '',
  stock_alerta: '10',
  notas: ''
})

const inputCls = "w-full rounded-xl px-3 py-2.5 text-sm text-slate-100 placeholder:text-slate-600 focus:outline-none focus:ring-1 focus:ring-blue-500/40 transition-all duration-150 bg-slate-800/60"
const inputStyle = { border: '1px solid rgba(59,130,246,0.15)' }
const labelCls = "text-xs text-slate-400 font-medium mb-1 block"

export default function Productos() {
  const [productos, setProductos] = useState<Producto[]>([])
  const [stockMap, setStockMap] = useState<Record<string, StockData>>({})
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState(emptyForm())
  const [saving, setSaving] = useState(false)
  const [editId, setEditId] = useState<string | null>(null)
  const [tasa, setTasa] = useState(60)

  const load = () => {
    Promise.all([
      window.api.productos.list(),
      window.api.config.get(),
      window.api.analytics.stockPorProducto()
    ]).then(([prods, cfg, stockData]) => {
      setProductos(prods as Producto[])
      setTasa(parseFloat((cfg as Record<string, string>).tasa_usd_dop || '60'))
      const map: Record<string, StockData> = {}
      for (const s of stockData as StockData[]) {
        map[s.id] = s
      }
      setStockMap(map)
      setLoading(false)
    })
  }

  useEffect(() => { load() }, [])

  const setF = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }))

  const kgTotal = parseFloat(form.peso_kg || '0') * parseInt(form.unidades || '0', 10)
  const inposdom = costoEnvioINPOSDOM(kgTotal, form.region)
  const envioUSD = form.envio_manual_dop
    ? parseFloat(form.envio_manual_dop) / tasa
    : inposdom.costoDOP / tasa
  const costoProdUSD = parseFloat(form.costo_dop || '0') / tasa
  const etiquetaUSD = parseFloat(form.etiqueta_usd || '0')
  const unidades = parseInt(form.unidades || '0', 10)
  const costoUnit = unidades > 0
    ? costoProdUSD / unidades + envioUSD / Math.max(unidades, 1) + etiquetaUSD / Math.max(unidades, 1)
    : 0
  const precioVenta = parseFloat(form.precio_venta_usd || '0')
  const descAmazon = parseFloat(form.desc_amazon_usd || '0')
  const margenUnit = precioVenta - descAmazon - costoUnit
  const margenPct = precioVenta > 0 ? (margenUnit / precioVenta) * 100 : 0

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    const data = {
      nombre: form.nombre,
      alias: form.alias,
      codigos: form.codigos,
      unidades: parseInt(form.unidades || '0'),
      costo_dop: parseFloat(form.costo_dop || '0'),
      peso_kg: parseFloat(form.peso_kg || '0'),
      region: form.region,
      etiqueta_usd: parseFloat(form.etiqueta_usd || '0'),
      envio_manual_dop: parseFloat(form.envio_manual_dop || '0'),
      precio_venta_usd: parseFloat(form.precio_venta_usd || '0'),
      desc_amazon_usd: parseFloat(form.desc_amazon_usd || '0'),
      stock_alerta: parseInt(form.stock_alerta || '10'),
      notas: form.notas
    }
    if (editId) {
      await window.api.productos.update(editId, data)
    } else {
      await window.api.productos.create(data)
    }
    setSaving(false)
    setForm(emptyForm())
    setShowForm(false)
    setEditId(null)
    load()
  }

  const handleDelete = async (id: string, nombre: string) => {
    if (!confirm(`¿Eliminar "${nombre}"?`)) return
    await window.api.productos.delete(id)
    load()
  }

  const handleEdit = (p: Producto) => {
    setForm({
      nombre: p.nombre,
      alias: p.alias || '',
      codigos: p.codigos || '',
      unidades: String(p.unidades),
      costo_dop: String(p.costo_dop),
      peso_kg: String(p.peso_kg),
      region: p.region,
      etiqueta_usd: String(p.etiqueta_usd),
      envio_manual_dop: String(p.envio_manual_dop),
      precio_venta_usd: String(p.precio_venta_usd),
      desc_amazon_usd: String(p.desc_amazon_usd),
      stock_alerta: String(p.stock_alerta ?? 10),
      notas: p.notas || ''
    })
    setEditId(p.id)
    setShowForm(true)
  }

  const calcInversion = (p: Producto) => {
    const cpUSD = p.costo_dop / tasa
    const envio = (p.envio_manual_dop || 0) / tasa
    return cpUSD + envio + p.etiqueta_usd
  }

  const calcMargen = (p: Producto) => {
    const inv = calcInversion(p) / Math.max(p.unidades, 1)
    const neto = p.precio_venta_usd - p.desc_amazon_usd
    return neto > 0 ? ((neto - inv) / neto) * 100 : 0
  }

  // P1: ROI real
  const calcROI = (p: Producto, vendidas: number, ingresos: number) => {
    const inv = calcInversion(p)
    if (inv <= 0) return null
    const ganancia = ingresos - inv
    return (ganancia / inv) * 100
  }

  // P5: Velocidad de ventas
  const calcVelocidad = (p: Producto, sd: StockData | undefined) => {
    if (!sd || !sd.primera_venta || sd.vendidas_tx === 0) return null
    const primera = new Date(sd.primera_venta).getTime()
    const hoy = Date.now()
    const dias = Math.max((hoy - primera) / (1000 * 60 * 60 * 24), 1)
    return sd.vendidas_tx / dias
  }

  if (loading) {
    return (
      <motion.div {...page} className="p-6 max-w-4xl mx-auto">
        <div className="flex justify-between items-start mb-6">
          <div>
            <Skeleton className="h-7 w-36 mb-2" />
            <Skeleton className="h-4 w-48" />
          </div>
          <Skeleton className="h-10 w-40 rounded-xl" />
        </div>
        {[...Array(3)].map((_, i) => <Skeleton key={i} className="h-28 rounded-2xl mb-3.5" />)}
      </motion.div>
    )
  }

  return (
    <motion.div {...page} className="p-6 max-w-4xl mx-auto">
      {/* Header */}
      <div className="flex justify-between items-start mb-6">
        <div>
          <h1 className="text-xl font-bold text-slate-100 tracking-tight">Productos</h1>
          <div className="text-sm text-slate-500 mt-1">
            {productos.length} producto{productos.length !== 1 ? 's' : ''} registrado{productos.length !== 1 ? 's' : ''}
          </div>
        </div>
        <motion.button
          whileTap={{ scale: 0.96 }}
          onClick={() => { setShowForm(!showForm); setEditId(null); setForm(emptyForm()) }}
          className={showForm
            ? 'bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-slate-100 rounded-xl px-4 py-2.5 text-sm font-medium flex items-center gap-2 transition-colors duration-150'
            : 'bg-blue-600 hover:bg-blue-500 text-white rounded-xl px-4 py-2.5 text-sm font-semibold flex items-center gap-2 transition-colors duration-150'}
          style={showForm ? { border: '1px solid rgba(59,130,246,0.12)' } : { boxShadow: '0 4px 16px rgba(59,130,246,0.25)' }}
        >
          {showForm ? <X size={14} /> : <Plus size={14} />}
          {showForm ? 'Cancelar' : 'Nuevo producto'}
        </motion.button>
      </div>

      {/* Form */}
      <AnimatePresence>
        {showForm && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
            className="overflow-hidden mb-3.5"
          >
            <div
              className="bg-slate-900 rounded-2xl p-5 relative overflow-hidden"
              style={{ border: '1px solid rgba(59,130,246,0.30)' }}
            >
              <div className="absolute top-0 left-0 right-0 h-px" style={{ background: 'linear-gradient(90deg, #3B82F6, #8B5CF6)' }} />
              <div className="text-sm font-semibold text-slate-200 mb-5">
                {editId ? 'Editar producto' : 'Agregar producto'}
              </div>
              <form onSubmit={handleSubmit}>
                <div className="grid grid-cols-3 gap-3 mb-3">
                  <div className="col-span-2">
                    <label className={labelCls}>Nombre del producto *</label>
                    <input className={inputCls} style={inputStyle} required value={form.nombre} onChange={e => setF('nombre', e.target.value)} placeholder="Ej: Lactoval 10 unidades" />
                  </div>
                  <div>
                    <label className={labelCls}>Alias</label>
                    <input className={inputCls} style={inputStyle} value={form.alias} onChange={e => setF('alias', e.target.value)} placeholder="Ej: LV10" />
                  </div>
                  <div>
                    <label className={labelCls}>Unidades</label>
                    <input className={inputCls} style={inputStyle} type="number" min="0" value={form.unidades} onChange={e => setF('unidades', e.target.value)} placeholder="0" />
                  </div>
                  <div>
                    <label className={labelCls}>Costo total (RD$)</label>
                    <input className={inputCls} style={inputStyle} type="number" step="0.01" value={form.costo_dop} onChange={e => setF('costo_dop', e.target.value)} placeholder="0.00" />
                  </div>
                  <div>
                    <label className={labelCls}>Peso por unidad (kg)</label>
                    <input className={inputCls} style={inputStyle} type="number" step="0.01" value={form.peso_kg} onChange={e => setF('peso_kg', e.target.value)} placeholder="0.00" />
                  </div>
                  <div>
                    <label className={labelCls}>Región destino</label>
                    <select className={inputCls} style={inputStyle} value={form.region} onChange={e => setF('region', e.target.value)}>
                      <option value="america">América</option>
                      <option value="europa">Europa</option>
                      <option value="resto">Resto del mundo</option>
                    </select>
                  </div>
                  <div>
                    <label className={labelCls}>Etiquetas Amazon (US$)</label>
                    <input className={inputCls} style={inputStyle} type="number" step="0.01" value={form.etiqueta_usd} onChange={e => setF('etiqueta_usd', e.target.value)} placeholder="0.00" />
                  </div>
                  <div>
                    <label className={labelCls}>Envío manual (RD$)</label>
                    <input className={inputCls} style={inputStyle} type="number" step="0.01" value={form.envio_manual_dop} onChange={e => setF('envio_manual_dop', e.target.value)} placeholder="Vacío = INPOSDOM" />
                  </div>
                  <div>
                    <label className={labelCls}>Precio venta (US$)</label>
                    <input className={inputCls} style={inputStyle} type="number" step="0.01" value={form.precio_venta_usd} onChange={e => setF('precio_venta_usd', e.target.value)} placeholder="0.00" />
                  </div>
                  <div>
                    <label className={labelCls}>Descuento Amazon (US$)</label>
                    <input className={inputCls} style={inputStyle} type="number" step="0.01" value={form.desc_amazon_usd} onChange={e => setF('desc_amazon_usd', e.target.value)} placeholder="0.00" />
                  </div>
                  <div>
                    <label className={labelCls}>Códigos ASIN/SKU</label>
                    <input className={inputCls} style={inputStyle} value={form.codigos} onChange={e => setF('codigos', e.target.value)} placeholder="B08XYZ, B09ABC" />
                  </div>
                  <div>
                    <label className={labelCls}>Alerta de stock (unidades)</label>
                    <input className={inputCls} style={inputStyle} type="number" min="0" value={form.stock_alerta} onChange={e => setF('stock_alerta', e.target.value)} placeholder="10" />
                  </div>
                </div>

                {/* Notas (P8) */}
                <div className="mb-3">
                  <label className={labelCls}>Notas del lote</label>
                  <textarea
                    className={inputCls}
                    style={{ ...inputStyle, resize: 'vertical', minHeight: 64 }}
                    value={form.notas}
                    onChange={e => setF('notas', e.target.value)}
                    placeholder="Notas sobre este lote, proveedor, detalles especiales..."
                  />
                </div>

                {/* Live calculations */}
                {(parseFloat(form.peso_kg || '0') > 0 || parseFloat(form.costo_dop || '0') > 0) && (
                  <div
                    className="rounded-xl p-4 mb-4 flex gap-5 flex-wrap"
                    style={{ background: 'rgba(59,130,246,0.06)', border: '1px solid rgba(59,130,246,0.15)' }}
                  >
                    <CalcItem label="Costo envío INPOSDOM" value={nDOP(inposdom.costoDOP / tasa, tasa)} sub={`${inposdom.cajas} caja${inposdom.cajas !== 1 ? 's' : ''}`} />
                    <CalcItem label="Envío usado" value={nUSD(envioUSD)} />
                    <CalcItem label="Costo por unidad" value={nUSD(costoUnit)} color="#60A5FA" />
                    <CalcItem
                      label="Margen bruto"
                      value={`${margenPct.toFixed(1)}%`}
                      color={margenPct >= 20 ? '#10B981' : margenPct >= 0 ? '#F59E0B' : '#EF4444'}
                    />
                    <CalcItem
                      label="Ganancia/unidad"
                      value={nUSD(margenUnit)}
                      color={margenUnit >= 0 ? '#10B981' : '#EF4444'}
                    />
                  </div>
                )}

                <div className="flex gap-3">
                  <motion.button
                    type="submit"
                    whileTap={{ scale: 0.96 }}
                    disabled={saving}
                    className="bg-blue-600 hover:bg-blue-500 text-white rounded-xl px-4 py-2.5 text-sm font-semibold flex items-center gap-2 transition-colors duration-150 disabled:opacity-50"
                    style={{ boxShadow: '0 4px 16px rgba(59,130,246,0.25)' }}
                  >
                    <Check size={14} />
                    {saving ? 'Guardando...' : (editId ? 'Actualizar' : 'Guardar producto')}
                  </motion.button>
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.96 }}
                    onClick={() => { setShowForm(false); setEditId(null); setForm(emptyForm()) }}
                    className="bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-slate-100 rounded-xl px-4 py-2.5 text-sm font-medium flex items-center gap-2 transition-colors duration-150"
                    style={{ border: '1px solid rgba(59,130,246,0.12)' }}
                  >
                    Cancelar
                  </motion.button>
                </div>
              </form>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Product list */}
      {productos.length === 0 ? (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="rounded-2xl p-10 text-center"
          style={{ background: '#0D1525', border: '1px solid rgba(59,130,246,0.12)' }}
        >
          <Package size={32} className="text-slate-500 mx-auto mb-3" />
          <div className="text-sm text-slate-500">No hay productos registrados. Agrega tu primer producto.</div>
        </motion.div>
      ) : (
        <motion.div variants={containerVariants} initial="initial" animate="animate" className="flex flex-col gap-3">
          <AnimatePresence>
            {productos.map(p => {
              const inv = calcInversion(p)
              const margen = calcMargen(p)
              const sd = stockMap[p.id]
              const vendidas = sd?.vendidas_tx ?? 0
              const restantes = Math.max(p.unidades - vendidas, 0)
              const stockAlerta = p.stock_alerta ?? 10
              const stockBajo = p.unidades > 0 && restantes < stockAlerta
              const stockOk = p.unidades > 0 && restantes >= stockAlerta

              // P1: ROI real
              // We don't have per-product transaction income here without more data
              // Use projected income from precio_venta * vendidas as approximation
              const ingresosEst = vendidas * (p.precio_venta_usd - p.desc_amazon_usd)
              const roi = calcROI(p, vendidas, ingresosEst)
              const roiColor = roi === null ? '#64748B' : roi > 20 ? '#10B981' : roi >= 0 ? '#F59E0B' : '#EF4444'

              // P5: Velocidad
              const vel = calcVelocidad(p, sd)
              const diasStock = vel && vel > 0 && p.unidades > 0 ? Math.floor(restantes / vel) : null
              const diasColor = diasStock === null ? '#64748B' : diasStock < 14 ? '#EF4444' : diasStock <= 30 ? '#F59E0B' : '#10B981'

              const progPct = p.unidades > 0 ? Math.min((vendidas / p.unidades) * 100, 100) : 0

              return (
                <motion.div
                  key={p.id}
                  variants={itemVariants}
                  layout
                  whileHover={{ y: -1 }}
                  transition={{ duration: 0.15 }}
                  className="bg-slate-900 rounded-2xl p-5 relative overflow-hidden"
                  style={{ border: `1px solid ${stockBajo ? 'rgba(239,68,68,0.25)' : 'rgba(59,130,246,0.12)'}` }}
                >
                  <div className="absolute top-0 left-0 right-0 h-px" style={{ background: 'linear-gradient(90deg, #3B82F6, #8B5CF6)' }} />
                  <div className="flex items-start gap-3">
                    <div className="flex-1 min-w-0">
                      {/* Name row */}
                      <div className="flex items-center gap-2 flex-wrap mb-1">
                        <span className="font-semibold text-sm text-slate-100">{p.nombre}</span>
                        {p.alias && (
                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-400">
                            {p.alias}
                          </span>
                        )}
                        <span className={
                          p.estado === 'abierto'
                            ? 'text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400'
                            : 'text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-700/60 text-slate-400'
                        }>
                          {p.estado}
                        </span>
                        {/* P2: Stock badge */}
                        {p.unidades > 0 && stockBajo && (
                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-red-500/15 text-red-400">
                            🔴 Stock bajo
                          </span>
                        )}
                        {p.unidades > 0 && stockOk && (
                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400">
                            ✅ En stock
                          </span>
                        )}
                        {/* P1: ROI badge */}
                        {roi !== null && (
                          <span
                            className="text-[10px] font-semibold px-2 py-0.5 rounded-full"
                            style={{ background: `${roiColor}18`, color: roiColor }}
                          >
                            ROI {roi.toFixed(1)}%
                          </span>
                        )}
                      </div>
                      {p.codigos && <div className="text-[11px] text-slate-500 mb-2">ASINs: {p.codigos}</div>}

                      {/* P2: Stock progress */}
                      {p.unidades > 0 && (
                        <div className="mb-3">
                          <div className="flex justify-between text-[10px] text-slate-500 mb-1">
                            <span>{vendidas} vendidas / {p.unidades} totales</span>
                            <span style={{ color: stockBajo ? '#EF4444' : '#64748B' }}>
                              {restantes} restantes (alerta: {stockAlerta})
                            </span>
                          </div>
                          <div className="h-1.5 rounded-full overflow-hidden" style={{ background: 'rgba(59,130,246,0.10)' }}>
                            <div
                              className="h-full rounded-full transition-all duration-700"
                              style={{
                                width: `${progPct}%`,
                                background: progPct >= 80 ? '#EF4444' : progPct >= 50 ? '#F59E0B' : '#3B82F6'
                              }}
                            />
                          </div>
                        </div>
                      )}

                      <div className="flex gap-5 flex-wrap">
                        <Stat label="Unidades lote" value={String(p.unidades)} />
                        <Stat label="Inversión total" value={nUSD(inv)} mono />
                        <Stat label="Costo DOP" value={`RD$${p.costo_dop.toLocaleString('en-US', { maximumFractionDigits: 0 })}`} mono />
                        <Stat label="Peso/u" value={`${p.peso_kg}kg`} />
                        <Stat label="Región" value={p.region} />
                        <Stat label="Precio venta" value={nUSD(p.precio_venta_usd)} mono />
                        <Stat
                          label="Margen"
                          value={`${margen.toFixed(1)}%`}
                          color={margen >= 20 ? '#10B981' : margen >= 0 ? '#F59E0B' : '#EF4444'}
                        />
                        {/* P5: Velocidad de ventas */}
                        {vel !== null && (
                          <Stat
                            label="Vel. ventas"
                            value={`${vel.toFixed(2)}/día`}
                            color="#64748B"
                          />
                        )}
                        {diasStock !== null && (
                          <Stat
                            label="Días de stock"
                            value={`~${diasStock} días`}
                            color={diasColor}
                          />
                        )}
                      </div>

                      {/* P8: Notas */}
                      {p.notas && (
                        <div className="mt-2.5 text-[11px] italic text-slate-500 border-l-2 border-blue-500/20 pl-2">
                          {p.notas}
                        </div>
                      )}
                    </div>

                    <div className="flex gap-2 flex-shrink-0">
                      <motion.button
                        whileTap={{ scale: 0.92 }}
                        className="p-2 rounded-xl text-slate-500 hover:text-blue-400 transition-colors"
                        style={{ border: '1px solid rgba(59,130,246,0.12)' }}
                        onClick={() => handleEdit(p)}
                      >
                        <Edit3 size={13} />
                      </motion.button>
                      <motion.button
                        whileTap={{ scale: 0.92 }}
                        className="p-2 rounded-xl text-red-400 hover:bg-red-500/10 transition-colors"
                        style={{ border: '1px solid rgba(239,68,68,0.20)' }}
                        onClick={() => handleDelete(p.id, p.nombre)}
                      >
                        <Trash2 size={13} />
                      </motion.button>
                    </div>
                  </div>
                </motion.div>
              )
            })}
          </AnimatePresence>
        </motion.div>
      )}
    </motion.div>
  )
}

function CalcItem({ label, value, sub, color }: { label: string; value: string; sub?: string; color?: string }) {
  return (
    <div>
      <div className="text-[10px] text-slate-500 mb-1">{label}</div>
      <div className="font-mono text-sm font-semibold" style={{ color: color || '#F1F5F9' }}>{value}</div>
      {sub && <div className="text-[10px] text-slate-500 mt-0.5">{sub}</div>}
    </div>
  )
}

function Stat({ label, value, mono, color }: { label: string; value: string; mono?: boolean; color?: string }) {
  return (
    <div>
      <div className="text-[10px] text-slate-500 mb-0.5">{label}</div>
      <div
        className="text-xs font-medium"
        style={{
          fontFamily: mono ? "'JetBrains Mono', monospace" : undefined,
          color: color || '#94A3B8'
        }}
      >
        {value}
      </div>
    </div>
  )
}
