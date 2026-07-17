import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import {
  TrendingUp, TrendingDown, Package, DollarSign, BarChart2,
  AlertTriangle, Clock, CheckCircle2, ChevronDown, ChevronUp
} from 'lucide-react'
import { nUSD, pct } from '../lib/formatters'
import { useMotionValue, useTransform, animate as fmAnimate } from 'framer-motion'
import {
  LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Cell
} from 'recharts'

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

interface IngresoProducto {
  producto_texto: string
  ingresos: number
  num_pedidos: number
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

const page = {
  initial: { opacity: 0, y: 8 },
  animate: { opacity: 1, y: 0, transition: { duration: 0.2, ease: 'easeOut' } },
  exit: { opacity: 0, transition: { duration: 0.1 } }
}

const containerVariants = {
  animate: { transition: { staggerChildren: 0.06 } }
}

const itemVariants = {
  initial: { opacity: 0, y: 12 },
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

function AnimatedNumber({
  value,
  prefix = 'US$',
  className = '',
  signed = false
}: {
  value: number
  prefix?: string
  className?: string
  signed?: boolean
}) {
  const mv = useMotionValue(0)
  const display = useTransform(mv, (v) => {
    const abs = Math.abs(v)
    const formatted = abs.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
    if (signed && v < -0.005) return `-${prefix}${formatted}`
    return `${prefix}${formatted}`
  })
  useEffect(() => {
    const ctrl = fmAnimate(mv, value, { duration: 0.7, ease: 'easeOut' })
    return () => ctrl.stop()
  }, [value])
  return <motion.span className={className}>{display}</motion.span>
}

const CustomTooltip = ({
  active,
  payload,
  label
}: {
  active?: boolean
  payload?: { value: number }[]
  label?: string
}) => {
  if (!active || !payload?.length) return null
  return (
    <div className="bg-slate-900 rounded-xl p-3 text-xs" style={{ border: '1px solid rgba(59,130,246,0.3)' }}>
      <div className="text-slate-400 mb-1">{label}</div>
      <div className="text-blue-400 font-mono font-semibold">US${Number(payload[0].value).toFixed(2)}</div>
    </div>
  )
}

const BAR_COLORS = ['#3B82F6', '#4F88F7', '#6494F8', '#79A0F9', '#8EACFA', '#8B5CF6', '#9D71F7', '#AF87F8']

const CATEGORIA_LABELS: Record<string, string> = {
  'envio-fba': 'Envío FBA',
  'almacenamiento': 'Almacenamiento',
  'publicidad': 'Publicidad',
  'herramientas': 'Herramientas',
  'otro': 'Otros',
}

export default function Dashboard() {
  const [stats, setStats] = useState<Stats | null>(null)
  const [loading, setLoading] = useState(true)
  const [ventasDia, setVentasDia] = useState<VentaDia[]>([])
  const [ingresosProd, setIngresosProd] = useState<IngresoProducto[]>([])
  const [alertaStock, setAlertaStock] = useState<StockProducto[]>([])
  const [gananciaProd, setGananciaProd] = useState<GananciaProducto[]>([])
  const [showGastos, setShowGastos] = useState(false)

  useEffect(() => {
    Promise.all([
      window.api.dashboard.stats(),
      window.api.analytics.ventasPorDia(30),
      window.api.analytics.ingresosPorProducto(),
      window.api.analytics.stockPorProducto(),
      window.api.analytics.gananciaPorProducto()
    ]).then(([s, vd, ip, sp, gp]) => {
      setStats(s as Stats)
      setVentasDia(vd as VentaDia[])
      setIngresosProd(ip as IngresoProducto[])
      const all = sp as StockProducto[]
      setAlertaStock(all.filter(p => p.unidades > 0 && (p.unidades - p.vendidas_tx) < (p.stock_alerta ?? 10)))
      setGananciaProd((gp as GananciaProducto[]).filter(p => p.ingresos_reales > 0 || p.inversion_usd > 0))
      setLoading(false)
    })
  }, [])

  if (loading) {
    return (
      <motion.div {...page} className="p-6 max-w-4xl mx-auto">
        <div className="mb-6">
          <Skeleton className="h-7 w-48 mb-2" />
          <Skeleton className="h-4 w-72" />
        </div>
        <div className="grid grid-cols-4 gap-3 mb-3.5">
          {[...Array(4)].map((_, i) => (
            <Skeleton key={i} className="h-28 rounded-2xl" />
          ))}
        </div>
        <Skeleton className="h-28 rounded-2xl mb-3.5" />
        <div className="grid grid-cols-2 gap-3.5">
          <Skeleton className="h-48 rounded-2xl" />
          <Skeleton className="h-48 rounded-2xl" />
        </div>
      </motion.div>
    )
  }

  if (!stats) return null

  const tasa = parseFloat(stats.config.tasa_usd_dop || '60')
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
    if (ingPromDia > 0 && faltante > 0) {
      proyeccionDias = Math.ceil(faltante / ingPromDia)
    }
  }

  const barData = ingresosProd.map(p => ({
    nombre: (p.producto_texto || '').slice(0, 20),
    ingresos: p.ingresos
  }))

  return (
    <motion.div {...page} className="p-6 max-w-4xl mx-auto">
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-xl font-bold text-slate-100 tracking-tight">
          {stats.config.nombre_negocio || 'Mi negocio FBA'}
        </h1>
        <div className="text-sm text-slate-500 mt-1">
          Tasa: RD${tasa.toFixed(2)}/USD &nbsp;·&nbsp;
          {stats.numProductos} productos &nbsp;·&nbsp;
          {stats.numLiquidaciones} liquidaciones
        </div>
      </div>

      {/* KPI row */}
      <motion.div
        variants={containerVariants}
        initial="initial"
        animate="animate"
        className="grid grid-cols-2 gap-3 mb-3.5 lg:grid-cols-4"
      >
        <KpiCard
          label="Inversión total"
          value={stats.inversionTotal}
          sub={tasa > 0 ? `RD$${(stats.inversionTotal * tasa).toLocaleString('en-US', { maximumFractionDigits: 0 })}` : ''}
          icon={<Package size={16} className="text-blue-500" />}
          accentColor="#3B82F6"
        />
        <KpiCard
          label="Ingresos netos Amazon"
          value={stats.netoLiquidaciones}
          sub={`${stats.numLiquidaciones} liquidación${stats.numLiquidaciones !== 1 ? 'es' : ''}`}
          icon={<BarChart2 size={16} className="text-emerald-400" />}
          accentColor="#10B981"
        />
        <KpiCard
          label="Ganancia estimada"
          value={stats.gananciaEstimada}
          sub={`Margen: ${pct(margenPct)}`}
          icon={gananciaPositiva
            ? <TrendingUp size={16} className="text-emerald-400" />
            : <TrendingDown size={16} className="text-red-400" />}
          accentColor={gananciaPositiva ? '#10B981' : '#EF4444'}
          highlight={gananciaPositiva}
          signed
        />
        <KpiCard
          label="Total retirado"
          value={stats.totalRetirosUSD}
          sub="Retiros registrados"
          icon={<DollarSign size={16} className="text-violet-400" />}
          accentColor="#8B5CF6"
        />
      </motion.div>

      {/* Recovery bar */}
      <motion.div
        variants={itemVariants}
        className="bg-slate-900 rounded-2xl p-5 mb-3.5 relative overflow-hidden"
        style={{ border: '1px solid rgba(59,130,246,0.12)' }}
      >
        <div className="absolute top-0 left-0 right-0 h-px" style={{ background: 'linear-gradient(90deg, #3B82F6, #8B5CF6)' }} />
        <div className="flex justify-between items-start mb-3">
          <div>
            <div className="font-semibold text-sm text-slate-100 mb-0.5">Recuperación de inversión</div>
            <div className="text-xs text-slate-500">
              {nUSD(stats.netoLiquidaciones)} recuperados de {nUSD(stats.inversionTotal)} invertidos
            </div>
          </div>
          <div
            className="font-mono text-2xl font-semibold"
            style={{ color: recuperado >= 100 ? '#10B981' : '#F1F5F9' }}
          >
            {pct(recuperado)}
          </div>
        </div>
        <div className="h-2.5 rounded-full overflow-hidden" style={{ background: 'rgba(59,130,246,0.10)' }}>
          <motion.div
            initial={{ width: 0 }}
            animate={{ width: `${Math.min(recuperado, 100)}%` }}
            transition={{ duration: 0.8, ease: 'easeOut', delay: 0.1 }}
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
      </motion.div>

      {/* P9: Proyección / inversión recuperada */}
      {faltante <= 0 && stats.inversionTotal > 0 ? (
        <motion.div
          variants={itemVariants}
          className="mb-3.5 rounded-2xl p-4 flex items-center gap-3"
          style={{ background: 'rgba(16,185,129,0.07)', border: '1px solid rgba(16,185,129,0.25)' }}
        >
          <CheckCircle2 size={15} className="text-emerald-400 flex-shrink-0" />
          <span className="text-sm text-emerald-300">
            Inversión completamente recuperada — llevas{' '}
            <span className="font-bold text-emerald-200">{nUSD(Math.abs(faltante))}</span>{' '}
            de ganancia sobre la inversión inicial.
          </span>
        </motion.div>
      ) : proyeccionDias !== null ? (
        <motion.div
          variants={itemVariants}
          className="mb-3.5 rounded-2xl p-4 flex items-center gap-3"
          style={{ background: 'rgba(59,130,246,0.06)', border: '1px solid rgba(59,130,246,0.18)' }}
        >
          <Clock size={15} className="text-blue-400 flex-shrink-0" />
          <span className="text-sm text-blue-300">
            A ritmo actual, recuperas la inversión en aproximadamente{' '}
            <span className="font-bold text-blue-200">~{proyeccionDias} días</span>
          </span>
        </motion.div>
      ) : null}

      {/* Two columns */}
      <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-2">
        {/* Reparto de ganancias */}
        <motion.div
          variants={itemVariants}
          className="bg-slate-900 rounded-2xl p-5 relative overflow-hidden"
          style={{ border: '1px solid rgba(59,130,246,0.12)' }}
        >
          <div className="absolute top-0 left-0 right-0 h-px" style={{ background: 'linear-gradient(90deg, #3B82F6, #8B5CF6)' }} />
          <div className="font-semibold text-sm text-slate-100 mb-4">Reparto de ganancias</div>
          {stats.gananciaEstimada <= 0 ? (
            <div className="text-sm text-slate-500 italic">Sin ganancias positivas aún</div>
          ) : (
            <div className="flex flex-col gap-3.5">
              <RepartoRow label="Retiro" p={repRetiro} monto={retiroUSD} color="#10B981" />
              <RepartoRow label="Reinversión" p={repReinv} monto={reinvUSD} color="#3B82F6" />
              <RepartoRow label="Reserva" p={repReserva} monto={reservaUSD} color="#F59E0B" />
            </div>
          )}
        </motion.div>

        {/* Resumen financiero */}
        <motion.div
          variants={itemVariants}
          className="bg-slate-900 rounded-2xl p-5 relative overflow-hidden"
          style={{ border: '1px solid rgba(59,130,246,0.12)' }}
        >
          <div className="absolute top-0 left-0 right-0 h-px" style={{ background: 'linear-gradient(90deg, #3B82F6, #8B5CF6)' }} />
          <div className="font-semibold text-sm text-slate-100 mb-4">Resumen financiero</div>
          <motion.table
            variants={containerVariants}
            className="w-full text-xs"
            style={{ borderCollapse: 'collapse' }}
          >
            <tbody>
              <StatRow label="Ingresos netos Amazon (post tarifas)" value={nUSD(stats.netoLiquidaciones)} />
              <StatRow label="Inversión productos" value={`-${nUSD(stats.inversionTotal)}`} neg />
              <StatRow
                label={
                  <button
                    className="flex items-center gap-1 hover:text-slate-300 transition-colors"
                    onClick={() => setShowGastos(v => !v)}
                  >
                    Gastos operativos
                    {showGastos ? <ChevronUp size={11} /> : <ChevronDown size={11} />}
                  </button>
                }
                value={`-${nUSD(stats.totalGastosUSD)}`}
                neg
              />
              {showGastos && stats.gastosPorCategoria.map(g => (
                <StatRow
                  key={g.categoria}
                  label={<span className="pl-3 text-slate-600">· {CATEGORIA_LABELS[g.categoria] || g.categoria}</span>}
                  value={`-${nUSD(g.total)}`}
                  neg
                  indent
                />
              ))}
              <StatRow label="Devoluciones" value={`-${nUSD(stats.totalDevUSD)}`} neg />
              <tr>
                <td colSpan={2} className="py-0">
                  <div className="h-px w-full my-1.5" style={{ background: 'rgba(59,130,246,0.15)' }} />
                </td>
              </tr>
              <StatRow
                label="Ganancia estimada"
                value={`${stats.gananciaEstimada < 0 ? '-' : ''}${nUSD(Math.abs(stats.gananciaEstimada))}`}
                highlight
                neg={stats.gananciaEstimada < 0}
              />
              <StatRow label="Pedidos en liquidaciones" value={String(stats.totalVentasUnidadesTx)} />
            </tbody>
          </motion.table>
        </motion.div>
      </div>

      {/* P7: Alertas de restock */}
      {stats.numProductos > 0 && (
        <motion.div
          variants={itemVariants}
          className="mt-3.5 bg-slate-900 rounded-2xl p-5 relative overflow-hidden"
          style={{ border: '1px solid rgba(59,130,246,0.12)' }}
        >
          <div className="absolute top-0 left-0 right-0 h-px" style={{ background: 'linear-gradient(90deg, #EF4444, #F59E0B)' }} />
          <div className="font-semibold text-sm text-slate-100 mb-3 flex items-center gap-2">
            <AlertTriangle size={14} className="text-amber-400" />
            Alertas de restock
          </div>
          {alertaStock.length === 0 ? (
            <div className="flex items-center gap-2 text-sm text-emerald-400">
              <CheckCircle2 size={14} />
              Todo el inventario en orden
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              {alertaStock.map(p => {
                const restantes = Math.max(0, p.unidades - p.vendidas_tx)
                return (
                  <div
                    key={p.id}
                    className="flex items-center gap-3 rounded-xl p-3"
                    style={{ background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.20)' }}
                  >
                    <span className="text-red-400 text-base">⚠️</span>
                    <span className="text-sm text-red-300 font-medium flex-1">{p.nombre}</span>
                    <span className="text-xs font-mono text-red-400">{restantes} unidades restantes</span>
                  </div>
                )
              })}
            </div>
          )}
        </motion.div>
      )}

      {/* Ganancia por producto */}
      {gananciaProd.length > 0 && (
        <motion.div
          variants={itemVariants}
          className="mt-3.5 bg-slate-900 rounded-2xl p-5 relative overflow-hidden"
          style={{ border: '1px solid rgba(59,130,246,0.12)' }}
        >
          <div className="absolute top-0 left-0 right-0 h-px" style={{ background: 'linear-gradient(90deg, #10B981, #3B82F6)' }} />
          <div className="font-semibold text-sm text-slate-100 mb-4">Ganancia real por producto</div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs" style={{ borderCollapse: 'collapse' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid rgba(59,130,246,0.15)' }}>
                  <th className="text-left py-2 text-slate-500 font-medium">Producto</th>
                  <th className="text-right py-2 text-slate-500 font-medium">Ingresos</th>
                  <th className="text-right py-2 text-slate-500 font-medium">Inversión</th>
                  <th className="text-right py-2 text-slate-500 font-medium">Ganancia</th>
                  <th className="text-right py-2 text-slate-500 font-medium">ROI</th>
                </tr>
              </thead>
              <tbody>
                {gananciaProd.map((p, i) => {
                  const pos = p.ganancia_real >= 0
                  return (
                    <motion.tr
                      key={p.id}
                      initial={{ opacity: 0, x: -8 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: i * 0.04 }}
                      style={{ borderBottom: '1px solid rgba(59,130,246,0.07)' }}
                    >
                      <td className="py-2.5 text-slate-300 font-medium max-w-[140px] truncate">{p.nombre as string}</td>
                      <td className="py-2.5 text-right font-mono text-slate-400">{nUSD(p.ingresos_reales)}</td>
                      <td className="py-2.5 text-right font-mono text-slate-500">{nUSD(p.inversion_usd)}</td>
                      <td
                        className="py-2.5 text-right font-mono font-semibold"
                        style={{ color: pos ? '#10B981' : '#EF4444' }}
                      >
                        {p.ganancia_real < 0 ? '-' : ''}{nUSD(Math.abs(p.ganancia_real))}
                      </td>
                      <td className="py-2.5 text-right">
                        <span
                          className="inline-block px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold"
                          style={{
                            background: pos ? 'rgba(16,185,129,0.12)' : 'rgba(239,68,68,0.12)',
                            color: pos ? '#10B981' : '#EF4444'
                          }}
                        >
                          {p.roi_pct >= 0 ? '+' : ''}{p.roi_pct.toFixed(1)}%
                        </span>
                      </td>
                    </motion.tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          <div className="mt-3 pt-3 text-[11px] text-slate-600" style={{ borderTop: '1px solid rgba(59,130,246,0.1)' }}>
            Ingresos reales vía coincidencia nombre/alias en liquidaciones CSV. Productos sin transacciones no aparecen.
          </div>
        </motion.div>
      )}

      {/* P3: Charts */}
      {ventasDia.length > 0 && (
        <motion.div
          variants={itemVariants}
          className="mt-3.5 bg-slate-900 rounded-2xl p-5 relative overflow-hidden"
          style={{ border: '1px solid rgba(59,130,246,0.12)' }}
        >
          <div className="absolute top-0 left-0 right-0 h-px" style={{ background: 'linear-gradient(90deg, #3B82F6, #8B5CF6)' }} />
          <div className="font-semibold text-sm text-slate-100 mb-4">Ingresos netos por día (últimos 30 días)</div>
          <ResponsiveContainer width="100%" height={200}>
            <LineChart data={ventasDia} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(59,130,246,0.1)" />
              <XAxis
                dataKey="fecha"
                tick={{ fill: '#64748B', fontSize: 10 }}
                tickLine={false}
                axisLine={false}
                tickFormatter={v => v.slice(5)}
              />
              <YAxis
                tick={{ fill: '#64748B', fontSize: 10 }}
                tickLine={false}
                axisLine={false}
                tickFormatter={v => `$${v}`}
                width={45}
              />
              <Tooltip content={<CustomTooltip />} />
              <Line
                type="monotone"
                dataKey="total_dia"
                stroke="#3B82F6"
                strokeWidth={2}
                dot={false}
                activeDot={{ r: 4, fill: '#3B82F6' }}
              />
            </LineChart>
          </ResponsiveContainer>
        </motion.div>
      )}

      {barData.length > 0 && (
        <motion.div
          variants={itemVariants}
          className="mt-3.5 bg-slate-900 rounded-2xl p-5 relative overflow-hidden"
          style={{ border: '1px solid rgba(59,130,246,0.12)' }}
        >
          <div className="absolute top-0 left-0 right-0 h-px" style={{ background: 'linear-gradient(90deg, #3B82F6, #8B5CF6)' }} />
          <div className="font-semibold text-sm text-slate-100 mb-4">Ingresos por producto (top 8 — texto CSV)</div>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={barData} margin={{ top: 5, right: 10, left: 0, bottom: 40 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(59,130,246,0.1)" />
              <XAxis
                dataKey="nombre"
                tick={{ fill: '#64748B', fontSize: 9 }}
                tickLine={false}
                axisLine={false}
                angle={-35}
                textAnchor="end"
                interval={0}
              />
              <YAxis
                tick={{ fill: '#64748B', fontSize: 10 }}
                tickLine={false}
                axisLine={false}
                tickFormatter={v => `$${v}`}
                width={45}
              />
              <Tooltip content={<CustomTooltip />} />
              <Bar dataKey="ingresos" radius={[4, 4, 0, 0]}>
                {barData.map((_entry, index) => (
                  <Cell key={index} fill={BAR_COLORS[index % BAR_COLORS.length]} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </motion.div>
      )}

      {/* Empty state hint — only when no liquidaciones */}
      {stats.numLiquidaciones === 0 && (
        <motion.div
          variants={itemVariants}
          className="mt-3.5 rounded-2xl p-4 flex items-center gap-3"
          style={{ background: 'rgba(59,130,246,0.06)', border: '1px solid rgba(59,130,246,0.15)' }}
        >
          <BarChart2 size={15} className="text-blue-500 flex-shrink-0" />
          <span className="text-sm text-blue-400">
            Importa una liquidación CSV de Amazon para comenzar a ver tus datos financieros
          </span>
        </motion.div>
      )}
    </motion.div>
  )
}

function KpiCard({
  label, value, sub, icon, accentColor, highlight, signed = false
}: {
  label: string
  value: number
  sub?: string
  icon: React.ReactNode
  accentColor: string
  highlight?: boolean
  signed?: boolean
}) {
  return (
    <motion.div
      variants={itemVariants}
      whileHover={{ y: -2 }}
      transition={{ duration: 0.15 }}
      className="bg-slate-900 rounded-2xl p-4 relative overflow-hidden flex-1"
      style={{ border: '1px solid rgba(59,130,246,0.12)' }}
    >
      <div className="absolute top-0 left-0 right-0 h-px" style={{ background: `linear-gradient(90deg, ${accentColor}, #8B5CF6)` }} />
      <div className="flex justify-between items-start mb-3">
        <div className="text-[11px] font-medium text-slate-500 uppercase tracking-wider">{label}</div>
        {icon}
      </div>
      <div className="font-mono text-lg font-semibold" style={{ color: accentColor }}>
        <AnimatedNumber value={value} signed={signed} />
      </div>
      {sub && (
        <div className="text-[11px] text-slate-600 mt-1">{sub}</div>
      )}
      {highlight && (
        <div
          className="absolute inset-0 rounded-2xl pointer-events-none"
          style={{ background: 'rgba(16,185,129,0.03)' }}
        />
      )}
    </motion.div>
  )
}

function RepartoRow({ label, p, monto, color }: { label: string; p: number; monto: number; color: string }) {
  return (
    <div>
      <div className="flex justify-between mb-1.5">
        <span className="text-xs text-slate-400">{label} ({p}%)</span>
        <span className="font-mono text-xs font-semibold" style={{ color }}>{nUSD(monto)}</span>
      </div>
      <div className="h-1.5 rounded-full overflow-hidden" style={{ background: 'rgba(59,130,246,0.10)' }}>
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: `${p}%` }}
          transition={{ duration: 0.8, ease: 'easeOut', delay: 0.15 }}
          className="h-full rounded-full"
          style={{ background: color }}
        />
      </div>
    </div>
  )
}

function StatRow({
  label, value, neg, highlight, indent
}: {
  label: React.ReactNode
  value: string
  neg?: boolean
  highlight?: boolean
  indent?: boolean
}) {
  return (
    <motion.tr variants={itemVariants} style={{ borderBottom: '1px solid rgba(59,130,246,0.07)' }}>
      <td
        className={`py-2 text-xs ${indent ? 'pl-3' : ''}`}
        style={{ color: highlight ? '#F1F5F9' : '#64748B', fontWeight: highlight ? 600 : 400 }}
      >
        {label}
      </td>
      <td
        className="py-2 text-right font-mono text-xs"
        style={{
          color: highlight ? (neg ? '#EF4444' : '#10B981') : neg ? '#EF4444' : '#94A3B8',
          fontWeight: highlight ? 600 : 400
        }}
      >
        {value}
      </td>
    </motion.tr>
  )
}
