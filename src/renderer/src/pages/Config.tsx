import { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Save, Check, AlertCircle, Key, ShieldCheck, Clock, Globe } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import i18n from '../i18n'
import { COUNTRIES, getCountry, needsExchangeRate } from '../lib/countries'

type LicenseMode =
  | { mode: 'active'; key: string; expiresAt: string | null }
  | { mode: 'trial'; daysLeft: number }
  | { mode: 'expired' }
  | { mode: 'invalid'; message: string }
  | null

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

export default function Config() {
  const { t } = useTranslation()
  const [form, setForm] = useState({
    tasa_usd_dop: '',
    nombre_negocio: '',
    reparto_retiro: '',
    reparto_reinv: '',
    reparto_reserva: '',
    pais: 'US'
  })
  const [lang, setLang] = useState<'en' | 'es'>('en')
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [licenseMode, setLicenseMode] = useState<LicenseMode>(null)
  const [licenseKey, setLicenseKey] = useState('')
  const [licenseActivating, setLicenseActivating] = useState(false)
  const [licenseMsg, setLicenseMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [machineId, setMachineId] = useState('')

  useEffect(() => {
    Promise.all([
      window.api.config.get(),
      window.api.license.check(),
      window.api.license.getMachineId()
    ]).then(([cfg, lm, mid]) => {
      const c = cfg as Record<string, string>
      setForm({
        tasa_usd_dop: c.tasa_usd_dop || '60.00',
        nombre_negocio: c.nombre_negocio || '',
        reparto_retiro: c.reparto_retiro || '40',
        reparto_reinv: c.reparto_reinv || '40',
        reparto_reserva: c.reparto_reserva || '20',
        pais: c.pais || 'US'
      })
      setLang((c.idioma as 'en' | 'es') || 'en')
      setLicenseMode(lm as LicenseMode)
      setMachineId(mid as string)
      setLoading(false)
    })
  }, [])

  const setF = (k: string, v: string) => {
    setForm(f => ({ ...f, [k]: v }))
    setSaved(false)
    setError('')
  }

  const totalReparto =
    parseInt(form.reparto_retiro || '0') +
    parseInt(form.reparto_reinv || '0') +
    parseInt(form.reparto_reserva || '0')

  const handleLangChange = async (newLang: 'en' | 'es') => {
    setLang(newLang)
    await i18n.changeLanguage(newLang)
    await window.api.config.set({ idioma: newLang })
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (totalReparto !== 100) {
      setError(t('config.distributionErrorVal', { total: totalReparto }))
      return
    }
    const country = getCountry(form.pais)
    await window.api.config.set({
      tasa_usd_dop: country.currency === 'USD' ? '1' : form.tasa_usd_dop,
      nombre_negocio: form.nombre_negocio,
      reparto_retiro: form.reparto_retiro,
      reparto_reinv: form.reparto_reinv,
      reparto_reserva: form.reparto_reserva,
      pais: form.pais
    })
    setSaved(true)
    setTimeout(() => setSaved(false), 2000)
  }

  const formatKey = (raw: string) => {
    const clean = raw.replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 16)
    const parts = clean.match(/.{1,4}/g) || []
    return parts.join('-')
  }

  const handleActivate = async () => {
    const clean = licenseKey.replace(/-/g, '')
    if (clean.length !== 16) {
      setLicenseMsg({ ok: false, text: t('config.license.incompleteKey') })
      return
    }
    setLicenseActivating(true)
    setLicenseMsg(null)
    try {
      const result = await window.api.license.activate(licenseKey) as LicenseMode
      setLicenseMode(result)
      if (result?.mode === 'active') {
        setLicenseMsg({ ok: true, text: t('config.license.success') })
        setLicenseKey('')
      } else {
        setLicenseMsg({ ok: false, text: (result as { mode: 'invalid'; message: string })?.message || t('config.license.error') })
      }
    } catch {
      setLicenseMsg({ ok: false, text: t('config.license.error') })
    } finally {
      setLicenseActivating(false)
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
      </motion.div>
    )
  }

  return (
    <motion.div {...page} className="p-6 max-w-2xl mx-auto">
      <div className="mb-6">
        <h1 className="text-xl font-bold text-slate-100 tracking-tight">{t('config.title')}</h1>
        <div className="text-sm text-slate-500 mt-1">{t('config.subtitle')}</div>
      </div>

      {/* Language switcher */}
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-slate-900 rounded-2xl p-4 mb-3.5 relative overflow-hidden flex items-center justify-between"
        style={{ border: '1px solid rgba(59,130,246,0.12)' }}
      >
        <div className="absolute top-0 left-0 right-0 h-px" style={{ background: 'linear-gradient(90deg, #3B82F6, #8B5CF6)' }} />
        <div className="flex items-center gap-2">
          <Globe size={14} className="text-blue-400" />
          <span className="text-sm font-semibold text-slate-200">{t('config.language')}</span>
        </div>
        <div className="flex gap-1 p-1 rounded-xl" style={{ background: '#070C18', border: '1px solid rgba(59,130,246,0.12)' }}>
          {(['en', 'es'] as const).map(l => (
            <button
              key={l}
              onClick={() => handleLangChange(l)}
              className="px-4 py-1.5 rounded-lg text-xs font-semibold transition-all duration-150"
              style={lang === l
                ? { background: '#3B82F6', color: '#fff' }
                : { color: '#475569' }
              }
            >
              {l === 'en' ? '🇺🇸 English' : '🇩🇴 Español'}
            </button>
          ))}
        </div>
      </motion.div>

      <form onSubmit={handleSave}>
        {/* General */}
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.05 }}
          className="bg-slate-900 rounded-2xl p-5 mb-3.5 relative overflow-hidden"
          style={{ border: '1px solid rgba(59,130,246,0.12)' }}
        >
          <div className="absolute top-0 left-0 right-0 h-px" style={{ background: 'linear-gradient(90deg, #3B82F6, #8B5CF6)' }} />
          <div className="text-sm font-semibold text-slate-200 mb-5">{t('config.general')}</div>

          <div className="mb-4">
            <label className={labelCls}>{t('config.businessName')}</label>
            <input
              className={inputCls}
              style={inputStyle}
              value={form.nombre_negocio}
              onChange={e => setF('nombre_negocio', e.target.value)}
              placeholder={t('config.businessNamePlaceholder')}
            />
          </div>

          <div className="mb-4">
            <label className={labelCls}>{t('config.country')}</label>
            <select
              className={inputCls}
              style={inputStyle}
              value={form.pais}
              onChange={e => setF('pais', e.target.value)}
            >
              {COUNTRIES.map(c => (
                <option key={c.code} value={c.code}>
                  {c.name} ({c.currency})
                </option>
              ))}
            </select>
          </div>

          {needsExchangeRate(form.pais) && (
            <div>
              <label className={labelCls}>{t('config.exchangeRate')} (USD/{getCountry(form.pais).currency})</label>
              <div className="flex items-center gap-3">
                <span className="text-sm text-slate-500 font-medium">{getCountry(form.pais).symbol}</span>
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
                <span className="text-sm text-slate-500 font-medium whitespace-nowrap">{t('config.perDollar')}</span>
              </div>
            </div>
          )}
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
            <div className="text-sm font-semibold text-slate-200">{t('config.profitDistribution')}</div>
            <div
              className="font-mono text-xs font-semibold px-3 py-1.5 rounded-xl"
              style={{
                color: totalReparto === 100 ? '#10B981' : '#EF4444',
                background: totalReparto === 100 ? 'rgba(16,185,129,0.10)' : 'rgba(239,68,68,0.10)',
                border: totalReparto === 100 ? '1px solid rgba(16,185,129,0.20)' : '1px solid rgba(239,68,68,0.20)'
              }}
            >
              {t('config.distributionTotal', { pct: totalReparto })}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-4 mb-5">
            <RepartoInput label={t('config.withdrawal')} color="#10B981" value={form.reparto_retiro} onChange={v => setF('reparto_retiro', v)} />
            <RepartoInput label={t('config.reinvestment')} color="#3B82F6" value={form.reparto_reinv} onChange={v => setF('reparto_reinv', v)} />
            <RepartoInput label={t('config.reserve')} color="#F59E0B" value={form.reparto_reserva} onChange={v => setF('reparto_reserva', v)} />
          </div>

          {totalReparto > 0 && (
            <div className="h-2 rounded-full overflow-hidden flex mb-2" style={{ background: 'rgba(59,130,246,0.08)' }}>
              <motion.div animate={{ width: `${parseInt(form.reparto_retiro || '0')}%` }} transition={{ duration: 0.3 }} className="h-full" style={{ background: '#10B981' }} />
              <motion.div animate={{ width: `${parseInt(form.reparto_reinv || '0')}%` }} transition={{ duration: 0.3 }} className="h-full" style={{ background: '#3B82F6' }} />
              <motion.div animate={{ width: `${parseInt(form.reparto_reserva || '0')}%` }} transition={{ duration: 0.3 }} className="h-full" style={{ background: '#F59E0B' }} />
            </div>
          )}
          <div className="text-[11px] text-slate-500">{t('config.distributionError')}</div>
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
                <Check size={15} /> {t('common.saved')}
              </motion.span>
            ) : (
              <motion.span key="save" initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.8 }} className="flex items-center gap-2">
                <Save size={15} /> {t('config.saveConfig')}
              </motion.span>
            )}
          </AnimatePresence>
        </motion.button>
      </form>

      {/* License */}
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.15 }}
        className="bg-slate-900 rounded-2xl p-5 mt-3.5 relative overflow-hidden"
        style={{ border: '1px solid rgba(59,130,246,0.12)' }}
      >
        <div className="absolute top-0 left-0 right-0 h-px" style={{ background: 'linear-gradient(90deg, #8B5CF6, #3B82F6)' }} />
        <div className="flex items-center gap-2 mb-4">
          <Key size={14} className="text-violet-400" />
          <div className="text-sm font-semibold text-slate-200">{t('config.license.title')}</div>
        </div>

        <div className="mb-4">
          {licenseMode?.mode === 'active' ? (
            <div className="flex items-center gap-2.5 rounded-xl px-4 py-3" style={{ background: 'rgba(16,185,129,0.08)', border: '1px solid rgba(16,185,129,0.20)' }}>
              <ShieldCheck size={15} className="text-emerald-400 flex-shrink-0" />
              <div>
                <div className="text-sm font-semibold text-emerald-300">{t('config.license.active')}</div>
                <div className="text-[11px] text-slate-500 font-mono mt-0.5">{licenseMode.key}</div>
              </div>
            </div>
          ) : licenseMode?.mode === 'trial' ? (
            <div className="flex items-center gap-2.5 rounded-xl px-4 py-3" style={{ background: 'rgba(251,191,36,0.08)', border: '1px solid rgba(251,191,36,0.20)' }}>
              <Clock size={15} className="text-amber-400 flex-shrink-0" />
              <div>
                <div className="text-sm font-semibold text-amber-300">{t('config.license.trial')}</div>
                <div className="text-[11px] text-slate-500 mt-0.5">{t('config.license.trialDays', { days: licenseMode.daysLeft })}</div>
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-2.5 rounded-xl px-4 py-3" style={{ background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.20)' }}>
              <AlertCircle size={15} className="text-red-400 flex-shrink-0" />
              <div className="text-sm font-semibold text-red-300">{t('config.license.noLicense')}</div>
            </div>
          )}
        </div>

        {licenseMode?.mode !== 'active' && (
          <div>
            <label className={labelCls}>{t('config.license.activate')}</label>
            <div className="flex gap-2">
              <input
                className={inputCls}
                style={inputStyle}
                value={licenseKey}
                onChange={e => setLicenseKey(formatKey(e.target.value))}
                placeholder={t('config.license.keyPlaceholder')}
                maxLength={19}
                spellCheck={false}
              />
              <button
                onClick={handleActivate}
                disabled={licenseActivating || licenseKey.replace(/-/g, '').length !== 16}
                className="rounded-xl px-4 py-2.5 text-sm font-semibold flex items-center gap-2 transition-all duration-150 flex-shrink-0 disabled:opacity-40 disabled:cursor-not-allowed"
                style={{ background: '#3B82F6', color: '#fff' }}
              >
                {licenseActivating ? (
                  <span className="animate-pulse">{t('config.license.activating')}</span>
                ) : (
                  <><Key size={13} /> {t('config.license.activateBtn')}</>
                )}
              </button>
            </div>
            <AnimatePresence>
              {licenseMsg && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  className="mt-2 rounded-xl px-3 py-2.5 text-xs flex items-center gap-2 overflow-hidden"
                  style={{
                    background: licenseMsg.ok ? 'rgba(16,185,129,0.10)' : 'rgba(239,68,68,0.10)',
                    border: licenseMsg.ok ? '1px solid rgba(16,185,129,0.25)' : '1px solid rgba(239,68,68,0.25)',
                    color: licenseMsg.ok ? '#10B981' : '#EF4444'
                  }}
                >
                  {licenseMsg.ok ? <Check size={12} /> : <AlertCircle size={12} />}
                  {licenseMsg.text}
                </motion.div>
              )}
            </AnimatePresence>

            {licenseMode?.mode !== 'trial' && (
              <div className="mt-4">
                <div className="flex items-center gap-3 mb-3">
                  <div className="flex-1 h-px" style={{ background: 'rgba(59,130,246,0.12)' }} />
                  <span className="text-[11px] text-slate-600">{t('config.license.or')}</span>
                  <div className="flex-1 h-px" style={{ background: 'rgba(59,130,246,0.12)' }} />
                </div>
                <button
                  onClick={async () => {
                    const mode = await window.api.license.check() as LicenseMode
                    setLicenseMode(mode)
                    if (mode?.mode === 'trial') {
                      setLicenseMsg({ ok: true, text: t('config.license.continueTrial') })
                    }
                  }}
                  className="w-full rounded-xl px-4 py-2.5 text-sm font-medium flex items-center justify-center gap-2 transition-all duration-150"
                  style={{ background: 'rgba(251,191,36,0.08)', border: '1px solid rgba(251,191,36,0.20)', color: '#FBBF24' }}
                >
                  <Clock size={13} />
                  {licenseMode?.mode === 'trial' ? t('config.license.continueTrial') : t('config.license.startTrial')}
                </button>
              </div>
            )}
          </div>
        )}

        {machineId && (
          <div className="mt-4 pt-3" style={{ borderTop: '1px solid rgba(59,130,246,0.10)' }}>
            <div className="text-[11px] text-slate-600 mb-1">{t('config.license.machineId')}</div>
            <div className="font-mono text-[10px] text-slate-500 break-all">{machineId}</div>
          </div>
        )}
      </motion.div>
    </motion.div>
  )
}

function RepartoInput({ label, color, value, onChange }: {
  label: string; color: string; value: string; onChange: (v: string) => void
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
          type="number" min="0" max="100"
          value={value}
          onChange={e => onChange(e.target.value)}
        />
        <span className="text-sm text-slate-500 font-medium">%</span>
      </div>
    </div>
  )
}
