export {}

declare global {
  interface Window {
    api: {
      config: {
        get: () => Promise<Record<string, string>>
        set: (updates: Record<string, string>) => Promise<boolean>
      }
      liquidaciones: {
        list: () => Promise<unknown[]>
        get: (id: number) => Promise<unknown>
        transacciones: (id: number) => Promise<unknown[]>
        import: (content: string, nombre: string, archivo: string) => Promise<{ id: number; count: number }>
        delete: (id: number) => Promise<boolean>
      }
      productos: {
        list: () => Promise<unknown[]>
        create: (p: Record<string, unknown>) => Promise<string>
        update: (id: string, p: Record<string, unknown>) => Promise<boolean>
        delete: (id: string) => Promise<boolean>
      }
      ventas: {
        list: () => Promise<unknown[]>
        create: (v: Record<string, unknown>) => Promise<string>
        delete: (id: string) => Promise<boolean>
      }
      devoluciones: {
        list: () => Promise<unknown[]>
        create: (d: Record<string, unknown>) => Promise<string>
        delete: (id: string) => Promise<boolean>
      }
      gastos: {
        list: () => Promise<unknown[]>
        create: (g: Record<string, unknown>) => Promise<string>
        update: (id: string, g: Record<string, unknown>) => Promise<boolean>
        delete: (id: string) => Promise<boolean>
      }
      retiros: {
        list: () => Promise<unknown[]>
        create: (r: Record<string, unknown>) => Promise<string>
        delete: (id: string) => Promise<boolean>
      }
      dashboard: {
        stats: () => Promise<unknown>
      }
      dialog: {
        openFile: (filters: { name: string; extensions: string[] }[]) => Promise<{ content: string; name: string; path: string } | null>
      }
      analytics: {
        ventasPorDia: (dias?: number) => Promise<unknown[]>
        ingresosPorProducto: () => Promise<unknown[]>
        stockPorProducto: () => Promise<unknown[]>
        compararPeriodos: (id1: number, id2: number) => Promise<unknown>
      }
      export: {
        pdfData: (liquidacionId: number) => Promise<unknown>
      }
    }
  }
}
