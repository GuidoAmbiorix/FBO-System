import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { motion, AnimatePresence } from 'framer-motion'
import { Plus, Trash2, Package, Edit3, X, Check, AlertTriangle, RefreshCw, Scissors, Lock, RotateCcw } from 'lucide-react'
import { nUSD } from '../lib/formatters'
import { costoEnvioINPOSDOM } from '../lib/inposdom'
import { getCountry, needsExchangeRate } from '../lib/countries'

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
  const { t } = useTranslation()
  const [productos, setProductos] = useState<Producto[]>([])
  const [stockMap, setStockMap] = useState<Record<string, StockData>>({})
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState(emptyForm())
  const [saving, setSaving] = useState(false)
  const [editId, setEditId] = useState<string | null>(null)
  const [tasa, setTasa] = useState(60)
  const [pais, setPais] = useState('US')
  const [reparto, setReparto] = useState({ retiro: 40, reinv: 40, reserva: 20 })
  const [registrando, setRegistrando] = useState<string | null>(null)
  const [confirm, setConfirm] = useState<{ title: string; body: string; onOk: () => void } | null>(null)
  const [retiradoMap, setRetiradoMap] = useState<Record<string, number>>({})
  const [nuevoLoteModal, setNuevoLoteModal] = useState<{ productoId: string; nombre: string } | null>(null)
  const [nuevoLoteForm, setNuevoLoteForm] = useState({ unidades: '', notas: '' })
  const [guardandoLote, setGuardandoLote] = useState(false)

  const load = () => {
    Promise.all([
      window.api.productos.list(),
      window.api.config.get(),
      window.api.analytics.stockPorProducto(),
      window.api.retiros.sumaPorProducto()
    ]).then(([prods, cfg, stockData, retirados]) => {
      setRetiradoMap(retirados as Record<string, number>)
      setProductos(prods as Producto[])
      const c = cfg as Record<string, string>
      setPais(c.pais || 'US')
      setTasa(parseFloat(c.tasa_usd_dop || '60'))
      setReparto({
        retiro: parseFloat(c.reparto_retiro || '40'),
        reinv: parseFloat(c.reparto_reinv || '40'),
        reserva: parseFloat(c.reparto_reserva || '20')
      })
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

  const handleDelete = (id: string, nombre: string) => {
    setConfirm({
      title: t('productos.delete.title'),
      body: t('productos.delete.body', { nombre }),
      onOk: async () => {
        setConfirm(null)
        await window.api.productos.delete(id)
        load()
      }
    })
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

  const handleCorte = (p: Producto, ganancia: number) => {
    const montoRetiro = ganancia * (reparto.retiro / 100)
    const montoReinv = ganancia * (reparto.reinv / 100)
    const montoReserva = ganancia * (reparto.reserva / 100)
    setConfirm({
      title: t('productos.corte.title'),
      body: t('productos.corte.body', { nombre: p.nombre, ganancia: nUSD(ganancia), retiro: reparto.retiro, montoRetiro: nUSD(montoRetiro), reinv: reparto.reinv, montoReinv: nUSD(montoReinv), reserva: reparto.reserva, montoReserva: nUSD(montoReserva) }),
      onOk: async () => {
        setConfirm(null)
        setRegistrando(p.id)
        await window.api.cortes.crear(p.id)
        setRegistrando(null)
        load()
      }
    })
  }

  const handleNuevoLote = async () => {
    if (!nuevoLoteModal) return
    const u = parseInt(nuevoLoteForm.unidades || '0')
    if (u <= 0) return
    setGuardandoLote(true)
    await window.api.productos.nuevoLote(nuevoLoteModal.productoId, u, nuevoLoteForm.notas)
    setGuardandoLote(false)
    setNuevoLoteModal(null)
    setNuevoLoteForm({ unidades: '', notas: '' })
    load()
  }

  const calcInversion = (p: Producto) => {
    const cpUSD = p.costo_dop / tasa
    const envioRaw = p.envio_manual_dop || 0
    const envioDOP = envioRaw > 0
      ? envioRaw
      : p.peso_kg > 0
        ? costoEnvioINPOSDOM(p.peso_kg * Math.max(p.unidades, 1), p.region).costoDOP
        : 0
    const envio = envioDOP / tasa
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
      <motion.div {...page} className="p-6 w-full">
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
    <motion.div {...page} className="p-6 w-full">
      {/* Header */}
      <div className="flex justify-between items-start mb-6">
        <div>
          <h1 className="text-xl font-bold text-slate-100 tracking-tight">{t('productos.title')}</h1>
          <div className="text-sm text-slate-500 mt-1">
            {productos.length} {productos.length !== 1 ? t('productos.registeredPlural') : t('productos.registered')}
          </div>
        </div>
        <div className="flex gap-2">
        <motion.button
          whileTap={{ scale: 0.96 }}
          onClick={() => load()}
          className="bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-slate-200 rounded-xl px-3 py-2.5 text-sm font-medium flex items-center gap-2 transition-colors duration-150"
          style={{ border: '1px solid rgba(59,130,246,0.12)' }}
          title={t('common.refresh')}
        >
          <RefreshCw size={14} />
          {t('common.refresh')}
        </motion.button>
        <motion.button
          whileTap={{ scale: 0.96 }}
          onClick={() => { setShowForm(!showForm); setEditId(null); setForm(emptyForm()) }}
          className={showForm
            ? 'bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-slate-100 rounded-xl px-4 py-2.5 text-sm font-medium flex items-center gap-2 transition-colors duration-150'
            : 'bg-blue-600 hover:bg-blue-500 text-white rounded-xl px-4 py-2.5 text-sm font-semibold flex items-center gap-2 transition-colors duration-150'}
          style={showForm ? { border: '1px solid rgba(59,130,246,0.12)' } : { boxShadow: '0 4px 16px rgba(59,130,246,0.25)' }}
        >
          {showForm ? <X size={14} /> : <Plus size={14} />}
          {showForm ? t('common.cancel') : t('productos.newProduct')}
        </motion.button>
        </div>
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
                {editId ? t('productos.editProduct') : t('productos.addProduct')}
              </div>
              <form onSubmit={handleSubmit}>
                <div className="grid grid-cols-3 gap-3 mb-3">
                  <div className="col-span-2">
                    <label className={labelCls}>{t('productos.name')}</label>
                    <input className={inputCls} style={inputStyle} required value={form.nombre} onChange={e => setF('nombre', e.target.value)} placeholder={t('productos.namePlaceholder')} />
                  </div>
                  <div>
                    <label className={labelCls}>{t('productos.alias')}</label>
                    <input className={inputCls} style={inputStyle} value={form.alias} onChange={e => setF('alias', e.target.value)} placeholder="Ej: LV10" />
                  </div>
                  <div>
                    <label className={labelCls}>{t('productos.units')}</label>
                    <input className={inputCls} style={inputStyle} type="number" min="0" value={form.unidades} onChange={e => setF('unidades', e.target.value)} placeholder="0" />
                  </div>
                  <div>
                    <label className={labelCls}>{t('productos.totalCostLocal', { symbol: getCountry(pais).symbol })}</label>
                    <input className={inputCls} style={inputStyle} type="number" step="0.01" value={form.costo_dop} onChange={e => setF('costo_dop', e.target.value)} placeholder="0.00" />
                  </div>
                  <div>
                    <label className={labelCls}>{t('productos.weightPerUnit')}</label>
                    <input className={inputCls} style={inputStyle} type="number" step="0.01" value={form.peso_kg} onChange={e => setF('peso_kg', e.target.value)} placeholder="0.00" />
                  </div>
                  <div>
                    <label className={labelCls}>{t('productos.region')}</label>
                    <select className={inputCls} style={inputStyle} value={form.region} onChange={e => setF('region', e.target.value)}>
                      <option value="america">{t('productos.regionAmerica')}</option>
                      <option value="europa">{t('productos.regionEuropa')}</option>
                      <option value="resto">{t('productos.regionResto')}</option>
                    </select>
                  </div>
                  <div>
                    <label className={labelCls}>{t('productos.amazonLabels')}</label>
                    <input className={inputCls} style={inputStyle} type="number" step="0.01" value={form.etiqueta_usd} onChange={e => setF('etiqueta_usd', e.target.value)} placeholder="0.00" />
                  </div>
                  <div>
                    <label className={labelCls}>{t('productos.manualShipping', { symbol: getCountry(pais).symbol })}</label>
                    <input className={inputCls} style={inputStyle} type="number" step="0.01" value={form.envio_manual_dop} onChange={e => setF('envio_manual_dop', e.target.value)} placeholder={t('productos.manualShippingPlaceholder')} />
                  </div>
                  <div>
                    <label className={labelCls}>{t('productos.salePrice')}</label>
                    <input className={inputCls} style={inputStyle} type="number" step="0.01" value={form.precio_venta_usd} onChange={e => setF('precio_venta_usd', e.target.value)} placeholder="0.00" />
                  </div>
                  <div>
                    <label className={labelCls}>{t('productos.amazonDiscount')}</label>
                    <input className={inputCls} style={inputStyle} type="number" step="0.01" value={form.desc_amazon_usd} onChange={e => setF('desc_amazon_usd', e.target.value)} placeholder="0.00" />
                  </div>
                  <div>
                    <label className={labelCls}>{t('productos.aliasCodes')}</label>
                    <input className={inputCls} style={inputStyle} value={form.codigos} onChange={e => setF('codigos', e.target.value)} placeholder="B08XYZ, B09ABC" />
                  </div>
                  <div>
                    <label className={labelCls}>{t('productos.stockAlert')}</label>
                    <input className={inputCls} style={inputStyle} type="number" min="0" value={form.stock_alerta} onChange={e => setF('stock_alerta', e.target.value)} placeholder="10" />
                  </div>
                </div>

                {/* Notas (P8) */}
                <div className="mb-3">
                  <label className={labelCls}>{t('productos.lotNotes')}</label>
                  <textarea
                    className={inputCls}
                    style={{ ...inputStyle, resize: 'vertical', minHeight: 64 }}
                    value={form.notas}
                    onChange={e => setF('notas', e.target.value)}
                    placeholder={t('productos.lotNotesPlaceholder')}
                  />
                </div>

                {/* Live calculations */}
                {(parseFloat(form.peso_kg || '0') > 0 || parseFloat(form.costo_dop || '0') > 0) && (
                  <div
                    className="rounded-xl p-4 mb-4 flex gap-5 flex-wrap"
                    style={{ background: 'rgba(59,130,246,0.06)', border: '1px solid rgba(59,130,246,0.15)' }}
                  >
                    <CalcItem label={t('productos.calc.inposdomShipping')} value={`${getCountry(pais).symbol}${inposdom.costoDOP.toLocaleString('en-US', { maximumFractionDigits: 0 })}`} sub={`${inposdom.cajas} ${inposdom.cajas !== 1 ? t('productos.calc.boxesPlural') : t('productos.calc.boxes')}`} />
                    <CalcItem label={t('productos.calc.usedShipping')} value={nUSD(envioUSD)} />
                    <CalcItem label={t('productos.calc.costPerUnit')} value={nUSD(costoUnit)} color="#60A5FA" />
                    <CalcItem
                      label={t('productos.calc.grossMargin')}
                      value={`${margenPct.toFixed(1)}%`}
                      color={margenPct >= 20 ? '#10B981' : margenPct >= 0 ? '#F59E0B' : '#EF4444'}
                    />
                    <CalcItem
                      label={t('productos.calc.profitPerUnit')}
                      value={nUSD(margenUnit)}
                      color={margenUnit >= 0 ? '#10B981' : '#EF4444'}
                    />
                    <CalcItem
                      label={t('productos.calc.totalLotProfit')}
                      value={nUSD(margenUnit * unidades)}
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
                    {saving ? t('common.saving') : (editId ? t('common.update') : t('productos.saveProduct'))}
                  </motion.button>
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.96 }}
                    onClick={() => { setShowForm(false); setEditId(null); setForm(emptyForm()) }}
                    className="bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-slate-100 rounded-xl px-4 py-2.5 text-sm font-medium flex items-center gap-2 transition-colors duration-150"
                    style={{ border: '1px solid rgba(59,130,246,0.12)' }}
                  >
                    {t('common.cancel')}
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
          <div className="text-sm text-slate-500">{t('productos.empty')}</div>
        </motion.div>
      ) : (
        <div className="rounded-2xl overflow-x-auto" style={{ border: '1px solid rgba(59,130,246,0.12)' }}>
          <table className="w-full text-xs border-collapse min-w-[1100px]">
            <thead>
              <tr style={{ background: '#0D1525', borderBottom: '1px solid rgba(59,130,246,0.12)' }}>
                <th className="text-left px-4 py-3 text-slate-400 font-semibold">{t('productos.table.product')}</th>
                <th className="text-center px-3 py-3 text-slate-400 font-semibold">{t('productos.table.stock')}</th>
                <th className="text-right px-3 py-3 text-slate-400 font-semibold">{t('productos.table.investment')}</th>
                <th className="text-right px-3 py-3 text-slate-400 font-semibold">{t('productos.table.priceMargin')}</th>
                <th className="text-right px-3 py-3 text-slate-400 font-semibold">{t('productos.table.profitPerUnit')}</th>
                <th className="text-left px-3 py-3 text-slate-400 font-semibold">Retiro ({reparto.retiro}/{reparto.reinv}/{reparto.reserva})</th>
                <th className="text-center px-3 py-3 text-slate-400 font-semibold">{t('productos.table.roi')}</th>
                <th className="text-center px-3 py-3 text-slate-400 font-semibold">{t('productos.table.speed')}</th>
                <th className="text-center px-3 py-3 text-slate-400 font-semibold">{t('productos.table.actions')}</th>
              </tr>
            </thead>
            <tbody>
              {productos.map((p, idx) => {
                const inv = calcInversion(p)
                const margen = calcMargen(p)
                const sd = stockMap[p.id]
                const vendidas = sd?.vendidas_tx ?? 0
                const restantes = Math.max(p.unidades - vendidas, 0)
                const stockAlerta = p.stock_alerta ?? 10
                const stockBajo = p.unidades > 0 && restantes < stockAlerta

                const ingresosEst = vendidas * (p.precio_venta_usd - p.desc_amazon_usd)
                const roi = calcROI(p, vendidas, ingresosEst)
                const roiColor = roi === null ? '#64748B' : roi > 20 ? '#10B981' : roi >= 0 ? '#F59E0B' : '#EF4444'

                const vel = calcVelocidad(p, sd)
                const diasStock = vel && vel > 0 && p.unidades > 0 ? Math.floor(restantes / vel) : null
                const diasColor = diasStock === null ? '#64748B' : diasStock < 14 ? '#EF4444' : diasStock <= 30 ? '#F59E0B' : '#10B981'

                const progPct = p.unidades > 0 ? Math.min((vendidas / p.unidades) * 100, 100) : 0
                const stockCompleto = p.unidades > 0 && vendidas >= p.unidades

                const invUnit = inv / Math.max(p.unidades, 1)
                const neto = p.precio_venta_usd - p.desc_amazon_usd
                const ganUnit = neto - invUnit
                const ganTotal = ganUnit * p.unidades
                const retiradoYa = retiradoMap[p.id] ?? 0
                const disponible = Math.max(ganTotal - retiradoYa, 0)
                const ganColor = ganUnit >= 0 ? '#10B981' : '#EF4444'
                const margenColor = margen >= 20 ? '#10B981' : margen >= 0 ? '#F59E0B' : '#EF4444'

                return (
                  <tr
                    key={p.id}
                    style={{
                      background: idx % 2 === 0 ? '#0a1120' : '#0D1525',
                      borderBottom: '1px solid rgba(59,130,246,0.06)',
                      borderLeft: stockBajo ? '3px solid rgba(239,68,68,0.5)' : '3px solid transparent'
                    }}
                  >
                    {/* Producto */}
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-100 text-xs truncate">{p.nombre}</div>
                      <div className="flex items-center gap-1 mt-1 flex-wrap">
                        {p.alias && (
                          <span className="text-[11px] font-semibold px-1.5 py-px rounded-full bg-blue-500/10 text-blue-400">{p.alias}</span>
                        )}
                        <span className={p.estado === 'abierto'
                          ? 'text-[11px] px-1.5 py-px rounded-full bg-emerald-500/10 text-emerald-400'
                          : 'text-[11px] px-1.5 py-px rounded-full bg-slate-700/60 text-slate-400'
                        }>{p.estado}</span>
                        {stockBajo && <span className="text-[11px] text-red-400">🔴 {t('productos.table.stockLow')}</span>}
                      </div>
                      {p.codigos && <div className="text-[11px] text-slate-600 mt-0.5 truncate">{p.codigos}</div>}
                      {p.notas && <div className="text-[11px] italic text-slate-500 mt-0.5 truncate">{p.notas}</div>}
                    </td>

                    {/* Stock */}
                    <td className="px-3 py-3 text-center min-w-[110px]">
                      <div className="text-slate-300 font-mono">{vendidas}<span className="text-slate-600">/{p.unidades}</span></div>
                      <div className="text-[11px] text-slate-500 mb-1">{restantes} {t('productos.table.remaining')}</div>
                      <div className="h-1 rounded-full overflow-hidden w-full" style={{ background: 'rgba(59,130,246,0.10)' }}>
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${progPct}%`,
                            background: progPct >= 80 ? '#EF4444' : progPct >= 50 ? '#F59E0B' : '#3B82F6'
                          }}
                        />
                      </div>
                    </td>

                    {/* Inversión */}
                    <td className="px-3 py-3 text-right">
                      <div className="font-mono font-semibold text-slate-200">{nUSD(inv)}</div>
                      <div className="text-[11px] text-slate-500">{nUSD(invUnit)}/u</div>
                      {needsExchangeRate(pais) && <div className="text-[11px] text-slate-600">{getCountry(pais).symbol}{p.costo_dop.toLocaleString('en-US', { maximumFractionDigits: 0 })}</div>}
                    </td>

                    {/* Precio / Margen */}
                    <td className="px-3 py-3 text-right">
                      <div className="font-mono font-semibold text-slate-200">{nUSD(p.precio_venta_usd)}</div>
                      <div className="text-[11px] font-semibold" style={{ color: margenColor }}>{margen.toFixed(1)}% {t('productos.table.margin')}</div>
                      {p.peso_kg > 0 && <div className="text-[11px] text-slate-600">{p.peso_kg}kg · {p.region}</div>}
                    </td>

                    {/* Ganancia */}
                    <td className="px-3 py-3 text-right">
                      <div className="font-mono font-semibold" style={{ color: ganColor }}>{nUSD(ganUnit)}<span className="text-slate-500 font-normal">/u</span></div>
                      <div className="font-mono text-xs" style={{ color: ganColor }}>{nUSD(ganTotal)} {t('productos.table.total')}</div>
                    </td>

                    {/* Retiro / Corte */}
                    <td className="px-3 py-3 min-w-[200px]">
                      {p.estado === 'cerrado' ? (
                        <div className="flex flex-col gap-1.5">
                          <span className="text-[11px] text-slate-500 italic">{t('productos.retiro.lotClosed')}</span>
                          <motion.button
                            whileTap={{ scale: 0.96 }}
                            className="flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs font-semibold transition-all duration-150 whitespace-nowrap"
                            style={{ background: 'rgba(59,130,246,0.10)', border: '1px solid rgba(59,130,246,0.25)', color: '#60A5FA' }}
                            onClick={() => { setNuevoLoteModal({ productoId: p.id, nombre: p.nombre }); setNuevoLoteForm({ unidades: '', notas: '' }) }}
                          >
                            <RotateCcw size={10} />
                            {t('productos.retiro.newLot')}
                          </motion.button>
                        </div>
                      ) : stockCompleto ? (
                        <div className="flex flex-col gap-1.5">
                          <div className="text-[11px] font-semibold text-emerald-400 mb-0.5">{t('productos.retiro.stockComplete')}</div>
                          {/* Disponible para retirar */}
                          <div className="flex items-center gap-2 rounded-lg px-2 py-1" style={{ background: 'rgba(16,185,129,0.08)', border: '1px solid rgba(16,185,129,0.15)' }}>
                            <span className="text-emerald-400 text-sm">💰</span>
                            <div>
                              <div className="font-mono text-xs font-semibold text-emerald-400">{nUSD(ganTotal * reparto.retiro / 100)} <span className="text-[10px] text-emerald-700">{reparto.retiro}%</span></div>
                              <div className="text-[10px] text-slate-500">{t('productos.retiro.toWithdraw')}</div>
                            </div>
                          </div>
                          {/* Para reinvertir */}
                          <div className="flex items-center gap-2 rounded-lg px-2 py-1" style={{ background: 'rgba(59,130,246,0.08)', border: '1px solid rgba(59,130,246,0.15)' }}>
                            <span className="text-blue-400 text-sm">🔄</span>
                            <div>
                              <div className="font-mono text-xs font-semibold text-blue-400">{nUSD(ganTotal * reparto.reinv / 100)} <span className="text-[10px] text-blue-700">{reparto.reinv}%</span></div>
                              <div className="text-[10px] text-slate-500">{t('productos.retiro.toReinvest')}</div>
                            </div>
                          </div>
                          {/* Fondo imprevistos */}
                          <div className="flex items-center gap-2 rounded-lg px-2 py-1" style={{ background: 'rgba(245,158,11,0.08)', border: '1px solid rgba(245,158,11,0.15)' }}>
                            <span className="text-amber-400 text-sm">🛡️</span>
                            <div>
                              <div className="font-mono text-xs font-semibold text-amber-400">{nUSD(ganTotal * reparto.reserva / 100)} <span className="text-[10px] text-amber-700">{reparto.reserva}%</span></div>
                              <div className="text-[10px] text-slate-500">{t('productos.retiro.emergencyFund')}</div>
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className="flex flex-col gap-1">
                          <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                            <Lock size={10} className="text-slate-600" />
                            <span>{t('productos.retiro.incomplete', { vendidas, unidades: p.unidades })}</span>
                          </div>
                          <div className="text-[10px] text-slate-600">{t('productos.retiro.incompleteSub')}</div>
                          {ganTotal > 0 && (
                            <div className="text-[10px] text-slate-500 font-mono">{t('productos.retiro.estimatedProfit')} {nUSD(ganTotal)}</div>
                          )}
                        </div>
                      )}
                    </td>

                    {/* ROI */}
                    <td className="px-3 py-3 text-center">
                      {roi !== null ? (
                        <span
                          className="text-xs font-semibold px-2 py-0.5 rounded-full"
                          style={{ background: `${roiColor}18`, color: roiColor }}
                        >
                          {roi.toFixed(1)}%
                        </span>
                      ) : <span className="text-slate-600">—</span>}
                    </td>

                    {/* Velocidad */}
                    <td className="px-3 py-3 text-center">
                      {vel !== null ? (
                        <>
                          <div className="text-slate-300 font-mono">{vel.toFixed(2)}<span className="text-slate-500">{t('productos.table.perDay')}</span></div>
                          {diasStock !== null && (
                            <div className="text-[11px]" style={{ color: diasColor }}>{t('productos.table.stockLeft', { days: diasStock })}</div>
                          )}
                        </>
                      ) : <span className="text-slate-600">—</span>}
                    </td>

                    {/* Acciones */}
                    <td className="px-3 py-3">
                      <div className="flex flex-col gap-1.5 items-center">
                        {p.estado !== 'cerrado' && p.unidades > 0 && (
                          <motion.button
                            whileTap={{ scale: 0.96 }}
                            disabled={registrando === p.id || !stockCompleto}
                            className="flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs font-semibold transition-all duration-150 whitespace-nowrap"
                            style={stockCompleto
                              ? { background: 'rgba(16,185,129,0.12)', border: '1px solid rgba(16,185,129,0.25)', color: '#10B981', opacity: registrando === p.id ? 0.5 : 1 }
                              : { background: 'rgba(100,116,139,0.08)', border: '1px solid rgba(100,116,139,0.15)', color: '#475569', cursor: 'not-allowed' }
                            }
                            onClick={() => stockCompleto && handleCorte(p, ganTotal)}
                            title={stockCompleto ? t('productos.corte.title') : t('productos.corte.missing', { n: restantes })}
                          >
                            {stockCompleto ? <Scissors size={10} /> : <Lock size={10} />}
                            {registrando === p.id ? t('productos.corte.processing') : stockCompleto ? t('productos.corte.makeCutoff') : t('productos.corte.missing', { n: restantes })}
                          </motion.button>
                        )}
                        <div className="flex gap-1.5">
                          <motion.button
                            whileTap={{ scale: 0.92 }}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-blue-400 transition-colors"
                            style={{ border: '1px solid rgba(59,130,246,0.15)' }}
                            onClick={() => handleEdit(p)}
                            title={t('common.edit')}
                          >
                            <Edit3 size={12} />
                          </motion.button>
                          <motion.button
                            whileTap={{ scale: 0.92 }}
                            className="p-1.5 rounded-lg text-red-400 hover:bg-red-500/10 transition-colors"
                            style={{ border: '1px solid rgba(239,68,68,0.20)' }}
                            onClick={() => handleDelete(p.id, p.nombre)}
                            title={t('common.delete')}
                          >
                            <Trash2 size={12} />
                          </motion.button>
                        </div>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
      {/* Nuevo lote modal */}
      <AnimatePresence>
        {nuevoLoteModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center"
            style={{ background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)' }}
            onClick={() => setNuevoLoteModal(null)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.92, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.92, y: 12 }}
              transition={{ duration: 0.15 }}
              className="bg-slate-900 rounded-2xl p-6 w-full max-w-sm relative overflow-hidden"
              style={{ border: '1px solid rgba(59,130,246,0.20)' }}
              onClick={e => e.stopPropagation()}
            >
              <div className="absolute top-0 left-0 right-0 h-px" style={{ background: 'linear-gradient(90deg, #3B82F6, #8B5CF6)' }} />
              <div className="flex items-center gap-2 mb-4">
                <RotateCcw size={14} className="text-blue-400" />
                <div className="font-semibold text-slate-100 text-sm">{t('productos.nuevoLote.title')}</div>
              </div>
              <div className="text-xs text-slate-400 mb-4 truncate">{nuevoLoteModal.nombre}</div>
              <div className="mb-3">
                <label className={labelCls}>{t('productos.nuevoLote.units')}</label>
                <input
                  className={inputCls}
                  style={inputStyle}
                  type="number"
                  min="1"
                  autoFocus
                  value={nuevoLoteForm.unidades}
                  onChange={e => setNuevoLoteForm(f => ({ ...f, unidades: e.target.value }))}
                  placeholder={t('productos.nuevoLote.unitsPlaceholder')}
                />
              </div>
              <div className="mb-5">
                <label className={labelCls}>{t('productos.lotNotes')}</label>
                <input
                  className={inputCls}
                  style={inputStyle}
                  value={nuevoLoteForm.notas}
                  onChange={e => setNuevoLoteForm(f => ({ ...f, notas: e.target.value }))}
                  placeholder={t('productos.nuevoLote.notesPlaceholder')}
                />
              </div>
              <div className="flex gap-2 justify-end">
                <button
                  onClick={() => setNuevoLoteModal(null)}
                  className="px-4 py-2 rounded-xl text-sm font-medium text-slate-400 hover:text-slate-200 transition-colors"
                  style={{ border: '1px solid rgba(59,130,246,0.12)' }}
                >
                  {t('common.cancel')}
                </button>
                <motion.button
                  whileTap={{ scale: 0.96 }}
                  onClick={handleNuevoLote}
                  disabled={guardandoLote || !nuevoLoteForm.unidades || parseInt(nuevoLoteForm.unidades) <= 0}
                  className="px-4 py-2 rounded-xl text-sm font-semibold text-white transition-colors disabled:opacity-50"
                  style={{ background: '#3B82F6', boxShadow: '0 4px 12px rgba(59,130,246,0.25)' }}
                >
                  {guardandoLote ? t('productos.nuevoLote.opening') : t('productos.nuevoLote.open')}
                </motion.button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Confirm modal */}
      <AnimatePresence>
        {confirm && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center"
            style={{ background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)' }}
            onClick={() => setConfirm(null)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.92, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.92, y: 12 }}
              transition={{ duration: 0.15 }}
              className="bg-slate-900 rounded-2xl p-6 w-full max-w-sm relative overflow-hidden"
              style={{ border: '1px solid rgba(59,130,246,0.20)' }}
              onClick={e => e.stopPropagation()}
            >
              <div className="absolute top-0 left-0 right-0 h-px" style={{ background: 'linear-gradient(90deg, #3B82F6, #8B5CF6)' }} />
              <div className="flex items-start gap-3 mb-5">
                <div className="mt-0.5 p-2 rounded-xl" style={{ background: 'rgba(239,68,68,0.10)' }}>
                  <AlertTriangle size={16} className="text-red-400" />
                </div>
                <div>
                  <div className="font-semibold text-slate-100 text-sm mb-1">{confirm.title}</div>
                  <div className="text-xs text-slate-400 leading-relaxed">{confirm.body}</div>
                </div>
              </div>
              <div className="flex gap-2 justify-end">
                <button
                  onClick={() => setConfirm(null)}
                  className="px-4 py-2 rounded-xl text-sm font-medium text-slate-400 hover:text-slate-200 transition-colors"
                  style={{ border: '1px solid rgba(59,130,246,0.12)' }}
                >
                  {t('common.cancel')}
                </button>
                <motion.button
                  whileTap={{ scale: 0.96 }}
                  onClick={confirm.onOk}
                  className="px-4 py-2 rounded-xl text-sm font-semibold text-white transition-colors"
                  style={{ background: '#EF4444', boxShadow: '0 4px 12px rgba(239,68,68,0.25)' }}
                >
                  {t('common.confirm')}
                </motion.button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  )
}

function CalcItem({ label, value, sub, color }: { label: string; value: string; sub?: string; color?: string }) {
  return (
    <div>
      <div className="text-xs text-slate-500 mb-1">{label}</div>
      <div className="font-mono text-sm font-semibold" style={{ color: color || '#F1F5F9' }}>{value}</div>
      {sub && <div className="text-xs text-slate-500 mt-0.5">{sub}</div>}
    </div>
  )
}

function Stat({ label, value, mono, color }: { label: string; value: string; mono?: boolean; color?: string }) {
  return (
    <div>
      <div className="text-xs text-slate-500 mb-0.5">{label}</div>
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
