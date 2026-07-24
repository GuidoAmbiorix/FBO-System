import { useState, useEffect } from 'react'
import { Routes, Route, NavLink } from 'react-router-dom'
import { LayoutDashboard, Package, FileText, ShoppingCart, TrendingDown, Wallet, DollarSign, Settings, RotateCcw, History } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import i18n from './i18n'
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

export default function App() {
  const { t } = useTranslation()
  const [tasa, setTasa] = useState('60.00')
  const [licenseMode, setLicenseMode] = useState<LicenseMode>(null)
  const [licenseChecked, setLicenseChecked] = useState(false)

  useEffect(() => {
    window.api.config.get().then((cfg: Record<string, string>) => {
      setTasa(cfg.tasa_usd_dop || '60.00')
      const lang = cfg.idioma || 'en'
      if (lang !== i18n.language) i18n.changeLanguage(lang)
    })
  }, [])

  useEffect(() => {
    window.api.license.check().then((mode: LicenseMode) => {
      setLicenseMode(mode)
      setLicenseChecked(true)
    })
  }, [])

  // Show nothing while checking license (avoids flash)
  if (!licenseChecked) {
    return (
      <div
        className="flex h-screen items-center justify-center"
        style={{ background: '#070C18' }}
      >
        <div className="text-slate-500 text-sm animate-pulse">Verificando licencia…</div>
      </div>
    )
  }

  // Show activation screen when not licensed
  if (licenseMode?.mode === 'expired' || licenseMode?.mode === 'invalid') {
    return (
      <Routes>
        <Route path="*" element={<Activation initialMode={licenseMode} onActivated={(mode) => setLicenseMode(mode)} />} />
      </Routes>
    )
  }

  return (
    <div className="flex h-screen overflow-hidden" style={{ background: '#070C18' }}>
      {/* Sidebar */}
      <nav
        className="w-52 flex-shrink-0 flex flex-col"
        style={{
          background: 'linear-gradient(180deg, #050B16 0%, #080F20 100%)',
          borderRight: '1px solid rgba(59,130,246,0.08)'
        }}
      >
        {/* Brand */}
        <div className="px-4 py-5" style={{ borderBottom: '1px solid rgba(59,130,246,0.08)' }}>
          <div className="flex items-center gap-2.5">
            <span style={{ fontSize: 20, filter: 'drop-shadow(0 0 8px #3B82F6)', color: '#60A5FA' }}>◈</span>
            <div>
              <div className="font-bold text-sm text-slate-100 tracking-wide">
                FBA<span className="text-blue-400">track</span>
              </div>
              <div className="text-[10px] text-slate-500 mt-0.5">Amazon FBA Manager</div>
            </div>
          </div>
        </div>

        {/* Trial badge */}
        {licenseMode?.mode === 'trial' && (
          <div
            className="mx-3 mt-2 mb-1 px-3 py-1.5 rounded-lg text-[10px] font-semibold text-center"
            style={{ background: 'rgba(251,191,36,0.1)', color: '#FBBF24', border: '1px solid rgba(251,191,36,0.2)' }}
          >
            {t('activation.trial')} — {licenseMode.daysLeft} {t('config.license.trialDays', { days: licenseMode.daysLeft }).split(' ').slice(1).join(' ')}
          </div>
        )}

        {/* Nav items */}
        <div className="flex-1 py-3 overflow-y-auto" style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          {NAV_ITEMS.map(({ to, icon: Icon, key }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              className={({ isActive }) =>
                'flex items-center gap-2.5 mx-2 px-3 py-2.5 rounded-xl text-sm transition-all duration-150 border-l-2 ' +
                (isActive
                  ? 'bg-blue-600/10 text-slate-100 font-semibold border-blue-500'
                  : 'text-slate-500 font-medium border-transparent hover:text-slate-300 hover:bg-white/[0.03]')
              }
              style={{ paddingLeft: 10 }}
            >
              <Icon size={15} />
              {t(`nav.${key}`)}
            </NavLink>
          ))}
        </div>

        {/* Footer */}
        <div className="px-4 py-3" style={{ borderTop: '1px solid rgba(59,130,246,0.08)' }}>
          <div className="text-[10px] text-slate-500 mb-1">Tasa del dólar</div>
          <div className="font-mono text-xs text-blue-400 font-semibold">
            RD${parseFloat(tasa).toFixed(2)} / US$1
          </div>
        </div>
      </nav>

      {/* Main content */}
      <main className="flex-1 overflow-y-auto" style={{ background: '#070C18' }}>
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
