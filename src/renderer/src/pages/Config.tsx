import { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Save, Check, AlertCircle, Wifi, WifiOff, Key, Loader2, ExternalLink } from 'lucide-react'

const page = {
  initial: { opacity: 0, y: 8 },
  animate: { opacity: 1, y: 0, transition: { duration: 0.2, ease: 'easeOut' } },
  exit: { opacity: 0, transition: { duration: 0.1 } }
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
const labelCls = "text-xs text-slate-400 font-medium mb-2 block"

const MARKETPLACES = [
  { id: 'ATVPDKIKX0DER', label: 'US (amazon.com)' },
  { id: 'A2EUQ1WTGCTBG2', label: 'CA (amazon.ca)' },
  { id: 'A1AM78C64UM0Y8', label: 'MX (amazon.com.mx)' },
  { id: 'A1F83G8C2ARO7P', label: 'UK (amazon.co.uk)' },
  { id: 'A1PA6795UKMFR9', label: 'DE (amazon.de)' },
  { id: 'A13V1IB3VIYZZH', label: 'FR (amazon.fr)' },
  { id: 'APJ6JRA9NG5V4', label: 'IT (amazon.it)' },
  { id: 'A1RKKUPIHCS9HS', label: 'ES (amazon.es)' },
]

export default function Config() {
  const [form, setForm] = useState({
    tasa_usd_dop: '',
    nombre_negocio: '',
    reparto_retiro: '',
    reparto_reinv: '',
    reparto_reserva: ''
  })
  const [apiForm, setApiForm] = useState({
    api_sp_client_id: '',
    api_sp_client_secret: '',
    api_sp_refresh_token: '',
    api_sp_marketplace_id: 'ATVPDKIKX0DER',
    api_sp_region: 'na',
    api_keepa_key: ''
  })
  const [saved, setSaved] = useState(false)
  const [apiSaved, setApiSaved] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  // Test states
  const [spTest, setSpTest] = useState<{ status: 'idle' | 'testing' | 'ok' | 'fail'; msg: string }>({ status: 'idle', msg: '' })
  const [keepaTest, setKeepaTest] = useState<{ status: 'idle' | 'testing' | 'ok' | 'fail'; msg: string; tokens?: number }>({ status: 'idle', msg: '' })

  useEffect(() => {
    Promise.all([
      window.api.config.get(),
      window.api.apiConfig.get()
    ]).then(([cfg, apiCfg]) => {
      const c = cfg as Record<string, string>
      const a = apiCfg as Record<string, string>
      setForm({
        tasa_usd_dop: c.tasa_usd_dop || '60.00',
        nombre_negocio: c.nombre_negocio || '',
        reparto_retiro: c.reparto_retiro || '40',
        reparto_reinv: c.reparto_reinv || '40',
        reparto_reserva: c.reparto_reserva || '20'
      })
      setApiForm({
        api_sp_client_id: a.api_sp_client_id || '',
        api_sp_client_secret: a.api_sp_client_secret || '',
        api_sp_refresh_token: a.api_sp_refresh_token || '',
        api_sp_marketplace_id: a.api_sp_marketplace_id || 'ATVPDKIKX0DER',
        api_sp_region: a.api_sp_region || 'na',
        api_keepa_key: a.api_keepa_key || ''
      })
      setLoading(false)
    })
  }, [])

  const setF = (k: string, v: string) => {
    setForm(f => ({ ...f, [k]: v }))
    setSaved(false)
    setError('')
  }

  const setAF = (k: string, v: string) => {
    setApiForm(f => ({ ...f, [k]: v }))
    setApiSaved(false)
  }

  const totalReparto =
    parseInt(form.reparto_retiro || '0') +
    parseInt(form.reparto_reinv || '0') +
    parseInt(form.reparto_reserva || '0')

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (totalReparto !== 100) {
      setError(`Los porcentajes de reparto deben sumar 100% (actualmente: ${totalReparto}%)`)
      return
    }
    await window.api.config.set({
      tasa_usd_dop: form.tasa_usd_dop,
      nombre_negocio: form.nombre_negocio,
      reparto_retiro: form.reparto_retiro,
      reparto_reinv: form.reparto_reinv,
      reparto_reserva: form.reparto_reserva
    })
    setSaved(true)
    setTimeout(() => setSaved(false), 2000)
  }

  const handleSaveApi = async (e: React.FormEvent) => {
    e.preventDefault()
    await window.api.apiConfig.set(apiForm)
    setApiSaved(true)
    setTimeout(() => setApiSaved(false), 2000)
  }

  const handleTestSP = async () => {
    setSpTest({ status: 'testing', msg: 'Conectando...' })
    try {
      const result = await window.api.spApi.test() as { ok: boolean; message: string }
      setSpTest({ status: result.ok ? 'ok' : 'fail', msg: result.message })
    } catch (e) {
      setSpTest({ status: 'fail', msg: (e as Error).message })
    }
  }

  const handleTestKeepa = async () => {
    setKeepaTest({ status: 'testing', msg: 'Conectando...' })
    try {
      const result = await window.api.keepa.test() as { ok: boolean; message: string; tokensLeft?: number }
      setKeepaTest({
        status: result.ok ? 'ok' : 'fail',
        msg: result.message,
        tokens: result.tokensLeft
      })
    } catch (e) {
      setKeepaTest({ status: 'fail', msg: (e as Error).message })
    }
  }

  if (loading) {
    return (
      <motion.div {...page} className="p-6 max-w-2xl mx-auto">
        <div className="mb-6">
          <Skeleton className="h-7 w-40 mb-2" />
          <Skeleton className="h-4 w-60" />
        </div>
        <Skeleton className="h-48 rounded-2xl mb-3.5" />
        <Skeleton className="h-56 rounded-2xl mb-3.5" />
        <Skeleton className="h-64 rounded-2xl mb-3.5" />
      </motion.div>
    )
  }

  const spConfigured = !!(apiForm.api_sp_client_id && apiForm.api_sp_client_secret && apiForm.api_sp_refresh_token)
  const keepaConfigured = !!apiForm.api_keepa_key

  return (
    <motion.div {...page} className="p-6 max-w-2xl mx-auto">
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-xl font-bold text-slate-100 tracking-tight">Configuración</h1>
        <div className="text-sm text-slate-500 mt-1">Ajustes generales y conexiones API</div>
      </div>

      {/* ═══ GENERAL ═══ */}
      <form onSubmit={handleSave}>
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.05 }}
          className="bg-slate-900 rounded-2xl p-5 mb-3.5 relative overflow-hidden"
          style={{ border: '1px solid rgba(59,130,246,0.12)' }}
        >
          <div className="absolute top-0 left-0 right-0 h-px" style={{ background: 'linear-gradient(90deg, #3B82F6, #8B5CF6)' }} />
          <div className="text-sm font-semibold text-slate-200 mb-5">General</div>

          <div className="mb-4">
            <label className={labelCls}>Nombre del negocio</label>
            <input
              className={inputCls}
              style={inputStyle}
              value={form.nombre_negocio}
              onChange={e => setF('nombre_negocio', e.target.value)}
              placeholder="Mi negocio FBA"
            />
          </div>

          <div>
            <label className={labelCls}>Tasa de cambio USD/DOP</label>
            <div className="flex items-center gap-3">
              <span className="text-sm text-slate-500 font-medium">RD$</span>
              <input
                className={inputCls}
                style={{ ...inputStyle, width: 140 }}
                type="number"
                step="0.01"
                min="1"
                value={form.tasa_usd_dop}
                onChange={e => setF('tasa_usd_dop', e.target.value)}
                placeholder="60.00"
              />
              <span className="text-sm text-slate-500 font-medium whitespace-nowrap">por US$1</span>
            </div>
          </div>
        </motion.div>

        {/* Reparto */}
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="bg-slate-900 rounded-2xl p-5 mb-3.5 relative overflow-hidden"
          style={{
            border: totalReparto !== 100
              ? '1px solid rgba(239,68,68,0.30)'
              : '1px solid rgba(59,130,246,0.12)'
          }}
        >
          <div
            className="absolute top-0 left-0 right-0 h-px"
            style={{ background: totalReparto !== 100 ? '#EF4444' : 'linear-gradient(90deg, #3B82F6, #8B5CF6)' }}
          />

          <div className="flex justify-between items-center mb-5">
            <div className="text-sm font-semibold text-slate-200">Reparto de ganancias</div>
            <div
              className="font-mono text-xs font-semibold px-3 py-1.5 rounded-xl"
              style={{
                color: totalReparto === 100 ? '#10B981' : '#EF4444',
                background: totalReparto === 100 ? 'rgba(16,185,129,0.10)' : 'rgba(239,68,68,0.10)',
                border: totalReparto === 100 ? '1px solid rgba(16,185,129,0.20)' : '1px solid rgba(239,68,68,0.20)'
              }}
            >
              {totalReparto}% / 100%
            </div>
          </div>

          <div className="grid grid-cols-3 gap-4 mb-5">
            <RepartoInput label="Retiro personal" color="#10B981" value={form.reparto_retiro} onChange={v => setF('reparto_retiro', v)} />
            <RepartoInput label="Reinversión" color="#3B82F6" value={form.reparto_reinv} onChange={v => setF('reparto_reinv', v)} />
            <RepartoInput label="Reserva" color="#F59E0B" value={form.reparto_reserva} onChange={v => setF('reparto_reserva', v)} />
          </div>

          {totalReparto > 0 && (
            <div className="h-2 rounded-full overflow-hidden flex mb-2" style={{ background: 'rgba(59,130,246,0.08)' }}>
              <motion.div animate={{ width: `${parseInt(form.reparto_retiro || '0')}%` }} transition={{ duration: 0.3 }} className="h-full" style={{ background: '#10B981' }} />
              <motion.div animate={{ width: `${parseInt(form.reparto_reinv || '0')}%` }} transition={{ duration: 0.3 }} className="h-full" style={{ background: '#3B82F6' }} />
              <motion.div animate={{ width: `${parseInt(form.reparto_reserva || '0')}%` }} transition={{ duration: 0.3 }} className="h-full" style={{ background: '#F59E0B' }} />
            </div>
          )}
          <div className="text-[11px] text-slate-500">Los porcentajes deben sumar exactamente 100%</div>
        </motion.div>

        <AnimatePresence>
          {error && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="mb-3.5 rounded-xl flex items-center gap-3 px-4 py-3 overflow-hidden"
              style={{ background: 'rgba(239,68,68,0.10)', border: '1px solid rgba(239,68,68,0.25)' }}
            >
              <AlertCircle size={14} className="text-red-400 flex-shrink-0" />
              <span className="text-sm text-red-400">{error}</span>
            </motion.div>
          )}
        </AnimatePresence>

        <SaveButton saved={saved} label="Guardar configuración" />
      </form>

      {/* ═══ API CONNECTIONS ═══ */}
      <form onSubmit={handleSaveApi} className="mt-6">
        <div className="mb-4">
          <h2 className="text-lg font-bold text-slate-100 tracking-tight">Conexiones API</h2>
          <div className="text-sm text-slate-500 mt-1">Conecta Amazon SP-API y Keepa para automatizar datos</div>
        </div>

        {/* SP-API */}
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.15 }}
          className="bg-slate-900 rounded-2xl p-5 mb-3.5 relative overflow-hidden"
          style={{ border: '1px solid rgba(59,130,246,0.12)' }}
        >
          <div className="absolute top-0 left-0 right-0 h-px" style={{ background: 'linear-gradient(90deg, #F59E0B, #3B82F6)' }} />

          <div className="flex justify-between items-center mb-5">
            <div className="flex items-center gap-2">
              <Key size={14} className="text-amber-400" />
              <div className="text-sm font-semibold text-slate-200">Amazon SP-API</div>
            </div>
            <StatusBadge configured={spConfigured} testStatus={spTest.status} />
          </div>

          <div className="text-[11px] text-slate-500 mb-4 flex items-center gap-1">
            Requiere cuenta Professional ($39.99/mo).
            <a
              href="#"
              onClick={e => { e.preventDefault() }}
              className="text-blue-400 hover:text-blue-300 flex items-center gap-0.5"
            >
              Seller Central → Apps → Develop Apps
              <ExternalLink size={10} />
            </a>
          </div>

          <div className="grid grid-cols-1 gap-3">
            <div>
              <label className={labelCls}>Client ID (LWA)</label>
              <input
                className={inputCls}
                style={inputStyle}
                value={apiForm.api_sp_client_id}
                onChange={e => setAF('api_sp_client_id', e.target.value)}
                placeholder="amzn1.application-oa2-client.xxxxxxxx"
              />
            </div>
            <div>
              <label className={labelCls}>Client Secret</label>
              <input
                className={inputCls}
                style={inputStyle}
                type="password"
                value={apiForm.api_sp_client_secret}
                onChange={e => setAF('api_sp_client_secret', e.target.value)}
                placeholder="••••••••••••"
              />
            </div>
            <div>
              <label className={labelCls}>Refresh Token</label>
              <input
                className={inputCls}
                style={inputStyle}
                type="password"
                value={apiForm.api_sp_refresh_token}
                onChange={e => setAF('api_sp_refresh_token', e.target.value)}
                placeholder="Atzr|xxxxxxxx"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Marketplace</label>
                <select
                  className={inputCls}
                  style={inputStyle}
                  value={apiForm.api_sp_marketplace_id}
                  onChange={e => setAF('api_sp_marketplace_id', e.target.value)}
                >
                  {MARKETPLACES.map(m => (
                    <option key={m.id} value={m.id}>{m.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelCls}>Región</label>
                <select
                  className={inputCls}
                  style={inputStyle}
                  value={apiForm.api_sp_region}
                  onChange={e => setAF('api_sp_region', e.target.value)}
                >
                  <option value="na">North America</option>
                  <option value="eu">Europe</option>
                  <option value="fe">Far East</option>
                </select>
              </div>
            </div>
          </div>

          {/* Test button */}
          <div className="mt-4 flex items-center gap-3">
            <button
              type="button"
              onClick={handleTestSP}
              disabled={!spConfigured || spTest.status === 'testing'}
              className="rounded-xl px-4 py-2 text-xs font-semibold flex items-center gap-2 transition-all disabled:opacity-40"
              style={{ background: 'rgba(59,130,246,0.15)', color: '#93C5FD', border: '1px solid rgba(59,130,246,0.25)' }}
            >
              {spTest.status === 'testing' ? <Loader2 size={12} className="animate-spin" /> : <Wifi size={12} />}
              Probar conexión
            </button>
            {spTest.msg && (
              <span className={`text-xs ${spTest.status === 'ok' ? 'text-emerald-400' : spTest.status === 'fail' ? 'text-red-400' : 'text-slate-400'}`}>
                {spTest.msg}
              </span>
            )}
          </div>
        </motion.div>

        {/* KEEPA */}
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="bg-slate-900 rounded-2xl p-5 mb-3.5 relative overflow-hidden"
          style={{ border: '1px solid rgba(59,130,246,0.12)' }}
        >
          <div className="absolute top-0 left-0 right-0 h-px" style={{ background: 'linear-gradient(90deg, #10B981, #3B82F6)' }} />

          <div className="flex justify-between items-center mb-5">
            <div className="flex items-center gap-2">
              <Key size={14} className="text-emerald-400" />
              <div className="text-sm font-semibold text-slate-200">Keepa API</div>
            </div>
            <StatusBadge configured={keepaConfigured} testStatus={keepaTest.status} />
          </div>

          <div className="text-[11px] text-slate-500 mb-4 flex items-center gap-1">
            ~$20/mo. Historial precios + BSR.
            <a
              href="#"
              onClick={e => { e.preventDefault() }}
              className="text-blue-400 hover:text-blue-300 flex items-center gap-0.5"
            >
              keepa.com → API Access
              <ExternalLink size={10} />
            </a>
          </div>

          <div>
            <label className={labelCls}>API Key</label>
            <input
              className={inputCls}
              style={inputStyle}
              type="password"
              value={apiForm.api_keepa_key}
              onChange={e => setAF('api_keepa_key', e.target.value)}
              placeholder="xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
            />
          </div>

          {/* Test button */}
          <div className="mt-4 flex items-center gap-3">
            <button
              type="button"
              onClick={handleTestKeepa}
              disabled={!keepaConfigured || keepaTest.status === 'testing'}
              className="rounded-xl px-4 py-2 text-xs font-semibold flex items-center gap-2 transition-all disabled:opacity-40"
              style={{ background: 'rgba(16,185,129,0.15)', color: '#6EE7B7', border: '1px solid rgba(16,185,129,0.25)' }}
            >
              {keepaTest.status === 'testing' ? <Loader2 size={12} className="animate-spin" /> : <Wifi size={12} />}
              Probar conexión
            </button>
            {keepaTest.msg && (
              <span className={`text-xs ${keepaTest.status === 'ok' ? 'text-emerald-400' : keepaTest.status === 'fail' ? 'text-red-400' : 'text-slate-400'}`}>
                {keepaTest.msg}
              </span>
            )}
            {keepaTest.tokens !== undefined && (
              <span className="text-xs text-slate-500 font-mono">
                {keepaTest.tokens} tokens
              </span>
            )}
          </div>
        </motion.div>

        <SaveButton saved={apiSaved} label="Guardar API keys" />
      </form>

      {/* Cost summary */}
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.25 }}
        className="mt-3.5 rounded-2xl p-4"
        style={{ background: 'rgba(59,130,246,0.06)', border: '1px solid rgba(59,130,246,0.15)' }}
      >
        <div className="text-xs text-slate-500">
          <span className="font-semibold text-slate-400">Costo mensual APIs:</span>{' '}
          Amazon Pro $39.99 + Keepa ~$20 = <span className="font-mono text-blue-400">~$60/mo</span>
          {' '}· SP-API gratis con cuenta Pro
        </div>
      </motion.div>
    </motion.div>
  )
}

function SaveButton({ saved, label }: { saved: boolean; label: string }) {
  return (
    <motion.button
      type="submit"
      whileTap={{ scale: 0.96 }}
      className="rounded-xl px-5 py-3 text-sm font-semibold flex items-center gap-2.5 transition-all duration-200"
      style={{
        background: saved ? '#10B981' : '#3B82F6',
        color: '#fff',
        boxShadow: saved ? '0 4px 16px rgba(16,185,129,0.25)' : '0 4px 16px rgba(59,130,246,0.25)'
      }}
    >
      <AnimatePresence mode="wait">
        {saved ? (
          <motion.span key="check" initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.8 }} className="flex items-center gap-2">
            <Check size={15} />
            Guardado
          </motion.span>
        ) : (
          <motion.span key="save" initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.8 }} className="flex items-center gap-2">
            <Save size={15} />
            {label}
          </motion.span>
        )}
      </AnimatePresence>
    </motion.button>
  )
}

function StatusBadge({ configured, testStatus }: { configured: boolean; testStatus: string }) {
  if (testStatus === 'ok') {
    return (
      <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[10px] font-semibold" style={{ background: 'rgba(16,185,129,0.12)', color: '#10B981', border: '1px solid rgba(16,185,129,0.25)' }}>
        <Wifi size={10} /> Conectado
      </div>
    )
  }
  if (testStatus === 'fail') {
    return (
      <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[10px] font-semibold" style={{ background: 'rgba(239,68,68,0.12)', color: '#EF4444', border: '1px solid rgba(239,68,68,0.25)' }}>
        <WifiOff size={10} /> Error
      </div>
    )
  }
  if (!configured) {
    return (
      <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[10px] font-semibold" style={{ background: 'rgba(100,116,139,0.12)', color: '#64748B', border: '1px solid rgba(100,116,139,0.20)' }}>
        Sin configurar
      </div>
    )
  }
  return (
    <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[10px] font-semibold" style={{ background: 'rgba(251,191,36,0.12)', color: '#FBBF24', border: '1px solid rgba(251,191,36,0.25)' }}>
      Pendiente test
    </div>
  )
}

function RepartoInput({ label, color, value, onChange }: {
  label: string
  color: string
  value: string
  onChange: (v: string) => void
}) {
  return (
    <div>
      <label className="text-[11px] font-semibold uppercase tracking-wider mb-2 block" style={{ color }}>
        {label}
      </label>
      <div className="flex items-center gap-2">
        <input
          className="flex-1 rounded-xl px-3 py-2.5 text-sm text-slate-100 focus:outline-none focus:ring-1 focus:ring-blue-500/40 transition-all duration-150 bg-slate-800/60"
          style={{ border: `1px solid rgba(59,130,246,0.15)`, borderLeft: `3px solid ${color}` }}
          type="number"
          min="0"
          max="100"
          value={value}
          onChange={e => onChange(e.target.value)}
        />
        <span className="text-sm text-slate-500 font-medium">%</span>
      </div>
    </div>
  )
}
