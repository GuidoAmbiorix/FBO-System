import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { motion } from 'framer-motion'
import { Trash2, DollarSign } from 'lucide-react'
import { nUSD } from '../lib/formatters'
import { useMotionValue, useTransform, animate as fmAnimate } from 'framer-motion'
import { getCountry, needsExchangeRate } from '../lib/countries'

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

export default function Retiros() {
  const { t } = useTranslation()
  const [retiros, setRetiros] = useState<Retiro[]>([])
  const [tasa, setTasa] = useState(60)
  const [pais, setPais] = useState('US')
  const [loading, setLoading] = useState(true)

  const load = () => {
    Promise.all([window.api.retiros.list(), window.api.config.get()]).then(([r, cfg]) => {
      setRetiros(r as Retiro[])
      const c = cfg as Record<string, string>
      setTasa(parseFloat(c.tasa_usd_dop || '60'))
      setPais(c.pais || 'US')
      setLoading(false)
    })
  }

  useEffect(() => { load() }, [])

  const handleDelete = async (id: string) => {
    if (!confirm(t('retiros.deleteConfirm'))) return
    await window.api.retiros.delete(id)
    load()
  }

  const total = retiros.reduce((a, r) => a + r.monto_usd, 0)
  const country = getCountry(pais)
  const showLocal = needsExchangeRate(pais)

  if (loading) {
    return (
      <motion.div {...page} className="p-6 max-w-4xl mx-auto">
        <div className="mb-6">
          <Skeleton className="h-7 w-28 mb-2" />
          <Skeleton className="h-4 w-56" />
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
      <div className="mb-6">
        <h1 className="text-xl font-bold text-slate-100 tracking-tight">{t('retiros.title')}</h1>
        <div className="text-sm text-slate-500 mt-1">
          {retiros.length} {t('retiros.title').toLowerCase()} · Total: <span className="font-mono text-emerald-400">{nUSD(total)}</span>
          {showLocal && <span> ≈ {country.symbol}{(total * tasa).toLocaleString('en-US', { maximumFractionDigits: 0 })}</span>}
        </div>
        <div className="mt-2 text-[11px] text-slate-600 flex items-center gap-1.5">
          <DollarSign size={11} />
          {t('retiros.note')}
        </div>
      </div>

      {/* Summary KPIs */}
      {retiros.length > 0 && (
        <div className={`grid ${showLocal ? 'grid-cols-3' : 'grid-cols-2'} gap-3 mb-3.5`}>
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.05 }}
            whileHover={{ y: -2 }}
            className="bg-slate-900 rounded-2xl p-4 relative overflow-hidden"
            style={{ border: '1px solid rgba(59,130,246,0.12)' }}
          >
            <div className="absolute top-0 left-0 right-0 h-px" style={{ background: 'linear-gradient(90deg, #10B981, #3B82F6)' }} />
            <div className="text-[11px] text-slate-500 mb-2">{t('retiros.totalUSD')}</div>
            <div className="font-mono text-xl font-semibold text-emerald-400">
              <AnimatedNumber value={total} />
            </div>
          </motion.div>
          {showLocal && (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
              whileHover={{ y: -2 }}
              className="bg-slate-900 rounded-2xl p-4 relative overflow-hidden"
              style={{ border: '1px solid rgba(59,130,246,0.12)' }}
            >
              <div className="absolute top-0 left-0 right-0 h-px" style={{ background: 'linear-gradient(90deg, #F59E0B, #EF4444)' }} />
              <div className="text-[11px] text-slate-500 mb-2">{t('retiros.totalLocal', { currency: country.currency })}</div>
              <div className="font-mono text-xl font-semibold text-amber-400">
                <AnimatedNumber value={total * tasa} prefix={country.symbol} />
              </div>
            </motion.div>
          )}
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.15 }}
            whileHover={{ y: -2 }}
            className="bg-slate-900 rounded-2xl p-4 relative overflow-hidden"
            style={{ border: '1px solid rgba(59,130,246,0.12)' }}
          >
            <div className="absolute top-0 left-0 right-0 h-px" style={{ background: 'linear-gradient(90deg, #3B82F6, #8B5CF6)' }} />
            <div className="text-[11px] text-slate-500 mb-2">{t('retiros.count2')}</div>
            <div className="font-mono text-xl font-semibold text-blue-400">{retiros.length}</div>
          </motion.div>
        </div>
      )}

      {/* Table */}
      {retiros.length === 0 ? (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="rounded-2xl p-10 text-center"
          style={{ background: '#0D1525', border: '1px solid rgba(59,130,246,0.12)' }}
        >
          <DollarSign size={32} className="text-slate-500 mx-auto mb-3" />
          <div className="text-sm text-slate-500">{t('retiros.empty')}</div>
          <div className="text-xs text-slate-600 mt-1">{t('retiros.emptySub')}</div>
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
                  <Th>{t('retiros.table.date')}</Th>
                  <Th align="right">{t('retiros.table.amountUSD')}</Th>
                  {showLocal && <Th align="right">{t('retiros.table.amountLocal', { currency: country.currency })}</Th>}
                  <Th>{t('retiros.table.note')}</Th>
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
                    {showLocal && (
                      <Td align="right" mono color="#F59E0B">
                        {country.symbol}{(r.monto_usd * tasa).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </Td>
                    )}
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
