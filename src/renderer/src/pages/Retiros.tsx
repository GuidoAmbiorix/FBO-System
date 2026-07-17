import { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Plus, Trash2, DollarSign, X } from 'lucide-react'
import { nUSD, hoy } from '../lib/formatters'
import { useMotionValue, useTransform, animate as fmAnimate } from 'framer-motion'

interface Retiro {
  id: string
  monto_usd: number
  fecha: string
  nota: string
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

function AnimatedNumber({ value, prefix = 'US$', className = '' }: { value: number; prefix?: string; className?: string }) {
  const mv = useMotionValue(0)
  const display = useTransform(mv, (v) =>
    prefix + Math.abs(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  )
  useEffect(() => {
    const ctrl = fmAnimate(mv, value, { duration: 0.7, ease: 'easeOut' })
    return () => ctrl.stop()
  }, [value])
  return <motion.span className={className}>{display}</motion.span>
}

const inputCls = "w-full rounded-xl px-3 py-2.5 text-sm text-slate-100 placeholder:text-slate-600 focus:outline-none focus:ring-1 focus:ring-blue-500/40 transition-all duration-150 bg-slate-800/60"
const inputStyle = { border: '1px solid rgba(59,130,246,0.15)' }
const labelCls = "text-xs text-slate-400 font-medium mb-1 block"

export default function Retiros() {
  const [retiros, setRetiros] = useState<Retiro[]>([])
  const [tasa, setTasa] = useState(60)
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState({
    monto_usd: '',
    fecha: hoy(),
    nota: ''
  })

  const load = () => {
    Promise.all([window.api.retiros.list(), window.api.config.get()]).then(([r, cfg]) => {
      setRetiros(r as Retiro[])
      setTasa(parseFloat((cfg as Record<string, string>).tasa_usd_dop || '60'))
      setLoading(false)
    })
  }

  useEffect(() => { load() }, [])

  const setF = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }))

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    await window.api.retiros.create({
      monto_usd: parseFloat(form.monto_usd || '0'),
      fecha: form.fecha,
      nota: form.nota
    })
    setSaving(false)
    setShowForm(false)
    setForm({ monto_usd: '', fecha: hoy(), nota: '' })
    load()
  }

  const handleDelete = async (id: string) => {
    if (!confirm('¿Eliminar este retiro?')) return
    await window.api.retiros.delete(id)
    load()
  }

  const total = retiros.reduce((a, r) => a + r.monto_usd, 0)

  if (loading) {
    return (
      <motion.div {...page} className="p-6 max-w-4xl mx-auto">
        <div className="flex justify-between items-start mb-6">
          <div>
            <Skeleton className="h-7 w-28 mb-2" />
            <Skeleton className="h-4 w-56" />
          </div>
          <Skeleton className="h-10 w-40 rounded-xl" />
        </div>
        <div className="grid grid-cols-3 gap-3 mb-3.5">
          {[...Array(3)].map((_, i) => <Skeleton key={i} className="h-24 rounded-2xl" />)}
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
          <h1 className="text-xl font-bold text-slate-100 tracking-tight">Retiros</h1>
          <div className="text-sm text-slate-500 mt-1">
            {retiros.length} retiros · Total:{' '}
            <span className="font-mono text-emerald-400">{nUSD(total)}</span>
            {' '}≈ RD${(total * tasa).toLocaleString('en-US', { maximumFractionDigits: 0 })}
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
          {showForm ? 'Cancelar' : 'Registrar retiro'}
        </motion.button>
      </div>

      {/* Summary KPIs */}
      {retiros.length > 0 && (
        <div className="grid grid-cols-3 gap-3 mb-3.5">
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.05 }}
            whileHover={{ y: -2 }}
            className="bg-slate-900 rounded-2xl p-4 relative overflow-hidden"
            style={{ border: '1px solid rgba(59,130,246,0.12)' }}
          >
            <div className="absolute top-0 left-0 right-0 h-px" style={{ background: 'linear-gradient(90deg, #10B981, #3B82F6)' }} />
            <div className="text-[11px] text-slate-500 mb-2">Total retirado (USD)</div>
            <div className="font-mono text-xl font-semibold text-emerald-400">
              <AnimatedNumber value={total} />
            </div>
          </motion.div>
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            whileHover={{ y: -2 }}
            className="bg-slate-900 rounded-2xl p-4 relative overflow-hidden"
            style={{ border: '1px solid rgba(59,130,246,0.12)' }}
          >
            <div className="absolute top-0 left-0 right-0 h-px" style={{ background: 'linear-gradient(90deg, #F59E0B, #EF4444)' }} />
            <div className="text-[11px] text-slate-500 mb-2">Total retirado (DOP)</div>
            <div className="font-mono text-xl font-semibold text-amber-400">
              <AnimatedNumber value={total * tasa} prefix="RD$" />
            </div>
          </motion.div>
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.15 }}
            whileHover={{ y: -2 }}
            className="bg-slate-900 rounded-2xl p-4 relative overflow-hidden"
            style={{ border: '1px solid rgba(59,130,246,0.12)' }}
          >
            <div className="absolute top-0 left-0 right-0 h-px" style={{ background: 'linear-gradient(90deg, #3B82F6, #8B5CF6)' }} />
            <div className="text-[11px] text-slate-500 mb-2">Número de retiros</div>
            <div className="font-mono text-xl font-semibold text-blue-400">{retiros.length}</div>
          </motion.div>
        </div>
      )}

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
              <div className="text-sm font-semibold text-emerald-400 mb-5">Registrar retiro</div>
              <form onSubmit={handleSubmit}>
                <div className="grid grid-cols-2 gap-3 mb-3">
                  <div>
                    <label className={labelCls}>Monto (US$)</label>
                    <input
                      className={inputCls}
                      style={inputStyle}
                      type="number"
                      step="0.01"
                      min="0.01"
                      required
                      value={form.monto_usd}
                      onChange={e => setF('monto_usd', e.target.value)}
                      placeholder="0.00"
                    />
                    {form.monto_usd && tasa > 0 && (
                      <div className="text-[11px] text-slate-500 mt-1">
                        ≈ RD${(parseFloat(form.monto_usd) * tasa).toLocaleString('en-US', { maximumFractionDigits: 0 })}
                      </div>
                    )}
                  </div>
                  <div>
                    <label className={labelCls}>Fecha</label>
                    <input className={inputCls} style={inputStyle} type="date" required value={form.fecha} onChange={e => setF('fecha', e.target.value)} />
                  </div>
                  <div className="col-span-2">
                    <label className={labelCls}>Nota</label>
                    <input className={inputCls} style={inputStyle} value={form.nota} onChange={e => setF('nota', e.target.value)} placeholder="Descripción del retiro..." />
                  </div>
                </div>
                <motion.button
                  type="submit"
                  whileTap={{ scale: 0.96 }}
                  disabled={saving}
                  className="bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl px-4 py-2.5 text-sm font-semibold flex items-center gap-2 transition-colors duration-150 disabled:opacity-50"
                  style={{ boxShadow: '0 4px 16px rgba(16,185,129,0.20)' }}
                >
                  {saving ? 'Guardando...' : 'Registrar retiro'}
                </motion.button>
              </form>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Table */}
      {retiros.length === 0 ? (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="rounded-2xl p-10 text-center"
          style={{ background: '#0D1525', border: '1px solid rgba(59,130,246,0.12)' }}
        >
          <DollarSign size={32} className="text-slate-500 mx-auto mb-3" />
          <div className="text-sm text-slate-500">No hay retiros registrados.</div>
        </motion.div>
      ) : (
        <div
          className="bg-slate-900 rounded-2xl relative overflow-hidden"
          style={{ border: '1px solid rgba(59,130,246,0.12)' }}
        >
          <div className="absolute top-0 left-0 right-0 h-px" style={{ background: 'linear-gradient(90deg, #10B981, #3B82F6)' }} />
          <div className="overflow-x-auto">
            <table className="w-full" style={{ borderCollapse: 'collapse' }}>
              <thead>
                <tr style={{ background: 'rgba(15,23,42,0.6)' }}>
                  <Th>Fecha</Th>
                  <Th align="right">Monto USD</Th>
                  <Th align="right">Monto DOP</Th>
                  <Th>Nota</Th>
                  <Th></Th>
                </tr>
              </thead>
              <motion.tbody variants={containerVariants} initial="initial" animate="animate">
                {retiros.map(r => (
                  <motion.tr
                    key={r.id}
                    variants={itemVariants}
                    style={{ borderBottom: '1px solid rgba(59,130,246,0.06)' }}
                    className="hover:bg-slate-800/30 transition-colors"
                  >
                    <Td>{r.fecha}</Td>
                    <Td align="right" mono color="#10B981" weight={600}>{nUSD(r.monto_usd)}</Td>
                    <Td align="right" mono color="#F59E0B">
                      RD${(r.monto_usd * tasa).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </Td>
                    <Td>{r.nota || <span className="text-slate-500">—</span>}</Td>
                    <Td>
                      <motion.button
                        whileTap={{ scale: 0.92 }}
                        className="p-1.5 text-red-400 hover:bg-red-500/10 rounded-lg transition-colors"
                        onClick={() => handleDelete(r.id)}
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

function Td({ children, align, mono, color, weight }: { children: React.ReactNode; align?: 'right'; mono?: boolean; color?: string; weight?: number }) {
  return (
    <td
      className="py-2.5 px-4 text-xs"
      style={{
        textAlign: align || 'left',
        fontFamily: mono ? "'JetBrains Mono', monospace" : undefined,
        color: color || '#94A3B8',
        fontWeight: weight
      }}
    >
      {children}
    </td>
  )
}
