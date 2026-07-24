import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { motion, AnimatePresence } from 'framer-motion'
import { Plus, Trash2, Wallet, X, Edit3, Check } from 'lucide-react'
import { nUSD, hoy } from '../lib/formatters'
import { getCountry, needsExchangeRate } from '../lib/countries'

interface Gasto {
  id: string
  categoria: string
  descripcion: string
  monto: number
  moneda: string
  envio_dop: number
  etiqueta_usd: number
  fecha: string
}

const CATEGORIA_KEYS = [
  'envio-fba',
  'etiquetas',
  'publicidad',
  'herramientas',
  'empaque',
  'legal',
  'otro'
]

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

const emptyForm = () => ({
  categoria: 'envio-fba',
  descripcion: '',
  monto: '',
  moneda: 'USD',
  envio_dop: '',
  etiqueta_usd: '',
  fecha: hoy()
})

export default function Gastos() {
  const { t } = useTranslation()
  const [gastos, setGastos] = useState<Gasto[]>([])
  const [tasa, setTasa] = useState(60)
  const [pais, setPais] = useState('US')
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [saving, setSaving] = useState(false)
  const [editId, setEditId] = useState<string | null>(null)
  const [form, setForm] = useState(emptyForm())

  const load = () => {
    Promise.all([window.api.gastos.list(), window.api.config.get()]).then(([g, cfg]) => {
      setGastos(g as Gasto[])
      const c = cfg as Record<string, string>
      setTasa(parseFloat(c.tasa_usd_dop || '60'))
      setPais(c.pais || 'US')
      setLoading(false)
    })
  }

  useEffect(() => { load() }, [])

  const setF = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }))

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    const data = {
      categoria: form.categoria,
      descripcion: form.descripcion,
      monto: parseFloat(form.monto || '0'),
      moneda: form.moneda,
      envio_dop: parseFloat(form.envio_dop || '0'),
      etiqueta_usd: parseFloat(form.etiqueta_usd || '0'),
      fecha: form.fecha
    }
    if (editId) {
      await window.api.gastos.update(editId, data)
    } else {
      await window.api.gastos.create(data)
    }
    setSaving(false)
    setShowForm(false)
    setEditId(null)
    setForm(emptyForm())
    load()
  }

  const handleDelete = async (id: string) => {
    if (!confirm(t('gastos.deleteConfirm'))) return
    await window.api.gastos.delete(id)
    load()
  }

  const handleEdit = (g: Gasto) => {
    setForm({
      categoria: g.categoria,
      descripcion: g.descripcion,
      monto: String(g.monto),
      moneda: g.moneda,
      envio_dop: String(g.envio_dop),
      etiqueta_usd: String(g.etiqueta_usd),
      fecha: g.fecha
    })
    setEditId(g.id)
    setShowForm(true)
  }

  const toUSD = (g: Gasto) => {
    if (g.categoria === 'envio-fba') {
      return (tasa > 0 ? g.envio_dop / tasa : 0) + g.etiqueta_usd
    }
    return g.moneda === 'DOP' ? (tasa > 0 ? g.monto / tasa : 0) : g.monto
  }

  const totalUSD = gastos.reduce((a, g) => a + toUSD(g), 0)
  const catLabel = (val: string) => t(`gastos.categories.${val}`, { defaultValue: val })

  if (loading) {
    return (
      <motion.div {...page} className="p-6 max-w-4xl mx-auto">
        <div className="flex justify-between items-start mb-6">
          <div>
            <Skeleton className="h-7 w-44 mb-2" />
            <Skeleton className="h-4 w-56" />
          </div>
          <Skeleton className="h-10 w-36 rounded-xl" />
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
          <h1 className="text-xl font-bold text-slate-100 tracking-tight">{t('gastos.title')}</h1>
          <div className="text-sm text-slate-500 mt-1">
            {gastos.length} {t('gastos.title').toLowerCase()} · Total: <span className="font-mono text-red-400">{nUSD(totalUSD)}</span>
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
          {showForm ? t('common.cancel') : t('gastos.addExpense')}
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
              style={{ border: '1px solid rgba(245,158,11,0.30)' }}
            >
              <div className="absolute top-0 left-0 right-0 h-px" style={{ background: 'linear-gradient(90deg, #F59E0B, #EF4444)' }} />
              <div className="text-sm font-semibold text-amber-400 mb-5">
                {editId ? t('gastos.editExpense') : t('gastos.newExpense')}
              </div>
              <form onSubmit={handleSubmit}>
                <div className="grid grid-cols-3 gap-3 mb-3">
                  <div className="col-span-1">
                    <label className={labelCls}>{t('gastos.category')}</label>
                    <select className={inputCls} style={inputStyle} value={form.categoria} onChange={e => setF('categoria', e.target.value)}>
                      {CATEGORIA_KEYS.map(key => (
                        <option key={key} value={key}>{t(`gastos.categories.${key}`)}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className={labelCls}>{t('gastos.date')}</label>
                    <input className={inputCls} style={inputStyle} type="date" required value={form.fecha} onChange={e => setF('fecha', e.target.value)} />
                  </div>
                  <div>
                    <label className={labelCls}>{t('gastos.currency')}</label>
                    <select
                      className={inputCls}
                      style={inputStyle}
                      value={form.moneda}
                      onChange={e => setF('moneda', e.target.value)}
                      disabled={form.categoria === 'envio-fba'}
                    >
                      <option value="USD">USD</option>
                      {needsExchangeRate(pais) && <option value="DOP">{getCountry(pais).currency}</option>}
                    </select>
                  </div>
                </div>

                {form.categoria === 'envio-fba' ? (
                  <div className="grid grid-cols-2 gap-3 mb-3">
                    <div>
                      <label className={labelCls}>{t('gastos.shippingCost', { symbol: getCountry(pais).symbol })}</label>
                      <input className={inputCls} style={inputStyle} type="number" step="0.01" value={form.envio_dop} onChange={e => setF('envio_dop', e.target.value)} placeholder="0.00" />
                    </div>
                    <div>
                      <label className={labelCls}>{t('gastos.labelsCost')}</label>
                      <input className={inputCls} style={inputStyle} type="number" step="0.01" value={form.etiqueta_usd} onChange={e => setF('etiqueta_usd', e.target.value)} placeholder="0.00" />
                    </div>
                  </div>
                ) : (
                  <div className="mb-3">
                    <label className={labelCls}>{t('gastos.amount')} ({form.moneda})</label>
                    <input className={inputCls} style={inputStyle} type="number" step="0.01" required value={form.monto} onChange={e => setF('monto', e.target.value)} placeholder="0.00" />
                  </div>
                )}

                <div className="mb-4">
                  <label className={labelCls}>{t('gastos.description')}</label>
                  <input className={inputCls} style={inputStyle} value={form.descripcion} onChange={e => setF('descripcion', e.target.value)} placeholder={t('gastos.descriptionPlaceholder')} />
                </div>

                <div className="flex gap-3">
                  <motion.button
                    type="submit"
                    whileTap={{ scale: 0.96 }}
                    disabled={saving}
                    className="bg-amber-600 hover:bg-amber-500 text-white rounded-xl px-4 py-2.5 text-sm font-semibold flex items-center gap-2 transition-colors duration-150 disabled:opacity-50"
                    style={{ boxShadow: '0 4px 16px rgba(245,158,11,0.20)' }}
                  >
                    <Check size={14} />
                    {saving ? t('common.saving') : (editId ? t('common.update') : t('gastos.saveExpense'))}
                  </motion.button>
                </div>
              </form>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Table */}
      {gastos.length === 0 ? (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="rounded-2xl p-10 text-center"
          style={{ background: '#0D1525', border: '1px solid rgba(59,130,246,0.12)' }}
        >
          <Wallet size={32} className="text-slate-500 mx-auto mb-3" />
          <div className="text-sm text-slate-500">{t('gastos.empty')}</div>
        </motion.div>
      ) : (
        <div
          className="bg-slate-900 rounded-2xl relative overflow-hidden"
          style={{ border: '1px solid rgba(59,130,246,0.12)' }}
        >
          <div className="absolute top-0 left-0 right-0 h-px" style={{ background: 'linear-gradient(90deg, #F59E0B, #EF4444)' }} />
          <div className="overflow-x-auto">
            <table className="w-full" style={{ borderCollapse: 'collapse' }}>
              <thead>
                <tr style={{ background: 'rgba(15,23,42,0.6)' }}>
                  <Th>{t('gastos.table.date')}</Th>
                  <Th>{t('gastos.table.category')}</Th>
                  <Th>{t('gastos.table.description')}</Th>
                  <Th align="right">{t('gastos.table.originalAmount')}</Th>
                  <Th align="right">{t('gastos.table.inUSD')}</Th>
                  <Th></Th>
                </tr>
              </thead>
              <motion.tbody variants={containerVariants} initial="initial" animate="animate">
                {gastos.map(g => (
                  <motion.tr
                    key={g.id}
                    variants={itemVariants}
                    style={{ borderBottom: '1px solid rgba(59,130,246,0.06)' }}
                    className="hover:bg-slate-800/30 transition-colors"
                  >
                    <Td>{g.fecha}</Td>
                    <Td>
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-400">
                        {catLabel(g.categoria)}
                      </span>
                    </Td>
                    <Td>{g.descripcion || <span className="text-slate-500">—</span>}</Td>
                    <Td align="right" mono>
                      {g.categoria === 'envio-fba'
                        ? `${getCountry(pais).symbol}${g.envio_dop.toLocaleString()} + US$${g.etiqueta_usd}`
                        : `${g.moneda === 'DOP' ? getCountry(pais).symbol : 'US$'}${g.monto.toLocaleString('en-US', { maximumFractionDigits: 2 })}`
                      }
                    </Td>
                    <Td align="right" mono color="#EF4444">{nUSD(toUSD(g))}</Td>
                    <Td>
                      <div className="flex gap-1">
                        <motion.button
                          whileTap={{ scale: 0.92 }}
                          className="p-1.5 text-slate-500 hover:text-blue-400 hover:bg-slate-800 rounded-lg transition-colors"
                          onClick={() => handleEdit(g)}
                        >
                          <Edit3 size={13} />
                        </motion.button>
                        <motion.button
                          whileTap={{ scale: 0.92 }}
                          className="p-1.5 text-red-400 hover:bg-red-500/10 rounded-lg transition-colors"
                          onClick={() => handleDelete(g.id)}
                        >
                          <Trash2 size={13} />
                        </motion.button>
                      </div>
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
