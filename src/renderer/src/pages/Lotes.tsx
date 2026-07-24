import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { History, ChevronDown } from 'lucide-react'
import { nUSD } from '../lib/formatters'
import { useTranslation } from 'react-i18next'

interface Corte {
  id: string
  producto_id: string
  producto_nombre: string
  fecha: string
  unidades: number
  vendidas: number
  ingresos_usd: number
  inversion_usd: number
  ganancia_usd: number
  monto_retiro_usd: number
  monto_reinv_usd: number
  monto_reserva_usd: number
  notas: string
  creado_en: string
}

const page = {
  initial: { opacity: 0, y: 8 },
  animate: { opacity: 1, y: 0, transition: { duration: 0.2, ease: 'easeOut' } },
  exit: { opacity: 0, transition: { duration: 0.1 } }
}

export default function Lotes() {
  const { t } = useTranslation()
  const [cortes, setCortes] = useState<Corte[]>([])
  const [loading, setLoading] = useState(true)
  const [filterProducto, setFilterProducto] = useState('')
  const [filterDesde, setFilterDesde] = useState('')
  const [filterHasta, setFilterHasta] = useState('')

  useEffect(() => {
    window.api.cortes.list().then((data) => {
      setCortes(data as Corte[])
      setLoading(false)
    })
  }, [])

  const productos = Array.from(new Set(cortes.map(c => c.producto_nombre))).sort()

  const filtered = cortes.filter(c => {
    if (filterProducto && c.producto_nombre !== filterProducto) return false
    if (filterDesde && c.fecha < filterDesde) return false
    if (filterHasta && c.fecha > filterHasta) return false
    return true
  })

  const totalGanancia = filtered.reduce((a, c) => a + c.ganancia_usd, 0)
  const totalRetiro = filtered.reduce((a, c) => a + c.monto_retiro_usd, 0)
  const totalReinv = filtered.reduce((a, c) => a + c.monto_reinv_usd, 0)
  const totalReserva = filtered.reduce((a, c) => a + c.monto_reserva_usd, 0)

  const selectCls = "rounded-xl px-3 py-2 text-sm text-slate-200 bg-slate-800/60 focus:outline-none focus:ring-1 focus:ring-blue-500/40 transition-all duration-150"
  const selectStyle = { border: '1px solid rgba(59,130,246,0.15)' }
  const inputCls = "rounded-xl px-3 py-2 text-sm text-slate-200 bg-slate-800/60 focus:outline-none focus:ring-1 focus:ring-blue-500/40 transition-all duration-150"

  if (loading) {
    return (
      <motion.div {...page} className="p-6 w-full">
        <div className="text-slate-500 text-sm animate-pulse">{t('lotes.loading')}</div>
      </motion.div>
    )
  }

  return (
    <motion.div {...page} className="p-6 w-full">
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-xl font-bold text-slate-100 tracking-tight flex items-center gap-2">
          <History size={18} className="text-blue-400" />
          {t('lotes.title')}
        </h1>
        <div className="text-sm text-slate-500 mt-1">{t('lotes.count', { count: cortes.length })}</div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3 mb-5">
        <div className="relative">
          <select
            className={selectCls}
            style={selectStyle}
            value={filterProducto}
            onChange={e => setFilterProducto(e.target.value)}
          >
            <option value="">{t('lotes.allProducts')}</option>
            {productos.map(n => <option key={n} value={n}>{n}</option>)}
          </select>
          <ChevronDown size={12} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none" />
        </div>
        <input
          type="date"
          className={inputCls}
          style={selectStyle}
          value={filterDesde}
          onChange={e => setFilterDesde(e.target.value)}
          title={t('lotes.from')}
          placeholder={t('lotes.from')}
        />
        <input
          type="date"
          className={inputCls}
          style={selectStyle}
          value={filterHasta}
          onChange={e => setFilterHasta(e.target.value)}
          title={t('lotes.to')}
          placeholder={t('lotes.to')}
        />
        {(filterProducto || filterDesde || filterHasta) && (
          <button
            onClick={() => { setFilterProducto(''); setFilterDesde(''); setFilterHasta('') }}
            className="text-xs text-slate-500 hover:text-slate-300 transition-colors px-2"
          >
            {t('lotes.clearFilters')}
          </button>
        )}
      </div>

      {/* KPI summary */}
      {filtered.length > 0 && (
        <div className="grid grid-cols-4 gap-3 mb-5">
          <KPI label={t('lotes.totalProfit')} value={nUSD(totalGanancia)} color="#10B981" />
          <KPI label={t('lotes.withdrawals', { pct: filtered.length > 0 ? Math.round(filtered[0]?.monto_retiro_usd / filtered[0]?.ganancia_usd * 100 || 0) : 0 })} value={nUSD(totalRetiro)} color="#10B981" />
          <KPI label={t('lotes.reinvestment')} value={nUSD(totalReinv)} color="#3B82F6" />
          <KPI label={t('lotes.reserveFund')} value={nUSD(totalReserva)} color="#F59E0B" />
        </div>
      )}

      {/* Table */}
      {filtered.length === 0 ? (
        <div
          className="rounded-2xl p-10 text-center"
          style={{ background: '#0D1525', border: '1px solid rgba(59,130,246,0.12)' }}
        >
          <History size={32} className="text-slate-500 mx-auto mb-3" />
          <div className="text-sm text-slate-500">
            {cortes.length === 0 ? t('lotes.emptyAll') : t('lotes.emptyFilter')}
          </div>
        </div>
      ) : (
        <div className="rounded-2xl overflow-x-auto" style={{ border: '1px solid rgba(59,130,246,0.12)' }}>
          <table className="w-full text-xs border-collapse min-w-[900px]">
            <thead>
              <tr style={{ background: '#0D1525', borderBottom: '1px solid rgba(59,130,246,0.12)' }}>
                <th className="text-left px-4 py-3 text-slate-400 font-semibold">{t('lotes.table.product')}</th>
                <th className="text-center px-3 py-3 text-slate-400 font-semibold">{t('lotes.table.cutoffDate')}</th>
                <th className="text-center px-3 py-3 text-slate-400 font-semibold">{t('lotes.table.units')}</th>
                <th className="text-right px-3 py-3 text-slate-400 font-semibold">{t('lotes.table.income')}</th>
                <th className="text-right px-3 py-3 text-slate-400 font-semibold">{t('lotes.table.investment')}</th>
                <th className="text-right px-3 py-3 text-slate-400 font-semibold">{t('lotes.table.profit')}</th>
                <th className="text-right px-3 py-3 text-slate-400 font-semibold">{t('lotes.table.withdrawal')}</th>
                <th className="text-right px-3 py-3 text-slate-400 font-semibold">{t('lotes.table.reinv')}</th>
                <th className="text-right px-3 py-3 text-slate-400 font-semibold">{t('lotes.table.reserve')}</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((c, idx) => {
                const roi = c.inversion_usd > 0 ? (c.ganancia_usd / c.inversion_usd) * 100 : 0
                const roiColor = roi > 20 ? '#10B981' : roi >= 0 ? '#F59E0B' : '#EF4444'
                const ganColor = c.ganancia_usd >= 0 ? '#10B981' : '#EF4444'
                return (
                  <tr
                    key={c.id}
                    style={{
                      background: idx % 2 === 0 ? '#0a1120' : '#0D1525',
                      borderBottom: '1px solid rgba(59,130,246,0.06)'
                    }}
                  >
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-100">{c.producto_nombre}</div>
                      <div className="text-[11px] text-slate-500 mt-0.5">{t('lotes.roi', { pct: roi.toFixed(1) })} <span style={{ color: roiColor }} className="font-semibold"></span></div>
                    </td>
                    <td className="px-3 py-3 text-center text-slate-400 font-mono">{c.fecha}</td>
                    <td className="px-3 py-3 text-center">
                      <span className="font-mono text-slate-300">{c.vendidas}</span>
                      <span className="text-slate-600">/{c.unidades}</span>
                    </td>
                    <td className="px-3 py-3 text-right font-mono text-slate-300">{nUSD(c.ingresos_usd)}</td>
                    <td className="px-3 py-3 text-right font-mono text-slate-400">{nUSD(c.inversion_usd)}</td>
                    <td className="px-3 py-3 text-right font-mono font-semibold" style={{ color: ganColor }}>{nUSD(c.ganancia_usd)}</td>
                    <td className="px-3 py-3 text-right font-mono text-emerald-400">{nUSD(c.monto_retiro_usd)}</td>
                    <td className="px-3 py-3 text-right font-mono text-blue-400">{nUSD(c.monto_reinv_usd)}</td>
                    <td className="px-3 py-3 text-right font-mono text-amber-400">{nUSD(c.monto_reserva_usd)}</td>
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

function KPI({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <div
      className="rounded-2xl p-4"
      style={{ background: '#0D1525', border: '1px solid rgba(59,130,246,0.12)' }}
    >
      <div className="text-xs text-slate-500 mb-1">{label}</div>
      <div className="font-mono text-base font-bold" style={{ color }}>{value}</div>
    </div>
  )
}
