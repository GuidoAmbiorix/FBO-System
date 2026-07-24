import { useEffect, useState, useRef, DragEvent } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Upload, Trash2, ChevronDown, ChevronUp, FileText, X, Loader2, BarChart2, FileDown, CheckSquare, Square } from 'lucide-react'
import { nUSD } from '../lib/formatters'
import { useTranslation } from 'react-i18next'

interface Liquidacion {
  id: number
  nombre: string
  archivo: string
  fecha_subida: string
  fecha_inicio: string
  fecha_fin: string
  total_ingresos: number
  total_tarifas: number
  total_neto: number
  num_pedidos: number
}

interface Transaccion {
  id: number
  liquidacion_id: number
  fecha: string
  tipo: string
  order_id: string
  producto_texto: string
  categoria: string
  cargos: number
  descuento_promo: number
  tarifa_amazon: number
  otros_ajustes: number
  total: number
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
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -8, transition: { duration: 0.15 } }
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

function pctChange(a: number, b: number): number {
  if (a === 0) return b === 0 ? 0 : 100
  return ((b - a) / Math.abs(a)) * 100
}

export default function Liquidaciones() {
  const { t } = useTranslation()
  const [liquidaciones, setLiquidaciones] = useState<Liquidacion[]>([])
  const [loading, setLoading] = useState(true)
  const [importing, setImporting] = useState(false)
  const [dragging, setDragging] = useState(false)
  const [expandedId, setExpandedId] = useState<number | null>(null)
  const [transacciones, setTransacciones] = useState<Transaccion[]>([])
  const [loadingTx, setLoadingTx] = useState(false)
  const [filtroTipo, setFiltroTipo] = useState('todos')
  const [filtroCategoria, setFiltroCategoria] = useState('todas')
  const [importError, setImportError] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)

  // P4: Comparación
  const [comparando, setComparando] = useState(false)
  const [seleccionados, setSeleccionados] = useState<number[]>([])
  const [comparacion, setComparacion] = useState<{ a: { liquidacion: Liquidacion }; b: { liquidacion: Liquidacion } } | null>(null)
  const [loadingCompare, setLoadingCompare] = useState(false)
  const [exportingPdf, setExportingPdf] = useState<number | null>(null)

  const load = () => {
    window.api.liquidaciones.list().then(data => {
      setLiquidaciones(data as Liquidacion[])
      setLoading(false)
    })
  }

  useEffect(() => { load() }, [])

  const handleFile = async (content: string, name: string) => {
    setImporting(true)
    setImportError('')
    try {
      const nombre = name.replace(/\.csv$/i, '')
      const result = await window.api.liquidaciones.import(content, nombre, name) as { id: number; count: number }
      if (result.count === 0) {
        setImportError(t('liquidaciones.noValidRows'))
      }
      load()
    } catch (e: unknown) {
      setImportError(String(e))
    } finally {
      setImporting(false)
    }
  }

  const onDrop = async (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    setDragging(false)
    const file = e.dataTransfer.files[0]
    if (!file || !file.name.endsWith('.csv')) {
      setImportError(t('liquidaciones.csvOnly'))
      return
    }
    const content = await file.text()
    handleFile(content, file.name)
  }

  const onFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const content = await file.text()
    handleFile(content, file.name)
    e.target.value = ''
  }

  const onOpenDialog = async () => {
    const result = await window.api.dialog.openFile([{ name: 'CSV', extensions: ['csv'] }])
    if (result) handleFile(result.content, result.name)
  }

  const onDelete = async (id: number, nombre: string) => {
    if (!confirm(t('liquidaciones.deleteConfirm', { nombre }))) return
    await window.api.liquidaciones.delete(id)
    if (expandedId === id) setExpandedId(null)
    setSeleccionados(s => s.filter(x => x !== id))
    load()
  }

  const toggleExpand = async (id: number) => {
    if (comparando) return
    if (expandedId === id) {
      setExpandedId(null)
      return
    }
    setExpandedId(id)
    setLoadingTx(true)
    setFiltroTipo('todos')
    setFiltroCategoria('todas')
    const data = await window.api.liquidaciones.transacciones(id)
    setTransacciones(data as Transaccion[])
    setLoadingTx(false)
  }

  const toggleSeleccion = (id: number) => {
    setSeleccionados(prev => {
      if (prev.includes(id)) return prev.filter(x => x !== id)
      if (prev.length >= 2) return [prev[1], id]
      return [...prev, id]
    })
  }

  const handleComparar = async () => {
    if (seleccionados.length !== 2) return
    setLoadingCompare(true)
    const data = await window.api.analytics.compararPeriodos(seleccionados[0], seleccionados[1]) as {
      a: { liquidacion: Liquidacion; transacciones: Transaccion[] }
      b: { liquidacion: Liquidacion; transacciones: Transaccion[] }
    }
    setComparacion(data)
    setLoadingCompare(false)
  }

  const cancelarComparacion = () => {
    setComparando(false)
    setSeleccionados([])
    setComparacion(null)
  }

  // P6: Export PDF
  const exportPDF = async (liqId: number) => {
    setExportingPdf(liqId)
    try {
      const { jsPDF } = await import('jspdf')
      const { default: autoTable } = await import('jspdf-autotable')
      const data = await window.api.export.pdfData(liqId) as {
        liquidacion: Liquidacion
        transacciones: Transaccion[]
        config: Record<string, string>
      }

      const doc = new jsPDF()
      doc.setFontSize(18)
      doc.text(`${data.config.nombre_negocio || 'FBAtrack'} — Reporte FBA`, 14, 22)
      doc.setFontSize(11)
      doc.setTextColor(100)
      doc.text(`Periodo: ${data.liquidacion.nombre}`, 14, 32)
      doc.text(`Generado: ${new Date().toLocaleDateString('es-DO')}`, 14, 39)

      doc.setFontSize(12)
      doc.setTextColor(0)
      autoTable(doc, {
        startY: 48,
        head: [['Métrica', 'Valor']],
        body: [
          ['Ingresos brutos', `US$${(data.liquidacion.total_ingresos || 0).toFixed(2)}`],
          ['Tarifas Amazon', `US$${Math.abs(data.liquidacion.total_tarifas || 0).toFixed(2)}`],
          ['Neto recibido', `US$${(data.liquidacion.total_neto || 0).toFixed(2)}`],
          ['Total pedidos', String(data.liquidacion.num_pedidos)]
        ],
        theme: 'grid',
        headStyles: { fillColor: [59, 130, 246] }
      })

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const lastY = (doc as any).lastAutoTable?.finalY ?? 80

      autoTable(doc, {
        startY: lastY + 10,
        head: [['Fecha', 'Tipo', 'Producto', 'Cargos', 'Tarifa', 'Total']],
        body: data.transacciones.map((tx: Transaccion) => [
          tx.fecha,
          tx.tipo === 'pedido' ? 'Pedido' : 'Tarifa',
          (tx.producto_texto || '—').slice(0, 35),
          `$${(tx.cargos || 0).toFixed(2)}`,
          `$${(tx.tarifa_amazon || 0).toFixed(2)}`,
          `$${(tx.total || 0).toFixed(2)}`
        ]),
        theme: 'striped',
        headStyles: { fillColor: [15, 23, 42] },
        styles: { fontSize: 8 }
      })

      doc.save(`fbatrack-${data.liquidacion.nombre}.pdf`)
    } catch (err) {
      console.error('PDF error:', err)
    } finally {
      setExportingPdf(null)
    }
  }

  const txFiltradas = transacciones.filter(tx => {
    if (filtroTipo !== 'todos' && tx.tipo !== filtroTipo) return false
    if (filtroCategoria !== 'todas' && tx.categoria !== filtroCategoria) return false
    return true
  })

  const categorias = Array.from(new Set(transacciones.map(tx => tx.categoria).filter(Boolean)))

  if (loading) {
    return (
      <motion.div {...page} className="p-6 max-w-4xl mx-auto">
        <div className="flex justify-between items-start mb-6">
          <div>
            <Skeleton className="h-7 w-56 mb-2" />
            <Skeleton className="h-4 w-40" />
          </div>
          <Skeleton className="h-10 w-36 rounded-xl" />
        </div>
        <Skeleton className="h-36 rounded-2xl mb-3.5" />
        {[...Array(3)].map((_, i) => <Skeleton key={i} className="h-20 rounded-2xl mb-3.5" />)}
      </motion.div>
    )
  }

  return (
    <motion.div {...page} className="p-6 max-w-4xl mx-auto">
      {/* Header */}
      <div className="flex justify-between items-start mb-6">
        <div>
          <h1 className="text-xl font-bold text-slate-100 tracking-tight">{t('liquidaciones.title')}</h1>
          <div className="text-sm text-slate-500 mt-1">
            {liquidaciones.length} {liquidaciones.length !== 1 ? t('liquidaciones.importedPlural') : t('liquidaciones.imported')}
          </div>
        </div>
        <div className="flex gap-2">
          {liquidaciones.length >= 2 && !comparando && (
            <motion.button
              whileTap={{ scale: 0.96 }}
              onClick={() => { setComparando(true); setExpandedId(null) }}
              className="bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-slate-100 rounded-xl px-4 py-2.5 text-sm font-medium flex items-center gap-2 transition-colors"
              style={{ border: '1px solid rgba(59,130,246,0.20)' }}
            >
              <BarChart2 size={14} />
              {t('liquidaciones.compare')}
            </motion.button>
          )}
          {comparando && (
            <motion.button
              whileTap={{ scale: 0.96 }}
              onClick={cancelarComparacion}
              className="bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl px-4 py-2.5 text-sm font-medium flex items-center gap-2 transition-colors"
              style={{ border: '1px solid rgba(59,130,246,0.12)' }}
            >
              <X size={14} />
              {t('liquidaciones.cancelCompare')}
            </motion.button>
          )}
          <motion.button
            whileTap={{ scale: 0.96 }}
            onClick={onOpenDialog}
            className="bg-blue-600 hover:bg-blue-500 text-white rounded-xl px-4 py-2.5 text-sm font-semibold flex items-center gap-2 transition-colors"
            style={{ boxShadow: '0 4px 16px rgba(59,130,246,0.25)' }}
          >
            <Upload size={14} />
            {t('liquidaciones.importCSV')}
          </motion.button>
        </div>
      </div>

      {/* P4: Comparar banner */}
      <AnimatePresence>
        {comparando && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden mb-3.5"
          >
            <div
              className="bg-slate-900 rounded-2xl p-4 flex items-center gap-4 flex-wrap"
              style={{ border: '1px solid rgba(59,130,246,0.25)' }}
            >
              <div className="text-sm text-slate-400">
                {t('liquidaciones.selectTwo')}
                {seleccionados.length > 0 && ` · ${t('liquidaciones.selected', { count: seleccionados.length })}`}
              </div>
              {seleccionados.length === 2 && (
                <motion.button
                  whileTap={{ scale: 0.96 }}
                  onClick={handleComparar}
                  disabled={loadingCompare}
                  className="bg-blue-600 hover:bg-blue-500 text-white rounded-xl px-4 py-2 text-sm font-semibold flex items-center gap-2 transition-colors disabled:opacity-50"
                >
                  {loadingCompare ? <Loader2 size={13} className="animate-spin" /> : <BarChart2 size={13} />}
                  {t('liquidaciones.viewComparison')}
                </motion.button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* P4: Comparison panel */}
      <AnimatePresence>
        {comparacion && (
          <motion.div
            initial={{ opacity: 0, x: 40 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 40 }}
            transition={{ duration: 0.25, ease: 'easeOut' }}
            className="mb-3.5 bg-slate-900 rounded-2xl p-5 relative overflow-hidden"
            style={{ border: '1px solid rgba(59,130,246,0.25)' }}
          >
            <div className="absolute top-0 left-0 right-0 h-px" style={{ background: 'linear-gradient(90deg, #3B82F6, #8B5CF6)' }} />
            <div className="flex items-center justify-between mb-4">
              <div className="font-semibold text-sm text-slate-100">{t('liquidaciones.comparison.title')}</div>
              <button onClick={() => setComparacion(null)} className="text-slate-500 hover:text-slate-300">
                <X size={14} />
              </button>
            </div>
            <div className="grid grid-cols-3 gap-3 text-xs">
              <div className="text-slate-500 font-medium">{t('liquidaciones.comparison.metric')}</div>
              <div className="text-blue-400 font-semibold">{comparacion.a.liquidacion.nombre}</div>
              <div className="text-violet-400 font-semibold">{comparacion.b.liquidacion.nombre}</div>
              {[
                { label: t('liquidaciones.comparison.grossIncome'), ka: 'total_ingresos', kb: 'total_ingresos' },
                { label: t('liquidaciones.comparison.amazonFees'), ka: 'total_tarifas', kb: 'total_tarifas' },
                { label: t('liquidaciones.comparison.netReceived'), ka: 'total_neto', kb: 'total_neto' },
                { label: t('liquidaciones.comparison.numOrders'), ka: 'num_pedidos', kb: 'num_pedidos' }
              ].map(row => {
                const va = (comparacion.a.liquidacion as unknown as Record<string, number>)[row.ka] || 0
                const vb = (comparacion.b.liquidacion as unknown as Record<string, number>)[row.kb] || 0
                const chg = pctChange(va, vb)
                const isNum = row.ka === 'num_pedidos'
                return (
                  <>
                    <div key={row.label + '-label'} className="text-slate-400 py-2 border-b border-slate-800">{row.label}</div>
                    <div key={row.label + '-a'} className="font-mono text-slate-200 py-2 border-b border-slate-800">
                      {isNum ? String(va) : nUSD(va)}
                    </div>
                    <div key={row.label + '-b'} className="font-mono py-2 border-b border-slate-800 flex items-center gap-1.5">
                      <span className="text-slate-200">{isNum ? String(vb) : nUSD(vb)}</span>
                      <span
                        className="text-[10px] font-semibold px-1.5 py-0.5 rounded"
                        style={{
                          background: chg >= 0 ? 'rgba(16,185,129,0.12)' : 'rgba(239,68,68,0.12)',
                          color: chg >= 0 ? '#10B981' : '#EF4444'
                        }}
                      >
                        {chg >= 0 ? '+' : ''}{chg.toFixed(1)}%
                      </span>
                    </div>
                  </>
                )
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Drop zone */}
      <motion.div
        animate={{ scale: dragging ? 1.01 : 1 }}
        transition={{ duration: 0.15 }}
        className="rounded-2xl mb-3.5 flex flex-col items-center justify-center p-10 cursor-pointer text-center transition-colors"
        style={{
          background: dragging ? 'rgba(59,130,246,0.08)' : '#0D1525',
          border: dragging ? '2px dashed #3B82F6' : '2px dashed rgba(59,130,246,0.25)',
        }}
        onDragOver={e => { e.preventDefault(); setDragging(true) }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        onClick={() => fileRef.current?.click()}
      >
        {importing ? (
          <>
            <motion.div
              animate={{ rotate: 360 }}
              transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
            >
              <Loader2 size={32} className="text-blue-500 mb-3" />
            </motion.div>
            <div className="font-semibold text-sm text-blue-400">{t('liquidaciones.importing')}</div>
            <div className="text-xs text-slate-500 mt-1">{t('liquidaciones.processingTx')}</div>
          </>
        ) : (
          <>
            <FileText size={32} className="mb-3" style={{ color: dragging ? '#3B82F6' : '#64748B' }} />
            <div className="font-semibold text-sm" style={{ color: dragging ? '#60A5FA' : '#F1F5F9' }}>
              {t('liquidaciones.dropzone')}
            </div>
            <div className="text-xs text-slate-500 mt-1">
              {t('liquidaciones.dropzoneSub')}
            </div>
          </>
        )}
        <input ref={fileRef} type="file" accept=".csv" className="hidden" onChange={onFileChange} />
      </motion.div>

      {/* Error message */}
      <AnimatePresence>
        {importError && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="mb-3.5 rounded-xl flex items-center gap-3 px-4 py-3 overflow-hidden"
            style={{ background: 'rgba(239,68,68,0.10)', border: '1px solid rgba(239,68,68,0.25)' }}
          >
            <X size={14} className="text-red-400 flex-shrink-0" />
            <span className="text-sm text-red-400 flex-1">{importError}</span>
            <button
              onClick={() => setImportError('')}
              className="text-red-400 hover:text-red-300 transition-colors"
            >
              <X size={13} />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* List */}
      {liquidaciones.length === 0 ? (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="rounded-2xl p-10 text-center"
          style={{ background: '#0D1525', border: '1px solid rgba(59,130,246,0.12)' }}
        >
          <FileText size={32} className="text-slate-500 mx-auto mb-3" />
          <div className="text-sm text-slate-500">{t('liquidaciones.empty')}</div>
        </motion.div>
      ) : (
        <motion.div variants={containerVariants} initial="initial" animate="animate" className="flex flex-col gap-3">
          <AnimatePresence>
            {liquidaciones.map(liq => (
              <motion.div
                key={liq.id}
                variants={itemVariants}
                layout
                className="rounded-2xl overflow-hidden relative bg-slate-900"
                style={{
                  border: seleccionados.includes(liq.id)
                    ? '1px solid rgba(59,130,246,0.50)'
                    : '1px solid rgba(59,130,246,0.12)'
                }}
                whileHover={{ y: -1 }}
                transition={{ duration: 0.15 }}
              >
                <div className="absolute top-0 left-0 right-0 h-px" style={{ background: 'linear-gradient(90deg, #3B82F6, #8B5CF6)' }} />

                {/* Card header */}
                <div
                  className="px-5 py-4 cursor-pointer flex items-center gap-3"
                  onClick={() => comparando ? toggleSeleccion(liq.id) : toggleExpand(liq.id)}
                >
                  {/* P4: Checkbox in compare mode */}
                  {comparando && (
                    <div className="flex-shrink-0 text-blue-400">
                      {seleccionados.includes(liq.id)
                        ? <CheckSquare size={16} />
                        : <Square size={16} className="text-slate-600" />}
                    </div>
                  )}

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <span className="font-semibold text-sm text-slate-100">{liq.nombre}</span>
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-400">
                        {t('liquidaciones.orders', { count: liq.num_pedidos })}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500 mt-1">
                      {liq.fecha_inicio && liq.fecha_fin
                        ? `${liq.fecha_inicio} → ${liq.fecha_fin}`
                        : `${t('liquidaciones.uploadedOn')} ${liq.fecha_subida}`}
                      &nbsp;·&nbsp; {liq.archivo}
                    </div>
                  </div>

                  {/* Stats */}
                  <div className="flex gap-4 items-center flex-shrink-0">
                    <div className="text-right">
                      <div className="text-[10px] text-slate-500 mb-0.5">{t('liquidaciones.gross')}</div>
                      <div className="font-mono text-xs font-medium text-blue-400">{nUSD(liq.total_ingresos)}</div>
                    </div>
                    <div className="text-right">
                      <div className="text-[10px] text-slate-500 mb-0.5">{t('liquidaciones.fees')}</div>
                      <div className="font-mono text-xs font-medium text-red-400">{nUSD(liq.total_tarifas)}</div>
                    </div>
                    <div className="text-right">
                      <div className="text-[10px] text-slate-500 mb-0.5">{t('liquidaciones.net')}</div>
                      <div className="font-mono text-sm font-semibold text-emerald-400">{nUSD(liq.total_neto)}</div>
                    </div>

                    {/* P6: PDF export button */}
                    <motion.button
                      whileTap={{ scale: 0.92 }}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-blue-400 transition-colors"
                      style={{ border: '1px solid rgba(59,130,246,0.15)' }}
                      title="Exportar PDF"
                      onClick={e => { e.stopPropagation(); exportPDF(liq.id) }}
                      disabled={exportingPdf === liq.id}
                    >
                      {exportingPdf === liq.id
                        ? <Loader2 size={13} className="animate-spin" />
                        : <FileDown size={13} />}
                    </motion.button>

                    <motion.button
                      whileTap={{ scale: 0.92 }}
                      className="p-1.5 rounded-lg text-red-400 hover:bg-red-500/10 transition-colors"
                      onClick={e => { e.stopPropagation(); onDelete(liq.id, liq.nombre) }}
                    >
                      <Trash2 size={13} />
                    </motion.button>
                    {!comparando && (
                      <div className="text-slate-500">
                        {expandedId === liq.id ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                      </div>
                    )}
                  </div>
                </div>

                {/* Expanded transactions */}
                <AnimatePresence>
                  {!comparando && expandedId === liq.id && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ duration: 0.2, ease: 'easeOut' }}
                      style={{ borderTop: '1px solid rgba(59,130,246,0.10)' }}
                    >
                      {loadingTx ? (
                        <div className="p-5 flex items-center gap-3">
                          <motion.div
                            animate={{ rotate: 360 }}
                            transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
                          >
                            <Loader2 size={14} className="text-blue-500" />
                          </motion.div>
                          <span className="text-xs text-slate-500">{t('liquidaciones.loadingTx')}</span>
                        </div>
                      ) : (
                        <>
                          {/* Filters */}
                          <div
                            className="px-5 py-3 flex gap-3 items-center flex-wrap"
                            style={{ background: 'rgba(15,23,42,0.6)' }}
                          >
                            <span className="text-[11px] text-slate-500 font-semibold">{t('liquidaciones.filter')}</span>
                            <select
                              value={filtroTipo}
                              onChange={e => setFiltroTipo(e.target.value)}
                              className="text-[11px] rounded-lg px-2 py-1.5 focus:outline-none focus:ring-1 focus:ring-blue-500/40 bg-slate-900 text-slate-300 border border-slate-700"
                            >
                              <option value="todos">{t('liquidaciones.allTypes')}</option>
                              <option value="pedido">{t('liquidaciones.ordersOnly')}</option>
                              <option value="tarifa_servicio">{t('liquidaciones.serviceFees')}</option>
                            </select>
                            <select
                              value={filtroCategoria}
                              onChange={e => setFiltroCategoria(e.target.value)}
                              className="text-[11px] rounded-lg px-2 py-1.5 focus:outline-none focus:ring-1 focus:ring-blue-500/40 bg-slate-900 text-slate-300 border border-slate-700"
                            >
                              <option value="todas">{t('liquidaciones.allCategories')}</option>
                              {categorias.map(c => <option key={c} value={c}>{c}</option>)}
                            </select>
                            <span className="text-[11px] text-slate-500 ml-auto">
                              {t('liquidaciones.txCount', { count: txFiltradas.length, total: transacciones.length })}
                            </span>
                          </div>

                          {/* Table */}
                          <div className="overflow-x-auto">
                            <table className="w-full" style={{ borderCollapse: 'collapse', fontSize: 11 }}>
                              <thead>
                                <tr style={{ background: '#0D1525' }}>
                                  <Th>{t('liquidaciones.table.date')}</Th>
                                  <Th>{t('liquidaciones.table.type')}</Th>
                                  <Th>{t('liquidaciones.table.orderId')}</Th>
                                  <Th>{t('liquidaciones.table.product')}</Th>
                                  <Th>{t('liquidaciones.table.category')}</Th>
                                  <Th align="right">{t('liquidaciones.table.charges')}</Th>
                                  <Th align="right">{t('liquidaciones.table.amazonFee')}</Th>
                                  <Th align="right">{t('liquidaciones.table.total')}</Th>
                                </tr>
                              </thead>
                              <tbody>
                                {txFiltradas.slice(0, 200).map(tx => (
                                  <tr
                                    key={tx.id}
                                    style={{ borderBottom: '1px solid rgba(59,130,246,0.06)' }}
                                    className="hover:bg-slate-800/40 transition-colors"
                                  >
                                    <Td>{tx.fecha}</Td>
                                    <Td>
                                      <span className={
                                        tx.tipo === 'pedido'
                                          ? 'text-[10px] font-semibold px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-400'
                                          : 'text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-400'
                                      }>
                                        {tx.tipo === 'pedido' ? t('liquidaciones.typeOrder') : t('liquidaciones.typeFee')}
                                      </span>
                                    </Td>
                                    <Td mono>{tx.order_id || '—'}</Td>
                                    <Td style={{ maxWidth: 160, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                      {tx.producto_texto || '—'}
                                    </Td>
                                    <Td>{tx.categoria || '—'}</Td>
                                    <Td align="right" mono color="#10B981">{nUSD(tx.cargos)}</Td>
                                    <Td align="right" mono color="#EF4444">{nUSD(tx.tarifa_amazon)}</Td>
                                    <Td align="right" mono color={tx.total >= 0 ? '#10B981' : '#EF4444'} weight={600}>
                                      {nUSD(tx.total)}
                                    </Td>
                                  </tr>
                                ))}
                                {txFiltradas.length > 200 && (
                                  <tr>
                                    <td colSpan={8} className="py-3 text-center text-[11px] text-slate-500">
                                      {t('liquidaciones.txLimit', { total: txFiltradas.length })}
                                    </td>
                                  </tr>
                                )}
                              </tbody>
                            </table>
                          </div>
                        </>
                      )}
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            ))}
          </AnimatePresence>
        </motion.div>
      )}
    </motion.div>
  )
}

function Th({ children, align }: { children: React.ReactNode; align?: 'right' | 'left' }) {
  return (
    <th
      className="py-2 px-3 text-[10px] font-semibold text-slate-500 uppercase tracking-wider whitespace-nowrap"
      style={{ textAlign: align || 'left' }}
    >
      {children}
    </th>
  )
}

function Td({
  children, align, mono, color, weight, style
}: {
  children: React.ReactNode
  align?: 'right' | 'left'
  mono?: boolean
  color?: string
  weight?: number
  style?: React.CSSProperties
}) {
  return (
    <td
      className="py-2 px-3"
      style={{
        textAlign: align || 'left',
        color: color || '#94A3B8',
        fontFamily: mono ? "'JetBrains Mono', monospace" : undefined,
        fontWeight: weight,
        fontSize: 11,
        ...style
      }}
    >
      {children}
    </td>
  )
}
