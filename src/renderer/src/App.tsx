import { useState, useEffect } from 'react'
import { Routes, Route, NavLink } from 'react-router-dom'
import { LayoutDashboard, Package, FileText, ShoppingCart, TrendingDown, Wallet, DollarSign, Settings } from 'lucide-react'
import Dashboard from './pages/Dashboard'
import Productos from './pages/Productos'
import Liquidaciones from './pages/Liquidaciones'
import Ventas from './pages/Ventas'
import Devoluciones from './pages/Devoluciones'
import Gastos from './pages/Gastos'
import Retiros from './pages/Retiros'
import Config from './pages/Config'

const NAV = [
  { to: '/', icon: LayoutDashboard, label: 'Resumen' },
  { to: '/productos', icon: Package, label: 'Productos' },
  { to: '/liquidaciones', icon: FileText, label: 'Liquidaciones' },
  { to: '/ventas', icon: ShoppingCart, label: 'Ventas' },
  { to: '/devoluciones', icon: TrendingDown, label: 'Devoluciones' },
  { to: '/gastos', icon: Wallet, label: 'Gastos' },
  { to: '/retiros', icon: DollarSign, label: 'Retiros' },
  { to: '/config', icon: Settings, label: 'Ajustes' },
]

export default function App() {
  const [tasa, setTasa] = useState('60.00')

  useEffect(() => {
    window.api.config.get().then((cfg: Record<string, string>) => setTasa(cfg.tasa_usd_dop || '60.00'))
  }, [])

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
                Queren <span className="text-blue-400">FBA</span>
              </div>
              <div className="text-[10px] text-slate-500 mt-0.5">Control total</div>
            </div>
          </div>
        </div>

        {/* Nav items */}
        <div className="flex-1 py-3 overflow-y-auto" style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          {NAV.map(({ to, icon: Icon, label }) => (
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
              {label}
            </NavLink>
          ))}
        </div>

        {/* Footer tasa */}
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
          <Route path="/config" element={<Config />} />
        </Routes>
      </main>
    </div>
  )
}
