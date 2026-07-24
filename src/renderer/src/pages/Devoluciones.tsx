import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { motion, AnimatePresence } from 'framer-motion'
import { Plus, Trash2, TrendingDown, X } from 'lucide-react'
import { nUSD, hoy } from '../lib/formatters'

interface Devolucion {
  id: string
  producto_id: string | null
  monto_usd: number
  fecha: string
  nota: string
}

interface Producto {
  id: string
  nombre: string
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

export default function Devoluciones() {
  const { t } = useTranslation()
  const [devoluciones, setDevoluciones] = useState<Devolucion[]>([])
  const [productos, setProductos] = useState<Producto[]>([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState({
    producto_id: '',
    monto_usd: '',
    fecha: hoy(),
    nota: ''
  })

  const load = () => {
    Promise.all([window.api.devoluciones.list(), window.api.productos.list()]).then(([d, p]) => {
      setDevoluciones(d as Devolucion[])
      setProductos(p as Producto[])
      setLoading(false)
    })
  }

  useEffect(() => { load() }, [])

  const setF = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }))

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    await window.api.devoluciones.create({
      producto_id: form.producto_id || null,
      monto_usd: parseFloat(form.monto_usd || '0'),
      fecha: form.fecha,
      nota: form.nota
    })
    setSaving(false)
    setShowForm(false)
    setForm({ producto_id: '', monto_usd: '', fecha: hoy(), nota: '' })
    load()
  }

  const handleDelete = async (id: string) => {
    if (!confirm(t('devoluciones.deleteConfirm'))) return
    await window.api.devoluciones.delete(id)
    load()
  }

  const totalDev = devoluciones.reduce((a, d) => a + d.monto_usd, 0)

  const productoNombre = (id: string | null) => {
    if (!id) return null
    return productos.find(p => p.id === id)?.nombre || id
  }

  if (loading) {
    return (
      <motion.div {...page} className="p-6 max-w-4xl mx-auto">
        <div className="flex justify-between items-start mb-6">
          <div>
            <Skeleton className="h-7 w-36 mb-2" />
            <Skeleton className="h-4 w-52" />
          </div>
          <Skeleton className="h-10 w-48 rounded-xl" />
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
          <h1 className="text-xl font-bold text-slate-100 tracking-tight">{t('devoluciones.title')}</h1>
          <div className="text-sm text-slate-500 mt-1">
            {t('devoluciones.count', { count: devoluciones.length, amount: <span key="amt" className="font-mono text-red-400">{nUSD(totalDev)}</span> })}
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
          {showForm ? t('common.cancel') : t('devoluciones.registerReturn')}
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
              style={{ border: '1px solid rgba(239,68,68,0.30)' }}
            >
              <div className="absolute top-0 left-0 right-0 h-px" style={{ background: 'linear-gradient(90deg, #EF4444, #8B5CF6)' }} />
              <div className="text-sm font-semibold text-red-400 mb-5">{t('devoluciones.newReturn')}</div>
              <form onSubmit={handleSubmit}>
                <div className="grid grid-cols-3 gap-3 mb-3">
                  <div className="col-span-1">
                    <label className={labelCls}>{t('devoluciones.product')}</label>
                    <select className={inputCls} style={inputStyle} value={form.producto_id} onChange={e => setF('producto_id', e.target.value)}>
                      <option value="">{t('common.unassigned')}</option>
                      {productos.map(p => <option key={p.id} value={p.id}>{p.nombre}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className={labelCls}>{t('devoluciones.amount')}</label>
                    <input className={inputCls} style={inputStyle} type="number" step="0.01" required value={form.monto_usd} onChange={e => setF('monto_usd', e.target.value)} placeholder="0.00" />
                  </div>
                  <div>
                    <label className={labelCls}>{t('common.date')}</label>
                    <input className={inputCls} style={inputStyle} type="date" required value={form.fecha} onChange={e => setF('fecha', e.target.value)} />
                  </div>
                  <div className="col-span-3">
                    <label className={labelCls}>{t('devoluciones.note')}</label>
                    <input className={inputCls} style={inputStyle} value={form.nota} onChange={e => setF('nota', e.target.value)} placeholder={t('devoluciones.notePlaceholder')} />
                  </div>
                </div>
                <motion.button
                  type="submit"
                  whileTap={{ scale: 0.96 }}
                  disabled={saving}
                  className="bg-red-600 hover:bg-red-500 text-white rounded-xl px-4 py-2.5 text-sm font-semibold flex items-center gap-2 transition-colors duration-150 disabled:opacity-50"
                  style={{ boxShadow: '0 4px 16px rgba(239,68,68,0.20)' }}
                >
                  {saving ? t('common.saving') : t('devoluciones.saveReturn')}
                </motion.button>
              </form>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Table */}
      {devoluciones.length === 0 ? (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="rounded-2xl p-10 text-center"
          style={{ background: '#0D1525', border: '1px solid rgba(59,130,246,0.12)' }}
        >
          <TrendingDown size={32} className="text-slate-500 mx-auto mb-3" />
          <div className="text-sm text-slate-500">{t('devoluciones.empty')}</div>
        </motion.div>
      ) : (
        <div
          className="bg-slate-900 rounded-2xl relative overflow-hidden"
          style={{ border: '1px solid rgba(59,130,246,0.12)' }}
        >
          <div className="absolute top-0 left-0 right-0 h-px" style={{ background: 'linear-gradient(90deg, #EF4444, #8B5CF6)' }} />
          <div className="overflow-x-auto">
            <table className="w-full" style={{ borderCollapse: 'collapse' }}>
              <thead>
                <tr style={{ background: 'rgba(15,23,42,0.6)' }}>
                  <Th>{t('devoluciones.table.date')}</Th>
                  <Th>{t('devoluciones.table.product')}</Th>
                  <Th align="right">{t('devoluciones.table.amount')}</Th>
                  <Th>{t('devoluciones.table.note')}</Th>
                  <Th></Th>
                </tr>
              </thead>
              <motion.tbody variants={containerVariants} initial="initial" animate="animate">
                {devoluciones.map(d => (
                  <motion.tr
                    key={d.id}
                    variants={itemVariants}
                    style={{ borderBottom: '1px solid rgba(59,130,246,0.06)' }}
                    className="hover:bg-slate-800/30 transition-colors"
                  >
                    <Td>{d.fecha}</Td>
                    <Td>{productoNombre(d.producto_id) || <span className="text-slate-500">—</span>}</Td>
                    <Td align="right" mono color="#EF4444">{nUSD(d.monto_usd)}</Td>
                    <Td>{d.nota || <span className="text-slate-500">—</span>}</Td>
                    <Td>
                      <motion.button
                        whileTap={{ scale: 0.92 }}
                        className="p-1.5 text-red-400 hover:bg-red-500/10 rounded-lg transition-colors"
                        onClick={() => handleDelete(d.id)}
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

function Td({ children, align, mono, color }: { children: React.ReactNode; align?: 'right'; mono?: boolean; color?: string }) {
  return (
    <td
      className="py-2.5 px-4 text-xs"
      style={{
        textAlign: align || 'left',
        fontFamily: mono ? "'JetBrains Mono', monospace" : undefined,
        color: color || '#94A3B8'
      }}
    >
      {children}
    </td>
  )
}
