import { useState, useEffect, useCallback, useRef } from 'react'
import { Routes, Route, NavLink, useLocation } from 'react-router-dom'
import {
  LayoutDashboard, Package, FileText, ShoppingCart, TrendingDown,
  Wallet, DollarSign, Settings, RotateCcw, History
} from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'
import { useTranslation } from 'react-i18next'
import i18n from './i18n'
import { getCountry, needsExchangeRate } from './lib/countries'
import Dashboard from './pages/Dashboard'
import Productos from './pages/Productos'
import Liquidaciones from './pages/Liquidaciones'
import Ventas from './pages/Ventas'
import Devoluciones from './pages/Devoluciones'
import Gastos from './pages/Gastos'
import Retiros from './pages/Retiros'
import Config from './pages/Config'
import Activation from './pages/Activation'
import Reembolsos from './pages/Reembolsos'
import Lotes from './pages/Lotes'

const NAV_ITEMS = [
  { to: '/', icon: LayoutDashboard, key: 'dashboard' },
  { to: '/productos', icon: Package, key: 'productos' },
  { to: '/liquidaciones', icon: FileText, key: 'liquidaciones' },
  { to: '/ventas', icon: ShoppingCart, key: 'ventas' },
  { to: '/devoluciones', icon: TrendingDown, key: 'devoluciones' },
  { to: '/gastos', icon: Wallet, key: 'gastos' },
  { to: '/retiros', icon: DollarSign, key: 'retiros' },
  { to: '/reembolsos', icon: RotateCcw, key: 'reembolsos' },
  { to: '/lotes', icon: History, key: 'lotes' },
  { to: '/config', icon: Settings, key: 'config' },
]

type LicenseMode =
  | { mode: 'active'; key: string; expiresAt: string | null }
  | { mode: 'trial'; daysLeft: number }
  | { mode: 'expired' }
  | { mode: 'invalid'; message: string }
  | null

// ── Sidebar nav item with hover/active micro-interactions ──
function SidebarItem({
  to, icon: Icon, label, isActive, index
}: {
  to: string; icon: typeof LayoutDashboard; label: string; isActive: boolean; index: number
}) {
  const [hovered, setHovered] = useState(false)

  return (
    <NavLink
      to={to}
      end={to === '/'}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      className="relative flex items-center gap-2.5 mx-2 px-3 py-[9px] rounded-xl text-[13px] transition-colors duration-150 select-none"
      style={{ color: isActive ? '#E2E8F0' : '#64748B' }}
    >
      {/* Active indicator — glowing left bar */}
      <AnimatePresence>
        {isActive && (
          <motion.div
            layoutId="sidebar-active-bar"
            className="absolute left-0 top-[20%] bottom-[20%] w-[3px] rounded-r-full"
            style={{ background: '#3B82F6', boxShadow: '0 0 12px 2px rgba(59,130,246,0.4)' }}
            transition={{ type: 'spring', stiffness: 380, damping: 30 }}
          />
        )}
      </AnimatePresence>

      {/* Active background pill */}
      <AnimatePresence>
        {isActive && (
          <motion.div
            layoutId="sidebar-active-bg"
            className="absolute inset-0 rounded-xl"
            style={{ background: 'rgba(59,130,246,0.08)', border: '1px solid rgba(59,130,246,0.10)' }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ type: 'spring', stiffness: 350, damping: 30 }}
          />
        )}
      </AnimatePresence>

      {/* Hover glow */}
      {!isActive && hovered && (
        <motion.div
          className="absolute inset-0 rounded-xl"
          style={{ background: 'rgba(255,255,255,0.02)' }}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
        />
      )}

      {/* Icon with spring scale on active */}
      <motion.div
        className="relative z-10 flex items-center justify-center"
        animate={{
          scale: isActive ? 1.1 : hovered ? 1.05 : 1,
          color: isActive ? '#60A5FA' : hovered ? '#94A3B8' : '#64748B'
        }}
        transition={{ type: 'spring', stiffness: 400, damping: 20 }}
      >
        <Icon size={15} strokeWidth={isActive ? 2 : 1.5} />
      </motion.div>

      {/* Label */}
      <motion.span
        className="relative z-10"
        animate={{
          fontWeight: isActive ? 600 : 400,
          x: isActive ? 1 : 0
        }}
        transition={{ type: 'spring', stiffness: 300, damping: 25 }}
      >
        {label}
      </motion.span>

      {/* Active dot — little pulse on the right */}
      <AnimatePresence>
        {isActive && (
          <motion.div
            className="absolute right-3 top-1/2 -translate-y-1/2 w-1 h-1 rounded-full bg-blue-400"
            initial={{ scale: 0, opacity: 0 }}
            animate={{ scale: 1, opacity: 0.6 }}
            exit={{ scale: 0, opacity: 0 }}
            transition={{ delay: 0.1, type: 'spring', stiffness: 500 }}
          />
        )}
      </AnimatePresence>
    </NavLink>
  )
}

// ── Animated exchange rate ticker ──
function RateTicker({ symbol, tasa }: { symbol: string; tasa: string }) {
  const val = parseFloat(tasa).toFixed(2)
  return (
    <motion.div
      className="px-4 py-3 relative overflow-hidden"
      style={{ borderTop: '1px solid rgba(59,130,246,0.06)' }}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ delay: 0.5 }}
    >
      {/* Subtle animated gradient line */}
      <motion.div
        className="absolute top-0 left-0 right-0 h-px"
        style={{
          background: 'linear-gradient(90deg, transparent, rgba(59,130,246,0.3), transparent)',
          backgroundSize: '200% 100%'
        }}
        animate={{ backgroundPosition: ['200% 0', '-200% 0'] }}
        transition={{ duration: 6, repeat: Infinity, ease: 'linear' }}
      />
      <div className="flex items-center gap-2">
        <motion.div
          className="w-1.5 h-1.5 rounded-full bg-emerald-500"
          animate={{ opacity: [0.4, 1, 0.4] }}
          transition={{ duration: 2, repeat: Infinity, ease: 'easeInOut' }}
        />
        <span className="font-mono text-[11px] text-slate-400 tracking-wide">
          {symbol}<span className="text-slate-300 font-medium">{val}</span>
          <span className="text-slate-600"> / US$1</span>
        </span>
      </div>
    </motion.div>
  )
}

export default function App() {
  const { t } = useTranslation()
  const location = useLocation()
  const [tasa, setTasa] = useState('60.00')
  const [pais, setPais] = useState('US')
  const [licenseMode, setLicenseMode] = useState<LicenseMode>(null)
  const [licenseChecked, setLicenseChecked] = useState(false)
  const [mounted, setMounted] = useState(false)

  const reloadConfig = useCallback(() => {
    window.api.config.get().then((cfg: Record<string, string>) => {
      setTasa(cfg.tasa_usd_dop || '60.00')
      setPais(cfg.pais || 'US')
      const lang = cfg.idioma || 'en'
      if (lang !== i18n.language) i18n.changeLanguage(lang)
    })
  }, [])

  useEffect(() => { reloadConfig() }, [location.pathname])

  useEffect(() => {
    window.api.license.check().then((mode: LicenseMode) => {
      setLicenseMode(mode)
      setLicenseChecked(true)
    })
  }, [])

  useEffect(() => {
    const timer = setTimeout(() => setMounted(true), 100)
    return () => clearTimeout(timer)
  }, [])

  if (!licenseChecked) {
    return (
      <div className="flex h-screen items-center justify-center" style={{ background: '#070C18' }}>
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className="text-slate-600 text-xs"
        >
          Loading...
        </motion.div>
      </div>
    )
  }

  if (licenseMode?.mode === 'expired' || licenseMode?.mode === 'invalid') {
    return (
      <Routes>
        <Route path="*" element={<Activation initialMode={licenseMode} onActivated={(mode) => setLicenseMode(mode)} />} />
      </Routes>
    )
  }

  const country = getCountry(pais)
  const showRate = needsExchangeRate(pais)

  const activeIndex = NAV_ITEMS.findIndex(item =>
    item.to === '/' ? location.pathname === '/' : location.pathname.startsWith(item.to)
  )

  return (
    <div className="flex h-screen overflow-hidden" style={{ background: '#070C18' }}>
      {/* ─── Sidebar ─── */}
      <motion.nav
        className="w-52 flex-shrink-0 flex flex-col relative"
        style={{
          background: '#080D19',
          borderRight: '1px solid rgba(59,130,246,0.06)',
        }}
        initial={{ x: -20, opacity: 0 }}
        animate={{ x: 0, opacity: 1 }}
        transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
      >
        {/* Subtle noise texture overlay */}
        <div
          className="absolute inset-0 pointer-events-none opacity-[0.015]"
          style={{
            backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='1'/%3E%3C/svg%3E")`,
            backgroundSize: '128px 128px'
          }}
        />

        {/* Brand */}
        <motion.div
          className="px-5 pt-6 pb-5 relative"
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.15, duration: 0.4 }}
        >
          <div className="flex items-center gap-3">
            {/* Logo mark — animated gradient box */}
            <motion.div
              className="relative w-8 h-8 rounded-lg flex items-center justify-center overflow-hidden"
              style={{
                background: 'linear-gradient(135deg, #1E3A5F 0%, #1A2744 100%)',
                border: '1px solid rgba(59,130,246,0.15)',
              }}
              whileHover={{ scale: 1.05, rotate: 2 }}
              transition={{ type: 'spring', stiffness: 400, damping: 15 }}
            >
              <motion.div
                className="absolute inset-0"
                style={{
                  background: 'linear-gradient(135deg, rgba(59,130,246,0.2), transparent, rgba(139,92,246,0.15))',
                }}
                animate={{ rotate: [0, 360] }}
                transition={{ duration: 20, repeat: Infinity, ease: 'linear' }}
              />
              <span className="relative text-[13px] font-black text-blue-400 tracking-tighter">F</span>
            </motion.div>
            <div>
              <div className="font-bold text-[14px] text-slate-100 tracking-tight leading-none">
                FBA<span className="text-blue-400">track</span>
              </div>
              <div className="text-[10px] text-slate-600 mt-0.5 tracking-wide uppercase">Manager</div>
            </div>
          </div>
        </motion.div>

        {/* Trial badge */}
        <AnimatePresence>
          {licenseMode?.mode === 'trial' && (
            <motion.div
              initial={{ opacity: 0, height: 0, marginBottom: 0 }}
              animate={{ opacity: 1, height: 'auto', marginBottom: 8 }}
              exit={{ opacity: 0, height: 0, marginBottom: 0 }}
              className="mx-3 overflow-hidden"
            >
              <div
                className="px-3 py-2 rounded-lg text-[10px] font-semibold flex items-center justify-between"
                style={{
                  background: 'linear-gradient(135deg, rgba(251,191,36,0.06), rgba(245,158,11,0.03))',
                  border: '1px solid rgba(251,191,36,0.12)',
                  color: '#F59E0B'
                }}
              >
                <span>Trial</span>
                <span className="font-mono text-amber-400/70">{licenseMode.daysLeft}d</span>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Section label */}
        <motion.div
          className="px-5 pt-1 pb-2"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.25 }}
        >
          <span className="text-[9px] font-bold uppercase tracking-[0.15em] text-slate-600">
            {t('nav.dashboard') === 'Resumen' ? 'Navegacion' : 'Navigation'}
          </span>
        </motion.div>

        {/* Nav items with staggered entrance */}
        <div className="flex-1 overflow-y-auto px-1 pb-2 relative">
          {NAV_ITEMS.map((item, i) => (
            <motion.div
              key={item.to}
              initial={{ opacity: 0, x: -12 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{
                delay: mounted ? 0 : 0.2 + i * 0.04,
                duration: 0.35,
                ease: [0.22, 1, 0.36, 1]
              }}
            >
              {/* Separator before Settings */}
              {item.key === 'config' && (
                <div className="mx-4 my-2 h-px" style={{ background: 'rgba(59,130,246,0.06)' }} />
              )}
              <SidebarItem
                to={item.to}
                icon={item.icon}
                label={t(`nav.${item.key}`)}
                isActive={activeIndex === i}
                index={i}
              />
            </motion.div>
          ))}
        </div>

        {/* Footer — exchange rate */}
        <AnimatePresence>
          {showRate && <RateTicker symbol={country.symbol} tasa={tasa} />}
        </AnimatePresence>

        {/* Version tag */}
        <motion.div
          className="px-5 py-2.5 text-[9px] text-slate-700 tracking-wider"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.8 }}
        >
          v2.5.0
        </motion.div>
      </motion.nav>

      {/* ─── Main content ─── */}
      <main className="flex-1 overflow-y-auto relative" style={{ background: '#070C18' }}>
        {/* Top edge glow from sidebar */}
        <div
          className="absolute top-0 left-0 w-40 h-full pointer-events-none z-10"
          style={{
            background: 'linear-gradient(90deg, rgba(59,130,246,0.02), transparent)',
          }}
        />
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/productos" element={<Productos />} />
          <Route path="/liquidaciones" element={<Liquidaciones />} />
          <Route path="/ventas" element={<Ventas />} />
          <Route path="/devoluciones" element={<Devoluciones />} />
          <Route path="/gastos" element={<Gastos />} />
          <Route path="/retiros" element={<Retiros />} />
          <Route path="/reembolsos" element={<Reembolsos />} />
          <Route path="/lotes" element={<Lotes />} />
          <Route path="/config" element={<Config />} />
          <Route path="/activation" element={<Activation initialMode={licenseMode} onActivated={(mode) => setLicenseMode(mode)} />} />
        </Routes>
      </main>
    </div>
  )
}
