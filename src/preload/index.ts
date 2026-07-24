import { contextBridge, ipcRenderer } from 'electron'

const api = {
  config: {
    get: () => ipcRenderer.invoke('config:get'),
    set: (updates: Record<string, string>) => ipcRenderer.invoke('config:set', updates)
  },
  liquidaciones: {
    list: () => ipcRenderer.invoke('liquidaciones:list'),
    get: (id: number) => ipcRenderer.invoke('liquidaciones:get', id),
    transacciones: (id: number) => ipcRenderer.invoke('liquidaciones:transacciones', id),
    import: (content: string, nombre: string, archivo: string) => ipcRenderer.invoke('liquidaciones:import', content, nombre, archivo),
    delete: (id: number) => ipcRenderer.invoke('liquidaciones:delete', id)
  },
  productos: {
    list: () => ipcRenderer.invoke('productos:list'),
    create: (p: Record<string, unknown>) => ipcRenderer.invoke('productos:create', p),
    update: (id: string, p: Record<string, unknown>) => ipcRenderer.invoke('productos:update', id, p),
    delete: (id: string) => ipcRenderer.invoke('productos:delete', id),
    nuevoLote: (id: string, unidades: number, notas: string) => ipcRenderer.invoke('productos:nuevo-lote', id, unidades, notas)
  },
  ventas: {
    list: () => ipcRenderer.invoke('ventas:list'),
    create: (v: Record<string, unknown>) => ipcRenderer.invoke('ventas:create', v),
    delete: (id: string) => ipcRenderer.invoke('ventas:delete', id)
  },
  devoluciones: {
    list: () => ipcRenderer.invoke('devoluciones:list'),
    create: (d: Record<string, unknown>) => ipcRenderer.invoke('devoluciones:create', d),
    delete: (id: string) => ipcRenderer.invoke('devoluciones:delete', id)
  },
  gastos: {
    list: () => ipcRenderer.invoke('gastos:list'),
    create: (g: Record<string, unknown>) => ipcRenderer.invoke('gastos:create', g),
    update: (id: string, g: Record<string, unknown>) => ipcRenderer.invoke('gastos:update', id, g),
    delete: (id: string) => ipcRenderer.invoke('gastos:delete', id)
  },
  retiros: {
    list: () => ipcRenderer.invoke('retiros:list'),
    create: (r: Record<string, unknown>) => ipcRenderer.invoke('retiros:create', r),
    delete: (id: string) => ipcRenderer.invoke('retiros:delete', id),
    sumaPorProducto: () => ipcRenderer.invoke('retiros:suma-por-producto')
  },
  dashboard: {
    stats: () => ipcRenderer.invoke('dashboard:stats')
  },
  dialog: {
    openFile: (filters: Electron.FileFilter[]) => ipcRenderer.invoke('dialog:openFile', filters)
  },
  analytics: {
    ventasPorDia: (dias?: number) => ipcRenderer.invoke('analytics:ventas-por-dia', dias),
    ingresosPorProducto: () => ipcRenderer.invoke('analytics:ingresos-por-producto'),
    stockPorProducto: () => ipcRenderer.invoke('analytics:stock-por-producto'),
    gananciaPorProducto: () => ipcRenderer.invoke('analytics:ganancia-por-producto'),
    compararPeriodos: (id1: number, id2: number) => ipcRenderer.invoke('analytics:comparar-periodos', id1, id2)
  },
  export: {
    pdfData: (liquidacionId: number) => ipcRenderer.invoke('export:pdf-data', liquidacionId)
  },
  apiConfig: {
    get: () => ipcRenderer.invoke('api:get-config'),
    set: (updates: Record<string, string>) => ipcRenderer.invoke('api:set-config', updates)
  },
  spApi: {
    test: () => ipcRenderer.invoke('api:sp-test'),
    orders: (createdAfter: string) => ipcRenderer.invoke('api:sp-orders', createdAfter),
    inventory: () => ipcRenderer.invoke('api:sp-inventory'),
    finances: (postedAfter: string) => ipcRenderer.invoke('api:sp-finances', postedAfter),
    fees: (asin: string, price: number) => ipcRenderer.invoke('api:sp-fees', asin, price)
  },
  keepa: {
    test: () => ipcRenderer.invoke('api:keepa-test'),
    product: (asin: string, domain?: string) => ipcRenderer.invoke('api:keepa-product', asin, domain),
    search: (term: string, domain?: string) => ipcRenderer.invoke('api:keepa-search', term, domain),
    tokens: () => ipcRenderer.invoke('api:keepa-tokens')
  },
  license: {
    check: () => ipcRenderer.invoke('license:check'),
    activate: (key: string) => ipcRenderer.invoke('license:activate', key),
    getMachineId: () => ipcRenderer.invoke('license:get-machine-id'),
    startTrial: () => ipcRenderer.invoke('license:start-trial')
  },
  reembolsos: {
    list: () => ipcRenderer.invoke('reembolsos:list'),
    create: (r: Record<string, unknown>) => ipcRenderer.invoke('reembolsos:create', r),
    update: (id: string, r: Record<string, unknown>) => ipcRenderer.invoke('reembolsos:update', id, r),
    delete: (id: string) => ipcRenderer.invoke('reembolsos:delete', id),
    stats: () => ipcRenderer.invoke('reembolsos:stats')
  },
  capitalRiesgo: () => ipcRenderer.invoke('analytics:capital-riesgo'),
  cortes: {
    list: () => ipcRenderer.invoke('cortes:list'),
    crear: (productoId: string) => ipcRenderer.invoke('cortes:crear', productoId)
  }
}

contextBridge.exposeInMainWorld('api', api)

declare global {
  interface Window {
    api: typeof api
  }
}
