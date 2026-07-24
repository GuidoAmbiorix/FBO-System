import { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Plus, Trash2, Check, X, AlertTriangle, Clock, DollarSign } from 'lucide-react'
import { nUSD } from '../lib/formatters'
import { useTranslation } from 'react-i18next'

const page = { initial: { opacity: 0, y: 8 }, animate: { opacity: 1, y: 0, transition: { duration: 0.2 } } }

interface Reembolso {
  id: string
  producto_id: string | null
  producto_nombre: string
  tipo: string
  unidades: number
  monto_estimado_usd: number
  monto_recibido_usd: number
  fecha_incidente: string
  fecha_limite: string
  estado: string
  notas: string
  creado_en: string
}

const TIPOS_DIAS: Record<string, { dias: number; color: string }> = {
  perdida_almacen:           { dias: 540, color: '#EF4444' },
  dano_almacen:              { dias: 540, color: '#F59E0B' },
  devolucion_no_reembolsada: { dias: 60,  color: '#8B5CF6' },
  cobro_incorrecto:          { dias: 90,  color: '#3B82F6' },
  otro:                      { dias: 180, color: '#64748B' },
}

const ESTADOS_COLORS = {
  pendiente: { color: '#F59E0B', bg: 'rgba(251,191,36,0.1)' },
  reclamado: { color: '#3B82F6', bg: 'rgba(59,130,246,0.1)' },
  recibido:  { color: '#10B981', bg: 'rgba(16,185,129,0.1)' },
  rechazado: { color: '#EF4444', bg: 'rgba(239,68,68,0.1)' },
}

const inputCls = "w-full rounded-xl px-3 py-2.5 text-sm text-slate-100 placeholder:text-slate-600 focus:outline-none focus:ring-1 focus:ring-blue-500/40 bg-slate-800/60"
const inputStyle = { border: '1px solid rgba(59,130,246,0.15)' }
const labelCls = "text-xs text-slate-400 font-medium mb-1.5 block"

function emptyForm() {
  return {
    producto_nombre: '',
    tipo: 'perdida_almacen',
    unidades: '1',
    monto_estimado_usd: '',
    fecha_incidente: new Date().toISOString().slice(0, 10),
    notas: ''
  }
}

export default function Reembolsos() {
  const { t } = useTranslation()
  const [items, setItems] = useState<Reembolso[]>([])
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState(emptyForm())
  const [saving, setSaving] = useState(false)
  const [filter, setFilter] = useState<'todos' | 'pendiente' | 'reclamado' | 'recibido' | 'rechazado'>('todos')

  const load = async () => {
    const data = await window.api.reembolsos.list()
    setItems(data as Reembolso[])
  }

  useEffect(() => { load() }, [])

  const setF = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }))

  const diasLimite = TIPOS_DIAS[form.tipo]?.dias || 180
  const fechaLimiteCalc = new Date(new Date(form.fecha_incidente).getTime() + diasLimite * 86400000).toISOString().slice(0, 10)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    await window.api.reembolsos.create({
      producto_nombre: form.producto_nombre,
      tipo: form.tipo,
      unidades: parseInt(form.unidades || '1'),
      monto_estimado_usd: parseFloat(form.monto_estimado_usd || '0'),
      fecha_incidente: form.fecha_incidente,
      notas: form.notas
    })
    setSaving(false)
    setForm(emptyForm())
    setShowForm(false)
    load()
  }

  const handleEstado = async (id: string, estado: string) => {
    await window.api.reembolsos.update(id, { estado })
    load()
  }

  const handleDelete = async (id: string) => {
    if (!confirm(t('reembolsos.deleteConfirm'))) return
    await window.api.reembolsos.delete(id)
    load()
  }

  const hoy = new Date().toISOString().slice(0, 10)
  const en30 = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10)

  const filtered = filter === 'todos' ? items : items.filter(r => r.estado === filter)
  const pendientes = items.filter(r => r.estado === 'pendiente')
  const vencidos = pendientes.filter(r => r.fecha_limite < hoy)
  const proximos = pendientes.filter(r => r.fecha_limite >= hoy && r.fecha_limite <= en30)
  const totalEstimado = pendientes.reduce((a, r) => a + r.monto_estimado_usd, 0)
  const totalRecibido = items.filter(r => r.estado === 'recibido').reduce((a, r) => a + r.monto_recibido_usd, 0)

  function diasRestantes(fechaLimite: string) {
    const diff = new Date(fechaLimite).getTime() - Date.now()
    return Math.floor(diff / 86400000)
  }

  const TIPOS_LABELS: Record<string, string> = {
    perdida_almacen:           t('reembolsos.form.types.perdida_fba'),
    dano_almacen:              t('reembolsos.form.types.danio_fba'),
    devolucion_no_reembolsada: t('reembolsos.form.types.devolucion_no_reembolsada'),
    cobro_incorrecto:          t('reembolsos.form.types.cobro_incorrecto'),
    otro:                      t('reembolsos.form.types.otro'),
  }

  const ESTADOS_LABELS: Record<string, string> = {
    pendiente: t('reembolsos.filter.pending'),
    reclamado: t('reembolsos.filter.claimed'),
    recibido:  t('reembolsos.filter.received'),
    rechazado: t('reembolsos.filter.rejected'),
  }

  return (
    <motion.div {...page} className="p-6 w-full">
      {/* Header */}
      <div className="flex justify-between items-start mb-6">
        <div>
          <h1 className="text-xl font-bold text-slate-100">{t('reembolsos.title')}</h1>
          <p className="text-sm text-slate-500 mt-1">{t('reembolsos.subtitle')}</p>
        </div>
        <motion.button
          whileTap={{ scale: 0.95 }}
          onClick={() => setShowForm(s => !s)}
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white"
          style={{ background: 'linear-gradient(135deg, #2563EB, #1D4ED8)' }}
        >
          <Plus size={15} /> {t('reembolsos.newClaim')}
        </motion.button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-4 gap-3 mb-6">
        {[
          { label: t('reembolsos.pendingClaim'), value: nUSD(totalEstimado), color: '#F59E0B', sub: `${pendientes.length} ${t('reembolsos.newClaim').toLowerCase()}` },
          { label: t('reembolsos.recovered'),    value: nUSD(totalRecibido), color: '#10B981', sub: t('reembolsos.totalReceived') },
          { label: t('reembolsos.expired'),       value: String(vencidos.length), color: '#EF4444', sub: t('reembolsos.deadlineExpired') },
          { label: t('reembolsos.expiringIn30'),  value: String(proximos.length), color: '#F59E0B', sub: t('reembolsos.actSoon') },
        ].map(s => (
          <div key={s.label} className="rounded-2xl p-4" style={{ background: '#0D1525', border: '1px solid rgba(59,130,246,0.12)' }}>
            <div className="text-[10px] text-slate-500 mb-1">{s.label}</div>
            <div className="font-mono text-xl font-bold" style={{ color: s.color }}>{s.value}</div>
            <div className="text-[10px] text-slate-600 mt-0.5">{s.sub}</div>
          </div>
        ))}
      </div>

      {/* Alerts */}
      {vencidos.length > 0 && (
        <div className="mb-4 px-4 py-3 rounded-xl flex items-center gap-2 text-sm"
          style={{ background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.2)', color: '#F87171' }}>
          <AlertTriangle size={14} />
          {t('reembolsos.alertExpired', { count: vencidos.length })}
        </div>
      )}
      {proximos.length > 0 && (
        <div className="mb-4 px-4 py-3 rounded-xl flex items-center gap-2 text-sm"
          style={{ background: 'rgba(251,191,36,0.08)', border: '1px solid rgba(251,191,36,0.2)', color: '#FCD34D' }}>
          <Clock size={14} />
          {t('reembolsos.alertExpiring', { count: proximos.length })}
        </div>
      )}

      {/* Form */}
      <AnimatePresence>
        {showForm && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden mb-6"
          >
            <div className="rounded-2xl p-5 relative overflow-hidden" style={{ background: '#0D1525', border: '1px solid rgba(59,130,246,0.18)' }}>
              <div className="absolute top-0 left-0 right-0 h-px" style={{ background: 'linear-gradient(90deg, #3B82F6, #8B5CF6)' }} />
              <div className="text-sm font-semibold text-slate-200 mb-4">{t('reembolsos.form.title')}</div>
              <form onSubmit={handleSubmit}>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className={labelCls}>{t('reembolsos.form.productDesc')}</label>
                    <input className={inputCls} style={inputStyle} value={form.producto_nombre} onChange={e => setF('producto_nombre', e.target.value)} placeholder={t('reembolsos.form.productPlaceholder')} required />
                  </div>
                  <div>
                    <label className={labelCls}>{t('reembolsos.form.claimType')}</label>
                    <select className={inputCls} style={inputStyle} value={form.tipo} onChange={e => setF('tipo', e.target.value)}>
                      {Object.keys(TIPOS_DIAS).map(k => (
                        <option key={k} value={k}>{TIPOS_LABELS[k]}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className={labelCls}>{t('reembolsos.form.incidentDate')}</label>
                    <input className={inputCls} style={inputStyle} type="date" value={form.fecha_incidente} onChange={e => setF('fecha_incidente', e.target.value)} required />
                  </div>
                  <div>
                    <label className={labelCls}>{t('reembolsos.form.deadline')}</label>
                    <div className="px-3 py-2.5 rounded-xl text-sm font-mono text-amber-400" style={{ background: 'rgba(251,191,36,0.08)', border: '1px solid rgba(251,191,36,0.2)' }}>
                      {fechaLimiteCalc} <span className="text-slate-500 font-sans text-xs">({diasLimite} {t('reembolsos.form.days')})</span>
                    </div>
                  </div>
                  <div>
                    <label className={labelCls}>{t('reembolsos.form.units')}</label>
                    <input className={inputCls} style={inputStyle} type="number" min="1" value={form.unidades} onChange={e => setF('unidades', e.target.value)} />
                  </div>
                  <div>
                    <label className={labelCls}>{t('reembolsos.form.estimatedAmount')}</label>
                    <input className={inputCls} style={inputStyle} type="number" step="0.01" min="0" value={form.monto_estimado_usd} onChange={e => setF('monto_estimado_usd', e.target.value)} placeholder="0.00" />
                  </div>
                  <div className="col-span-2">
                    <label className={labelCls}>{t('reembolsos.form.notes')}</label>
                    <input className={inputCls} style={inputStyle} value={form.notas} onChange={e => setF('notas', e.target.value)} placeholder={t('reembolsos.form.notesPlaceholder')} />
                  </div>
                </div>
                <div className="flex gap-3 mt-4">
                  <motion.button whileTap={{ scale: 0.95 }} type="submit" disabled={saving}
                    className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white disabled:opacity-50"
                    style={{ background: 'linear-gradient(135deg, #2563EB, #1D4ED8)' }}>
                    <Check size={14} /> {t('reembolsos.form.save')}
                  </motion.button>
                  <button type="button" onClick={() => setShowForm(false)} className="px-4 py-2.5 rounded-xl text-sm text-slate-500 hover:text-slate-300"
                    style={{ border: '1px solid rgba(59,130,246,0.12)' }}>
                    {t('reembolsos.form.cancel')}
                  </button>
                </div>
              </form>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Filter tabs */}
      <div className="flex gap-2 mb-4">
        {(['todos', 'pendiente', 'reclamado', 'recibido', 'rechazado'] as const).map(f => (
          <button key={f} onClick={() => setFilter(f)}
            className="px-3 py-1.5 rounded-lg text-xs font-semibold capitalize transition-all"
            style={{
              background: filter === f ? 'rgba(59,130,246,0.15)' : 'rgba(255,255,255,0.03)',
              color: filter === f ? '#93C5FD' : '#64748B',
              border: filter === f ? '1px solid rgba(59,130,246,0.3)' : '1px solid rgba(255,255,255,0.06)'
            }}>
            {f === 'todos' ? t('reembolsos.filter.all') : ESTADOS_LABELS[f]}
            {f !== 'todos' && <span className="ml-1.5 opacity-60">{items.filter(r => r.estado === f).length}</span>}
          </button>
        ))}
      </div>

      {/* Table */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl p-10 text-center" style={{ background: '#0D1525', border: '1px solid rgba(59,130,246,0.12)' }}>
          <DollarSign size={32} className="text-slate-600 mx-auto mb-3" />
          <div className="text-sm text-slate-500">{t('reembolsos.empty')}</div>
        </div>
      ) : (
        <div className="rounded-2xl overflow-hidden" style={{ border: '1px solid rgba(59,130,246,0.12)' }}>
          <table className="w-full text-[11px] border-collapse">
            <thead>
              <tr style={{ background: '#0D1525', borderBottom: '1px solid rgba(59,130,246,0.12)' }}>
                <th className="text-left px-4 py-3 text-slate-400 font-semibold">{t('reembolsos.table.product')}</th>
                <th className="text-left px-3 py-3 text-slate-400 font-semibold">{t('reembolsos.table.type')}</th>
                <th className="text-center px-3 py-3 text-slate-400 font-semibold">{t('reembolsos.table.units')}</th>
                <th className="text-right px-3 py-3 text-slate-400 font-semibold">{t('reembolsos.table.estimated')}</th>
                <th className="text-right px-3 py-3 text-slate-400 font-semibold">{t('reembolsos.table.received')}</th>
                <th className="text-center px-3 py-3 text-slate-400 font-semibold">{t('reembolsos.table.deadline')}</th>
                <th className="text-center px-3 py-3 text-slate-400 font-semibold">{t('reembolsos.table.status')}</th>
                <th className="text-center px-3 py-3 text-slate-400 font-semibold">{t('reembolsos.table.actions')}</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((r, i) => {
                const dias = diasRestantes(r.fecha_limite)
                const vencido = dias < 0 && r.estado === 'pendiente'
                const urgente = dias >= 0 && dias <= 30 && r.estado === 'pendiente'
                const tipoColor = TIPOS_DIAS[r.tipo]?.color
                const tipoLabel = TIPOS_LABELS[r.tipo] || r.tipo
                const estadoColors = ESTADOS_COLORS[r.estado as keyof typeof ESTADOS_COLORS]
                const estadoLabel = ESTADOS_LABELS[r.estado] || r.estado
                return (
                  <tr key={r.id} style={{ background: i % 2 === 0 ? '#0a1120' : '#0D1525', borderBottom: '1px solid rgba(59,130,246,0.06)', borderLeft: vencido ? '3px solid rgba(239,68,68,0.5)' : urgente ? '3px solid rgba(251,191,36,0.5)' : '3px solid transparent' }}>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-200">{r.producto_nombre || '—'}</div>
                      {r.notas && <div className="text-[10px] text-slate-500 mt-0.5 truncate max-w-[180px]">{r.notas}</div>}
                      <div className="text-[10px] text-slate-600 mt-0.5">{r.fecha_incidente}</div>
                    </td>
                    <td className="px-3 py-3">
                      <span className="px-2 py-0.5 rounded-full text-[9px] font-semibold" style={{ background: `${tipoColor}18`, color: tipoColor }}>
                        {tipoLabel}
                      </span>
                    </td>
                    <td className="px-3 py-3 text-center font-mono text-slate-300">{r.unidades}</td>
                    <td className="px-3 py-3 text-right font-mono text-amber-400">{r.monto_estimado_usd > 0 ? nUSD(r.monto_estimado_usd) : '—'}</td>
                    <td className="px-3 py-3 text-right font-mono text-emerald-400">{r.monto_recibido_usd > 0 ? nUSD(r.monto_recibido_usd) : '—'}</td>
                    <td className="px-3 py-3 text-center">
                      <div className="font-mono text-[10px]" style={{ color: vencido ? '#EF4444' : urgente ? '#F59E0B' : '#64748B' }}>{r.fecha_limite}</div>
                      {r.estado === 'pendiente' && (
                        <div className="text-[9px] mt-0.5" style={{ color: vencido ? '#EF4444' : urgente ? '#F59E0B' : '#475569' }}>
                          {vencido ? t('reembolsos.expired2') : t('reembolsos.daysLeft', { dias })}
                        </div>
                      )}
                    </td>
                    <td className="px-3 py-3 text-center">
                      <select
                        value={r.estado}
                        onChange={e => handleEstado(r.id, e.target.value)}
                        className="rounded-lg px-2 py-1 text-[10px] font-semibold cursor-pointer"
                        style={{ background: estadoColors?.bg, color: estadoColors?.color, border: `1px solid ${estadoColors?.color}40` }}
                      >
                        {Object.keys(ESTADOS_COLORS).map(k => (
                          <option key={k} value={k}>{ESTADOS_LABELS[k]}</option>
                        ))}
                      </select>
                    </td>
                    <td className="px-3 py-3 text-center">
                      <motion.button whileTap={{ scale: 0.9 }}
                        className="p-1.5 rounded-lg text-red-400 hover:bg-red-500/10"
                        style={{ border: '1px solid rgba(239,68,68,0.2)' }}
                        onClick={() => handleDelete(r.id)}>
                        <Trash2 size={12} />
                      </motion.button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </motion.div>
  )
}
