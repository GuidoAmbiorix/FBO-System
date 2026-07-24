import { useEffect, useState, useCallback } from 'react'
import { useTranslation } from 'react-i18next'
import { motion } from 'framer-motion'
import {
  TrendingUp, TrendingDown, Package, DollarSign, BarChart2,
  AlertTriangle, Clock, CheckCircle2, ChevronDown, ChevronUp,
  Archive, RotateCcw, Scissors
} from 'lucide-react'
import { nUSD, pct } from '../lib/formatters'
import { getCountry, needsExchangeRate } from '../lib/countries'
import { useMotionValue, useTransform, animate as fmAnimate } from 'framer-motion'
import ReactECharts from 'echarts-for-react'

interface Stats {
  inversionTotal: number
  totalGastosUSD: number
  totalDevUSD: number
  totalRetirosUSD: number
  netoLiquidaciones: number
  gananciaEstimada: number
  totalVentasUnidadesTx: number
  numProductos: number
  numLiquidaciones: number
  gastosPorCategoria: { categoria: string; total: number }[]
  config: Record<string, string>
}

interface VentaDia {
  fecha: string
  total_dia: number
  num_tx: number
}

interface StockProducto {
  id: string
  nombre: string
  unidades: number
  stock_alerta: number
  vendidas_tx: number
}

interface GananciaProducto {
  id: string
  nombre: string
  unidades: number
  ingresos_reales: number
  num_pedidos: number
  inversion_usd: number
  ganancia_real: number
  roi_pct: number
}

type Periodo = 7 | 30 | 90 | 365

const page = {
  initial: { opacity: 0, y: 8 },
  animate: { opacity: 1, y: 0, transition: { duration: 0.2, ease: 'easeOut' } }
}

const itemVariants = {
  initial: { opacity: 0, y: 12 },
  animate: { opacity: 1, y: 0 }
}

const CARD_STYLE = {
  background: '#0D1525',
  border: '1px solid rgba(59,130,246,0.12)'
}

function Skeleton({ className }: { className: string }) {
  return (
    <div
      className={`rounded-2xl ${className}`}
      style={{
        background: 'linear-gradient(90deg, #0D1525 25%, #162035 50%, #0D1525 75%)',
        backgroundSize: '200% 100%',
        animation: 'shimmer 1.4s ease infinite'
      }}
    />
  )
}

function AnimatedNumber({ value, prefix = 'US$', signed = false, className = '' }: {
  value: number; prefix?: string; signed?: boolean; className?: string
}) {
  const mv = useMotionValue(0)
  const display = useTransform(mv, (v) => {
    const abs = Math.abs(v)
    const fmt = abs.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
    if (signed && v < -0.005) return `-${prefix}${fmt}`
    return `${prefix}${fmt}`
  })
  useEffect(() => {
    const ctrl = fmAnimate(mv, value, { duration: 0.8, ease: 'easeOut' })
    return () => ctrl.stop()
  }, [value])
  return <motion.span className={className}>{display}</motion.span>
}

export default function Dashboard() {
  const { t } = useTranslation()

  const CATEGORIA_LABELS: Record<string, string> = {
    'envio-fba': t('gastos.categories.envio-fba'),
    'almacenamiento': t('gastos.categories.almacenamiento'),
    'publicidad': t('gastos.categories.publicidad'),
    'herramientas': t('gastos.categories.herramientas'),
    'otro': t('gastos.categories.otro'),
  }

  const [stats, setStats] = useState<Stats | null>(null)
  const [loading, setLoading] = useState(true)
  const [ventasDia, setVentasDia] = useState<VentaDia[]>([])
  const [alertaStock, setAlertaStock] = useState<StockProducto[]>([])
  const [gananciaProd, setGananciaProd] = useState<GananciaProducto[]>([])
  const [showGastos, setShowGastos] = useState(false)
  const [capitalFrozen, setCapitalFrozen] = useState(0)
  const [reembolsosStats, setReembolsosStats] = useState<{ pendientes: number; totalEstimado: number; proximosAVencer: number } | null>(null)
  const [periodo, setPeriodo] = useState<Periodo>(30)

  const load = useCallback((p: Periodo) => {
    setLoading(true)
    Promise.all([
      window.api.dashboard.stats(),
      window.api.analytics.ventasPorDia(p),
      window.api.analytics.stockPorProducto(),
      window.api.analytics.gananciaPorProducto(),
      window.api.capitalRiesgo(),
      window.api.reembolsos.stats()
    ]).then(([s, vd, sp, gp, cr, rs]) => {
      setStats(s as Stats)
      setVentasDia(vd as VentaDia[])
      const all = sp as StockProducto[]
      setAlertaStock(all.filter(p => p.unidades > 0 && (p.unidades - p.vendidas_tx) < (p.stock_alerta ?? 10)))
      setGananciaProd((gp as GananciaProducto[]).filter(p => p.ingresos_reales > 0 || p.inversion_usd > 0))
      setCapitalFrozen((cr as { totalCapitalFrozen: number }).totalCapitalFrozen)
      setReembolsosStats(rs as { pendientes: number; totalEstimado: number; proximosAVencer: number })
      setLoading(false)
    })
  }, [])

  useEffect(() => { load(periodo) }, [periodo])

  if (loading) {
    return (
      <motion.div {...page} className="p-6 max-w-5xl mx-auto">
        <div className="flex justify-between items-center mb-6">
          <Skeleton className="h-7 w-48" />
          <Skeleton className="h-9 w-64" />
        </div>
        <div className="grid grid-cols-4 gap-3 mb-4">
          {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-28" />)}
        </div>
        <Skeleton className="h-6 mb-4" />
        <div className="grid grid-cols-3 gap-4 mb-4">
          <Skeleton className="col-span-2 h-72" />
          <Skeleton className="h-72" />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <Skeleton className="h-60" />
          <Skeleton className="h-60" />
        </div>
      </motion.div>
    )
  }

  if (!stats) return null

  const tasa = parseFloat(stats.config.tasa_usd_dop || '60')
  const paisCode = stats.config.pais || 'US'
  const country = getCountry(paisCode)
  const showLocal = needsExchangeRate(paisCode)
  const repRetiro = parseFloat(stats.config.reparto_retiro || '40')
  const repReinv = parseFloat(stats.config.reparto_reinv || '40')
  const repReserva = parseFloat(stats.config.reparto_reserva || '20')

  const recuperado = stats.inversionTotal > 0
    ? Math.min((stats.netoLiquidaciones / stats.inversionTotal) * 100, 100)
    : 0

  const gananciaPositiva = stats.gananciaEstimada > 0
  const margenPct = stats.netoLiquidaciones > 0
    ? (stats.gananciaEstimada / stats.netoLiquidaciones) * 100
    : 0

  const retiroUSD = stats.gananciaEstimada > 0 ? stats.gananciaEstimada * (repRetiro / 100) : 0
  const reinvUSD = stats.gananciaEstimada > 0 ? stats.gananciaEstimada * (repReinv / 100) : 0
  const reservaUSD = stats.gananciaEstimada > 0 ? stats.gananciaEstimada * (repReserva / 100) : 0

  const faltante = stats.inversionTotal - stats.netoLiquidaciones
  let proyeccionDias: number | null = null
  if (ventasDia.length >= 2) {
    const totalIngresos = ventasDia.reduce((s, d) => s + d.total_dia, 0)
    const ingPromDia = totalIngresos / ventasDia.length
    if (ingPromDia > 0 && faltante > 0) proyeccionDias = Math.ceil(faltante / ingPromDia)
  }

  // ── ECharts options ────────────────────────────────────────

  const areaOption = {
    backgroundColor: 'transparent',
    grid: { top: 16, right: 12, bottom: 32, left: 52, containLabel: false },
    tooltip: {
      trigger: 'axis',
      backgroundColor: '#0D1525',
      borderColor: 'rgba(59,130,246,0.3)',
      borderWidth: 1,
      textStyle: { color: '#94A3B8', fontSize: 11 },
      formatter: (params: { name: string; value: number }[]) => {
        const p = params[0]
        return `<div style="color:#64748b;font-size:10px;margin-bottom:4px">${p.name}</div><div style="color:#60A5FA;font-weight:600;font-family:monospace">US$${Number(p.value).toFixed(2)}</div>`
      }
    },
    xAxis: {
      type: 'category',
      data: ventasDia.map(d => d.fecha.slice(5)),
      axisLine: { show: false },
      axisTick: { show: false },
      axisLabel: { color: '#475569', fontSize: 10 },
      splitLine: { show: false }
    },
    yAxis: {
      type: 'value',
      axisLine: { show: false },
      axisTick: { show: false },
      axisLabel: { color: '#475569', fontSize: 10, formatter: (v: number) => `$${v}` },
      splitLine: { lineStyle: { color: 'rgba(59,130,246,0.08)' } }
    },
    series: [{
      type: 'line',
      data: ventasDia.map(d => d.total_dia),
      smooth: 0.4,
      symbol: 'none',
      lineStyle: { color: '#3B82F6', width: 2 },
      areaStyle: {
        color: {
          type: 'linear', x: 0, y: 0, x2: 0, y2: 1,
          colorStops: [
            { offset: 0, color: 'rgba(59,130,246,0.25)' },
            { offset: 1, color: 'rgba(59,130,246,0.01)' }
          ]
        }
      }
    }]
  }

  const roiSorted = [...gananciaProd].sort((a, b) => b.roi_pct - a.roi_pct).slice(0, 8)
  const hbarOption = {
    backgroundColor: 'transparent',
    grid: { top: 8, right: 60, bottom: 8, left: 8, containLabel: true },
    tooltip: {
      trigger: 'axis',
      axisPointer: { type: 'none' },
      backgroundColor: '#0D1525',
      borderColor: 'rgba(59,130,246,0.3)',
      borderWidth: 1,
      textStyle: { color: '#94A3B8', fontSize: 11 },
      formatter: (params: { name: string; value: number }[]) => {
        const p = params[0]
        const color = p.value >= 0 ? '#10B981' : '#EF4444'
        return `<div style="color:#64748b;font-size:10px;margin-bottom:4px">${p.name}</div><div style="color:${color};font-weight:600;font-family:monospace">${p.value >= 0 ? '+' : ''}${Number(p.value).toFixed(1)}% ROI</div>`
      }
    },
    xAxis: {
      type: 'value',
      axisLine: { show: false },
      axisTick: { show: false },
      axisLabel: { color: '#475569', fontSize: 10, formatter: (v: number) => `${v}%` },
      splitLine: { lineStyle: { color: 'rgba(59,130,246,0.08)' } }
    },
    yAxis: {
      type: 'category',
      data: roiSorted.map(p => {
        const n = p.nombre as string
        return n.length > 18 ? n.slice(0, 18) + '…' : n
      }),
      axisLine: { show: false },
      axisTick: { show: false },
      axisLabel: { color: '#94A3B8', fontSize: 10 }
    },
    series: [{
      type: 'bar',
      data: roiSorted.map(p => ({
        value: parseFloat(p.roi_pct.toFixed(1)),
        itemStyle: {
          color: p.roi_pct >= 20 ? '#10B981' : p.roi_pct >= 0 ? '#3B82F6' : '#EF4444',
          borderRadius: [0, 4, 4, 0]
        }
      })),
      label: {
        show: true,
        position: 'right',
        color: '#64748B',
        fontSize: 10,
        formatter: (p: { value: number }) => `${p.value >= 0 ? '+' : ''}${p.value}%`
      },
      barMaxWidth: 16
    }]
  }

  const donutOption = {
    backgroundColor: 'transparent',
    tooltip: {
      trigger: 'item',
      backgroundColor: '#0D1525',
      borderColor: 'rgba(59,130,246,0.3)',
      borderWidth: 1,
      textStyle: { color: '#94A3B8', fontSize: 11 },
      formatter: (p: { name: string; value: number; percent: number }) =>
        `<div style="color:#94a3b8;font-size:10px">${p.name}</div><div style="color:#f1f5f9;font-weight:600;font-family:monospace">US$${p.value.toFixed(2)}</div><div style="color:#64748b;font-size:10px">${p.percent}%</div>`
    },
    series: [{
      type: 'pie',
      radius: ['52%', '78%'],
      center: ['50%', '50%'],
      avoidLabelOverlap: false,
      label: { show: false },
      emphasis: { label: { show: false } },
      data: [
        { value: parseFloat(retiroUSD.toFixed(2)), name: t('dashboard.reparto.withdrawal'), itemStyle: { color: '#10B981' } },
        { value: parseFloat(reinvUSD.toFixed(2)), name: t('dashboard.reparto.reinvestment'), itemStyle: { color: '#3B82F6' } },
        { value: parseFloat(reservaUSD.toFixed(2)), name: t('dashboard.reparto.reserve'), itemStyle: { color: '#F59E0B' } },
      ]
    }]
  }

  return (
    <motion.div {...page} className="p-6 max-w-5xl mx-auto">

      {/* Header */}
      <div className="flex justify-between items-center mb-5">
        <div>
          <h1 className="text-xl font-bold text-slate-100 tracking-tight">
            {stats.config.nombre_negocio || t('dashboard.title')}
          </h1>
          <div className="text-xs text-slate-500 mt-0.5">
            {t('dashboard.rateLabel', { rate: tasa.toFixed(2) })} · {stats.numProductos} {t('dashboard.products', { count: stats.numProductos })} · {stats.numLiquidaciones} {stats.numLiquidaciones !== 1 ? t('dashboard.kpi.settlementsCountPlural') : t('dashboard.kpi.settlementsCount')}
          </div>
        </div>
        {/* Period selector */}
        <div className="flex gap-1 p-1 rounded-xl" style={{ background: '#0D1525', border: '1px solid rgba(59,130,246,0.12)' }}>
          {([7, 30, 90, 365] as Periodo[]).map(p => (
            <button
              key={p}
              onClick={() => setPeriodo(p)}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold transition-all duration-150"
              style={periodo === p
                ? { background: '#3B82F6', color: '#fff' }
                : { color: '#475569' }
              }
            >
              {p === 7 ? t('dashboard.periods.7d') : p === 30 ? t('dashboard.periods.30d') : p === 90 ? t('dashboard.periods.90d') : t('dashboard.periods.all')}
            </button>
          ))}
        </div>
      </div>

      {/* KPI row */}
      <div className="grid grid-cols-4 gap-3 mb-4">
        <KpiCard label={t('dashboard.kpi.investment')} value={stats.inversionTotal} sub={showLocal && tasa > 0 ? `${country.symbol}${(stats.inversionTotal * tasa).toLocaleString('en-US', { maximumFractionDigits: 0 })}` : ''} icon={<Package size={15} />} color="#3B82F6" />
        <KpiCard label={t('dashboard.kpi.amazonIncome')} value={stats.netoLiquidaciones} sub={`${stats.numLiquidaciones} liq.`} icon={<BarChart2 size={15} />} color="#10B981" />
        <KpiCard label={t('dashboard.kpi.estimatedProfit')} value={stats.gananciaEstimada} sub={`${t('dashboard.kpi.margin')} ${pct(margenPct)}`} icon={gananciaPositiva ? <TrendingUp size={15} /> : <TrendingDown size={15} />} color={gananciaPositiva ? '#10B981' : '#EF4444'} signed />
        <KpiCard label={t('dashboard.kpi.totalWithdrawn')} value={stats.totalRetirosUSD} sub={t('dashboard.kpi.withdrawalsRegistered')} icon={<DollarSign size={15} />} color="#8B5CF6" />
      </div>

      {/* Recovery bar */}
      <div className="rounded-2xl p-4 mb-4 relative overflow-hidden" style={CARD_STYLE}>
        <div className="absolute top-0 left-0 right-0 h-px" style={{ background: 'linear-gradient(90deg, #3B82F6, #8B5CF6)' }} />
        <div className="flex justify-between items-center mb-2">
          <div className="text-xs font-medium text-slate-400">{t('dashboard.recovery.title')} · <span className="text-slate-600">{nUSD(stats.netoLiquidaciones)} de {nUSD(stats.inversionTotal)}</span></div>
          <div className="font-mono text-lg font-bold" style={{ color: recuperado >= 100 ? '#10B981' : '#F1F5F9' }}>{pct(recuperado)}</div>
        </div>
        <div className="h-2 rounded-full overflow-hidden" style={{ background: 'rgba(59,130,246,0.10)' }}>
          <motion.div
            initial={{ width: 0 }}
            animate={{ width: `${Math.min(recuperado, 100)}%` }}
            transition={{ duration: 0.9, ease: 'easeOut', delay: 0.1 }}
            className="h-full rounded-full"
            style={{
              background: recuperado >= 100
                ? 'linear-gradient(90deg, #10B981, #059669)'
                : recuperado >= 60
                  ? 'linear-gradient(90deg, #F59E0B, #D97706)'
                  : 'linear-gradient(90deg, #3B82F6, #8B5CF6)'
            }}
          />
        </div>
        {/* Proyección */}
        {faltante <= 0 && stats.inversionTotal > 0 ? (
          <div className="flex items-center gap-2 mt-2">
            <CheckCircle2 size={12} className="text-emerald-400" />
            <span className="text-xs text-emerald-400">{t('dashboard.recovery.complete')} · <span className="font-semibold">{nUSD(Math.abs(faltante))}</span> {t('dashboard.recovery.completeProfit')}</span>
          </div>
        ) : proyeccionDias !== null ? (
          <div className="flex items-center gap-2 mt-2">
            <Clock size={12} className="text-blue-400" />
            <span className="text-xs text-blue-400">{t('dashboard.recovery.projection')} <span className="font-semibold">~{proyeccionDias} {t('dashboard.recovery.projectionDays')}</span></span>
          </div>
        ) : null}
      </div>

      {/* Main grid: 2/3 + 1/3 */}
      <div className="grid grid-cols-3 gap-4 mb-4">

        {/* Area chart — ingresos por día */}
        <div className="col-span-2 rounded-2xl p-5 relative overflow-hidden" style={CARD_STYLE}>
          <div className="absolute top-0 left-0 right-0 h-px" style={{ background: 'linear-gradient(90deg, #3B82F6, #8B5CF6)' }} />
          <div className="text-sm font-semibold text-slate-100 mb-1">{t('dashboard.chartIncome.title')}</div>
          <div className="text-xs text-slate-500 mb-3">{periodo === 365 ? t('dashboard.chartIncome.subtitleAll') : t('dashboard.chartIncome.subtitle', { days: periodo })}</div>
          {ventasDia.length > 0 ? (
            <ReactECharts option={areaOption} style={{ height: 220 }} opts={{ renderer: 'canvas' }} />
          ) : (
            <div className="h-56 flex items-center justify-center text-sm text-slate-600">{t('dashboard.chartIncome.noData')}</div>
          )}
        </div>

        {/* Right column: donut + 2 mini cards */}
        <div className="flex flex-col gap-3">
          {/* Donut reparto */}
          <div className="rounded-2xl p-4 relative overflow-hidden flex-1" style={CARD_STYLE}>
            <div className="absolute top-0 left-0 right-0 h-px" style={{ background: 'linear-gradient(90deg, #10B981, #3B82F6, #F59E0B)' }} />
            <div className="text-sm font-semibold text-slate-100 mb-0.5">{t('dashboard.reparto.title')}</div>
            {stats.gananciaEstimada > 0 ? (
              <>
                <ReactECharts option={donutOption} style={{ height: 120 }} opts={{ renderer: 'canvas' }} />
                <div className="flex flex-col gap-1 mt-1">
                  <DonutLegend label={t('dashboard.reparto.withdrawal')} value={retiroUSD} color="#10B981" pct={repRetiro} />
                  <DonutLegend label={t('dashboard.reparto.reinvestment')} value={reinvUSD} color="#3B82F6" pct={repReinv} />
                  <DonutLegend label={t('dashboard.reparto.reserve')} value={reservaUSD} color="#F59E0B" pct={repReserva} />
                </div>
              </>
            ) : (
              <div className="text-xs text-slate-600 mt-3">{t('dashboard.reparto.noProfit')}</div>
            )}
          </div>

          {/* Capital en riesgo */}
          <div className="rounded-2xl p-3 relative overflow-hidden" style={CARD_STYLE}>
            <div className="absolute top-0 left-0 right-0 h-px" style={{ background: 'linear-gradient(90deg, #F59E0B, #EF4444)' }} />
            <div className="flex justify-between items-center">
              <div>
                <div className="text-[10px] text-slate-500 uppercase tracking-wider mb-1">{t('dashboard.capitalRisk')}</div>
                <div className="font-mono text-base font-bold text-amber-400"><AnimatedNumber value={capitalFrozen} /></div>
                <div className="text-[10px] text-slate-600 mt-0.5">{t('dashboard.capitalRiskSub')}</div>
              </div>
              <Archive size={18} className="text-amber-400/50" />
            </div>
          </div>

          {/* Reembolsos */}
          <div className="rounded-2xl p-3 relative overflow-hidden" style={CARD_STYLE}>
            <div className="absolute top-0 left-0 right-0 h-px" style={{ background: 'linear-gradient(90deg, #8B5CF6, #3B82F6)' }} />
            <div className="flex justify-between items-center">
              <div>
                <div className="text-[10px] text-slate-500 uppercase tracking-wider mb-1">{t('dashboard.refunds')}</div>
                <div className="font-mono text-base font-bold text-violet-400"><AnimatedNumber value={reembolsosStats?.totalEstimado ?? 0} /></div>
                <div className="text-[10px] mt-0.5" style={{ color: (reembolsosStats?.proximosAVencer ?? 0) > 0 ? '#F59E0B' : '#475569' }}>
                  {reembolsosStats?.pendientes ?? 0} {t('dashboard.pending')}
                  {(reembolsosStats?.proximosAVencer ?? 0) > 0 && ` · ${reembolsosStats!.proximosAVencer} ${t('dashboard.expiringLabel')}`}
                </div>
              </div>
              <RotateCcw size={18} className="text-violet-400/50" />
            </div>
          </div>
        </div>
      </div>

      {/* Second row: ROI bar + Resumen financiero */}
      <div className="grid grid-cols-2 gap-4 mb-4">

        {/* ROI horizontal bar */}
        {roiSorted.length > 0 && (
          <div className="rounded-2xl p-5 relative overflow-hidden" style={CARD_STYLE}>
            <div className="absolute top-0 left-0 right-0 h-px" style={{ background: 'linear-gradient(90deg, #10B981, #3B82F6)' }} />
            <div className="text-sm font-semibold text-slate-100 mb-1">{t('dashboard.chartRoi.title')}</div>
            <div className="text-xs text-slate-500 mb-3">{t('dashboard.chartRoi.subtitle')}</div>
            <ReactECharts option={hbarOption} style={{ height: Math.max(roiSorted.length * 32, 120) }} opts={{ renderer: 'canvas' }} />
          </div>
        )}

        {/* Resumen financiero */}
        <div className="rounded-2xl p-5 relative overflow-hidden" style={CARD_STYLE}>
          <div className="absolute top-0 left-0 right-0 h-px" style={{ background: 'linear-gradient(90deg, #3B82F6, #8B5CF6)' }} />
          <div className="text-sm font-semibold text-slate-100 mb-4">Resumen financiero</div>
          <table className="w-full text-xs" style={{ borderCollapse: 'collapse' }}>
            <tbody>
              <FinRow label="Ingresos netos Amazon" value={nUSD(stats.netoLiquidaciones)} />
              <FinRow label="Inversión productos" value={`-${nUSD(stats.inversionTotal)}`} neg />
              <FinRow
                label={
                  <button className="flex items-center gap-1 hover:text-slate-300 transition-colors" onClick={() => setShowGastos(v => !v)}>
                    Gastos operativos {showGastos ? <ChevronUp size={10} /> : <ChevronDown size={10} />}
                  </button>
                }
                value={`-${nUSD(stats.totalGastosUSD)}`}
                neg
              />
              {showGastos && stats.gastosPorCategoria.map(g => (
                <FinRow key={g.categoria} label={<span className="pl-3 text-slate-600">· {CATEGORIA_LABELS[g.categoria] || g.categoria}</span>} value={`-${nUSD(g.total)}`} neg indent />
              ))}
              <FinRow label="Devoluciones" value={`-${nUSD(stats.totalDevUSD)}`} neg />
              <tr><td colSpan={2} className="py-0"><div className="h-px my-2" style={{ background: 'rgba(59,130,246,0.15)' }} /></td></tr>
              <FinRow label="Ganancia estimada" value={`${stats.gananciaEstimada < 0 ? '-' : ''}${nUSD(Math.abs(stats.gananciaEstimada))}`} highlight neg={stats.gananciaEstimada < 0} />
              <FinRow label="Pedidos en liquidaciones" value={String(stats.totalVentasUnidadesTx)} />
            </tbody>
          </table>
        </div>
      </div>

      {/* Alertas */}
      {(reembolsosStats?.proximosAVencer ?? 0) > 0 && (
        <div className="rounded-2xl p-3 mb-3 flex items-center gap-3" style={{ background: 'rgba(245,158,11,0.07)', border: '1px solid rgba(245,158,11,0.2)' }}>
          <AlertTriangle size={14} className="text-amber-400 flex-shrink-0" />
          <span className="text-xs text-amber-300"><span className="font-semibold">{reembolsosStats!.proximosAVencer}</span> reembolso{reembolsosStats!.proximosAVencer !== 1 ? 's' : ''} próximo{reembolsosStats!.proximosAVencer !== 1 ? 's' : ''} a vencer</span>
        </div>
      )}

      {/* Alertas restock */}
      {stats.numProductos > 0 && (
        <div className="rounded-2xl p-4 mb-4 relative overflow-hidden" style={CARD_STYLE}>
          <div className="absolute top-0 left-0 right-0 h-px" style={{ background: 'linear-gradient(90deg, #EF4444, #F59E0B)' }} />
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-100 mb-3">
            <AlertTriangle size={13} className="text-amber-400" />
            {t('dashboard.restock.title')}
          </div>
          {alertaStock.length === 0 ? (
            <div className="flex items-center gap-2 text-xs text-emerald-400">
              <CheckCircle2 size={12} /> {t('dashboard.restock.allGood')}
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              {alertaStock.map(p => (
                <div key={p.id} className="flex items-center gap-2 rounded-xl px-3 py-2" style={{ background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.18)' }}>
                  <span className="text-xs text-red-400 flex-1 truncate font-medium">{p.nombre}</span>
                  <span className="text-[10px] font-mono text-red-400 whitespace-nowrap">{t('dashboard.restock.unitsLeft', { n: Math.max(0, p.unidades - p.vendidas_tx) })}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Ganancia por producto tabla */}
      {gananciaProd.length > 0 && (
        <div className="rounded-2xl p-5 relative overflow-hidden" style={CARD_STYLE}>
          <div className="absolute top-0 left-0 right-0 h-px" style={{ background: 'linear-gradient(90deg, #10B981, #3B82F6)' }} />
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-100 mb-4">
            <Scissors size={13} className="text-blue-400" />
            {t('dashboard.profitByProduct.title')}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs" style={{ borderCollapse: 'collapse' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid rgba(59,130,246,0.12)' }}>
                  <th className="text-left py-2 pb-2.5 text-slate-500 font-medium">{t('dashboard.profitByProduct.product', { defaultValue: 'Producto' })}</th>
                  <th className="text-right py-2 text-slate-500 font-medium">{t('dashboard.profitByProduct.orders')}</th>
                  <th className="text-right py-2 text-slate-500 font-medium">{t('dashboard.profitByProduct.income')}</th>
                  <th className="text-right py-2 text-slate-500 font-medium">{t('dashboard.profitByProduct.investment')}</th>
                  <th className="text-right py-2 text-slate-500 font-medium">{t('dashboard.profitByProduct.profit')}</th>
                  <th className="text-right py-2 text-slate-500 font-medium">{t('dashboard.profitByProduct.roi')}</th>
                </tr>
              </thead>
              <tbody>
                {gananciaProd.map((p, i) => {
                  const pos = p.ganancia_real >= 0
                  const roiColor = p.roi_pct >= 20 ? '#10B981' : p.roi_pct >= 0 ? '#3B82F6' : '#EF4444'
                  return (
                    <tr key={p.id} style={{ borderBottom: '1px solid rgba(59,130,246,0.06)', opacity: i > 5 ? 0.7 : 1 }}>
                      <td className="py-2.5 text-slate-300 font-medium max-w-[160px] truncate">{p.nombre as string}</td>
                      <td className="py-2.5 text-right font-mono text-slate-500">{p.num_pedidos}</td>
                      <td className="py-2.5 text-right font-mono text-slate-400">{nUSD(p.ingresos_reales)}</td>
                      <td className="py-2.5 text-right font-mono text-slate-500">{nUSD(p.inversion_usd)}</td>
                      <td className="py-2.5 text-right font-mono font-semibold" style={{ color: pos ? '#10B981' : '#EF4444' }}>
                        {p.ganancia_real < 0 ? '-' : ''}{nUSD(Math.abs(p.ganancia_real))}
                      </td>
                      <td className="py-2.5 text-right">
                        <span className="inline-block px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold" style={{ background: `${roiColor}18`, color: roiColor }}>
                          {p.roi_pct >= 0 ? '+' : ''}{p.roi_pct.toFixed(1)}%
                        </span>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {stats.numLiquidaciones === 0 && (
        <div className="mt-4 rounded-2xl p-4 flex items-center gap-3" style={{ background: 'rgba(59,130,246,0.06)', border: '1px solid rgba(59,130,246,0.15)' }}>
          <BarChart2 size={14} className="text-blue-500 flex-shrink-0" />
          <span className="text-sm text-blue-400">{t('dashboard.noSettlements')}</span>
        </div>
      )}
    </motion.div>
  )
}

// ── Sub-components ──────────────────────────────────────────

function KpiCard({ label, value, sub, icon, color, signed = false }: {
  label: string; value: number; sub?: string; icon: React.ReactNode; color: string; signed?: boolean
}) {
  return (
    <motion.div
      variants={itemVariants}
      whileHover={{ y: -2 }}
      transition={{ duration: 0.15 }}
      className="rounded-2xl p-4 relative overflow-hidden"
      style={CARD_STYLE}
    >
      <div className="absolute top-0 left-0 right-0 h-px" style={{ background: `linear-gradient(90deg, ${color}, #8B5CF6)` }} />
      <div className="flex justify-between items-start mb-2.5">
        <div className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider">{label}</div>
        <div style={{ color }}>{icon}</div>
      </div>
      <div className="font-mono text-lg font-bold" style={{ color }}>
        <AnimatedNumber value={value} signed={signed} />
      </div>
      {sub && <div className="text-[10px] text-slate-600 mt-1">{sub}</div>}
    </motion.div>
  )
}

function DonutLegend({ label, value, color, pct: p }: { label: string; value: number; color: string; pct: number }) {
  return (
    <div className="flex items-center justify-between">
      <div className="flex items-center gap-1.5">
        <div className="w-2 h-2 rounded-full" style={{ background: color }} />
        <span className="text-[10px] text-slate-500">{label} ({p}%)</span>
      </div>
      <span className="font-mono text-[10px] font-semibold" style={{ color }}>{nUSD(value)}</span>
    </div>
  )
}

function FinRow({ label, value, neg, highlight, indent }: {
  label: React.ReactNode; value: string; neg?: boolean; highlight?: boolean; indent?: boolean
}) {
  return (
    <tr style={{ borderBottom: '1px solid rgba(59,130,246,0.06)' }}>
      <td className={`py-1.5 text-xs ${indent ? 'pl-3' : ''}`} style={{ color: highlight ? '#F1F5F9' : '#64748B', fontWeight: highlight ? 600 : 400 }}>
        {label}
      </td>
      <td className="py-1.5 text-right font-mono text-xs" style={{
        color: highlight ? (neg ? '#EF4444' : '#10B981') : neg ? '#EF4444' : '#94A3B8',
        fontWeight: highlight ? 600 : 400
      }}>
        {value}
      </td>
    </tr>
  )
}
