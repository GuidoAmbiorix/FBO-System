import { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Plus, Trash2, ShoppingCart, X } from 'lucide-react'
import { hoy } from '../lib/formatters'
import { useTranslation } from 'react-i18next'

interface Venta {
  id: string
  producto_id: string | null
  producto_nombre: string | null
  order_id: string | null
  unidades: number
  fecha: string
  origen: string
  creado_en: string
}

interface Producto {
  id: string
  nombre: string
  alias: string
}

const page = {
  initial: { opacity: 0, y: 8 },
  animate: { opacity: 1, y: 0, transition: { duration: 0.2, ease: 'easeOut' } },
  exit: { opacity: 0, transition: { duration: 0.1 } }
}

const containerVariants = {
  animate: { transition: { staggerChildren: 0.04 } }
}

const itemVariants = {
  initial: { opacity: 0, y: 10 },
  animate: { opacity: 1, y: 0 }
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

const inputCls = "w-full rounded-xl px-3 py-2.5 text-sm text-slate-100 placeholder:text-slate-600 focus:outline-none focus:ring-1 focus:ring-blue-500/40 transition-all duration-150 bg-slate-800/60"
const inputStyle = { border: '1px solid rgba(59,130,246,0.15)' }
const labelCls = "text-xs text-slate-400 font-medium mb-1 block"

export default function Ventas() {
  const { t } = useTranslation()
  const [ventas, setVentas] = useState<Venta[]>([])
  const [productos, setProductos] = useState<Producto[]>([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState({
    producto_id: '',
    producto_nombre: '',
    order_id: '',
    unidades: '1',
    fecha: hoy()
  })

  const load = () => {
    Promise.all([window.api.ventas.list(), window.api.productos.list()]).then(([v, p]) => {
      setVentas(v as Venta[])
      setProductos(p as Producto[])
      setLoading(false)
    })
  }

  useEffect(() => { load() }, [])

  const setF = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }))

  const handleProductoChange = (id: string) => {
    const p = productos.find(p => p.id === id)
    setF('producto_id', id)
    if (p) setF('producto_nombre', p.nombre)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    await window.api.ventas.create({
      producto_id: form.producto_id || null,
      producto_nombre: form.producto_nombre || null,
      order_id: form.order_id || null,
      unidades: parseInt(form.unidades || '1'),
      fecha: form.fecha
    })
    setSaving(false)
    setShowForm(false)
    setForm({ producto_id: '', producto_nombre: '', order_id: '', unidades: '1', fecha: hoy() })
    load()
  }

  const handleDelete = async (id: string) => {
    if (!confirm(t('ventas.deleteConfirm'))) return
    await window.api.ventas.delete(id)
    load()
  }

  const totalUnidades = ventas.reduce((a, v) => a + v.unidades, 0)

  if (loading) {
    return (
      <motion.div {...page} className="p-6 max-w-4xl mx-auto">
        <div className="flex justify-between items-start mb-6">
          <div>
            <Skeleton className="h-7 w-28 mb-2" />
            <Skeleton className="h-4 w-48" />
          </div>
          <Skeleton className="h-10 w-40 rounded-xl" />
        </div>
        <Skeleton className="h-64 rounded-2xl" />
      </motion.div>
    )
  }

  return (
    <motion.div {...page} className="p-6 max-w-4xl mx-auto">
      {/* Header */}
      <div className="flex justify-between items-start mb-6">
        <div>
          <h1 className="text-xl font-bold text-slate-100 tracking-tight">{t('ventas.title')}</h1>
          <div className="text-sm text-slate-500 mt-1">
            {t('ventas.count', { count: ventas.length, units: totalUnidades })}
          </div>
        </div>
        <motion.button
          whileTap={{ scale: 0.96 }}
          onClick={() => setShowForm(!showForm)}
          className={showForm
            ? 'bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-slate-100 rounded-xl px-4 py-2.5 text-sm font-medium flex items-center gap-2 transition-colors duration-150'
            : 'bg-blue-600 hover:bg-blue-500 text-white rounded-xl px-4 py-2.5 text-sm font-semibold flex items-center gap-2 transition-colors duration-150'}
          style={showForm ? { border: '1px solid rgba(59,130,246,0.12)' } : { boxShadow: '0 4px 16px rgba(59,130,246,0.25)' }}
        >
          {showForm ? <X size={14} /> : <Plus size={14} />}
          {showForm ? t('common.cancel') : t('ventas.newSale')}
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
              style={{ border: '1px solid rgba(16,185,129,0.30)' }}
            >
              <div className="absolute top-0 left-0 right-0 h-px" style={{ background: 'linear-gradient(90deg, #10B981, #3B82F6)' }} />
              <div className="text-sm font-semibold text-emerald-400 mb-5">{t('ventas.registerManual')}</div>
              <form onSubmit={handleSubmit}>
                <div className="grid grid-cols-4 gap-3 mb-4">
                  <div className="col-span-2">
                    <label className={labelCls}>{t('ventas.product')}</label>
                    <select className={inputCls} style={inputStyle} value={form.producto_id} onChange={e => handleProductoChange(e.target.value)}>
                      <option value="">{t('common.unassigned')}</option>
                      {productos.map(p => <option key={p.id} value={p.id}>{p.nombre}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className={labelCls}>{t('ventas.units')}</label>
                    <input className={inputCls} style={inputStyle} type="number" min="1" required value={form.unidades} onChange={e => setF('unidades', e.target.value)} />
                  </div>
                  <div>
                    <label className={labelCls}>{t('ventas.date')}</label>
                    <input className={inputCls} style={inputStyle} type="date" required value={form.fecha} onChange={e => setF('fecha', e.target.value)} />
                  </div>
                  <div className="col-span-2">
                    <label className={labelCls}>{t('ventas.orderId')}</label>
                    <input className={inputCls} style={inputStyle} value={form.order_id} onChange={e => setF('order_id', e.target.value)} placeholder={t('common.optional')} />
                  </div>
                </div>
                <motion.button
                  type="submit"
                  whileTap={{ scale: 0.96 }}
                  disabled={saving}
                  className="bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl px-4 py-2.5 text-sm font-semibold flex items-center gap-2 transition-colors duration-150 disabled:opacity-50"
                  style={{ boxShadow: '0 4px 16px rgba(16,185,129,0.20)' }}
                >
                  {saving ? t('common.saving') : t('ventas.saveSale')}
                </motion.button>
              </form>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Table */}
      {ventas.length === 0 ? (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="rounded-2xl p-10 text-center"
          style={{ background: '#0D1525', border: '1px solid rgba(59,130,246,0.12)' }}
        >
          <ShoppingCart size={32} className="text-slate-500 mx-auto mb-3" />
          <div className="text-sm text-slate-500">{t('ventas.empty')}</div>
          <div className="text-xs text-slate-500 mt-1">{t('ventas.emptySub')}</div>
        </motion.div>
      ) : (
        <div
          className="bg-slate-900 rounded-2xl relative overflow-hidden"
          style={{ border: '1px solid rgba(59,130,246,0.12)' }}
        >
          <div className="absolute top-0 left-0 right-0 h-px" style={{ background: 'linear-gradient(90deg, #3B82F6, #8B5CF6)' }} />
          <div className="overflow-x-auto">
            <table className="w-full" style={{ borderCollapse: 'collapse' }}>
              <thead>
                <tr style={{ background: 'rgba(15,23,42,0.6)' }}>
                  <Th>{t('ventas.table.date')}</Th>
                  <Th>{t('ventas.table.product')}</Th>
                  <Th align="right">{t('ventas.table.units')}</Th>
                  <Th>{t('ventas.table.orderId')}</Th>
                  <Th>{t('ventas.table.origin')}</Th>
                  <Th></Th>
                </tr>
              </thead>
              <motion.tbody variants={containerVariants} initial="initial" animate="animate">
                {ventas.map(v => (
                  <motion.tr
                    key={v.id}
                    variants={itemVariants}
                    style={{ borderBottom: '1px solid rgba(59,130,246,0.06)' }}
                    className="hover:bg-slate-800/30 transition-colors"
                  >
                    <Td>{v.fecha || '—'}</Td>
                    <Td>{v.producto_nombre || <span className="text-slate-500">{t('common.unassigned')}</span>}</Td>
                    <Td align="right" mono>{v.unidades}</Td>
                    <Td mono>{v.order_id || '—'}</Td>
                    <Td>
                      <span className={
                        v.origen === 'manual'
                          ? 'text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-700/60 text-slate-400'
                          : 'text-[10px] font-semibold px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-400'
                      }>
                        {v.origen}
                      </span>
                    </Td>
                    <Td>
                      <motion.button
                        whileTap={{ scale: 0.92 }}
                        className="p-1.5 text-red-400 hover:bg-red-500/10 rounded-lg transition-colors"
                        onClick={() => handleDelete(v.id)}
                      >
                        <Trash2 size={13} />
                      </motion.button>
                    </Td>
                  </motion.tr>
                ))}
              </motion.tbody>
            </table>
          </div>
        </div>
      )}
    </motion.div>
  )
}

function Th({ children, align }: { children?: React.ReactNode; align?: 'right' }) {
  return (
    <th
      className="py-2.5 px-4 text-[10px] font-semibold text-slate-500 uppercase tracking-wider"
      style={{ textAlign: align || 'left' }}
    >
      {children}
    </th>
  )
}

function Td({ children, align, mono }: { children: React.ReactNode; align?: 'right'; mono?: boolean }) {
  return (
    <td
      className="py-2.5 px-4 text-xs"
      style={{
        textAlign: align || 'left',
        fontFamily: mono ? "'JetBrains Mono', monospace" : undefined,
        color: '#94A3B8'
      }}
    >
      {children}
    </td>
  )
}
