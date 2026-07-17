interface KeepaConfig {
  api_key: string
}

interface KeepaProduct {
  asin: string
  title: string
  brand: string
  categoryTree: { catId: number; name: string }[]
  csv: number[][] // price history arrays
  salesRankReference: number
  salesRanks: Record<string, number[]>
  stats: Record<string, unknown>
  imagesCSV: string
  lastUpdate: number
}

interface KeepaResponse {
  timestamp: number
  tokensLeft: number
  refillIn: number
  refillRate: number
  tokenFlowReduction: number
  tokensConsumed: number
  products?: KeepaProduct[]
  error?: { type: string; message: string }
}

const BASE_URL = 'https://api.keepa.com'

// Domain IDs: 1=US, 2=UK, 3=DE, 4=FR, 5=JP, 6=CA, 8=IT, 9=ES, 10=IN
const DOMAINS: Record<string, number> = {
  us: 1, uk: 2, de: 3, fr: 4, jp: 5, ca: 6, it: 8, es: 9, in: 10
}

async function keepaRequest(config: KeepaConfig, path: string, params: Record<string, string>): Promise<KeepaResponse> {
  const url = new URL(path, BASE_URL)
  url.searchParams.set('key', config.api_key)
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v)

  const res = await fetch(url.toString())

  if (!res.ok) {
    const text = await res.text()
    throw new Error(`Keepa ${path} failed (${res.status}): ${text}`)
  }

  const data = await res.json() as KeepaResponse
  if (data.error) {
    throw new Error(`Keepa error: ${data.error.message}`)
  }

  return data
}

export async function testConnection(config: KeepaConfig): Promise<{ ok: boolean; message: string; tokensLeft?: number }> {
  try {
    const url = new URL('/token', BASE_URL)
    url.searchParams.set('key', config.api_key)
    const res = await fetch(url.toString())
    const data = await res.json() as KeepaResponse

    if (data.error) {
      return { ok: false, message: `Keepa error: ${data.error.message}` }
    }

    return {
      ok: true,
      message: `Keepa conectado. Tokens restantes: ${data.tokensLeft}`,
      tokensLeft: data.tokensLeft
    }
  } catch (e) {
    return { ok: false, message: (e as Error).message }
  }
}

export async function getProduct(config: KeepaConfig, asin: string, domain = 'us'): Promise<KeepaProduct | null> {
  const domainId = DOMAINS[domain] || 1
  const data = await keepaRequest(config, '/product', {
    asin,
    domain: String(domainId),
    stats: '180',
    history: '1',
    offers: '20'
  })

  return data.products?.[0] || null
}

export async function searchProducts(config: KeepaConfig, term: string, domain = 'us'): Promise<KeepaProduct[]> {
  const domainId = DOMAINS[domain] || 1
  const data = await keepaRequest(config, '/search', {
    domain: String(domainId),
    type: 'product',
    term
  })

  return data.products || []
}

export async function getTokenStatus(config: KeepaConfig): Promise<{ tokensLeft: number; refillIn: number; refillRate: number }> {
  const url = new URL('/token', BASE_URL)
  url.searchParams.set('key', config.api_key)
  const res = await fetch(url.toString())
  const data = await res.json() as KeepaResponse

  return {
    tokensLeft: data.tokensLeft,
    refillIn: data.refillIn,
    refillRate: data.refillRate
  }
}

// Convert Keepa time (minutes since epoch 2011-01-01) to JS Date
export function keepaTimeToDate(keepaMinutes: number): Date {
  const KEEPA_EPOCH = 1293840000000 // 2011-01-01 in ms
  return new Date(KEEPA_EPOCH + keepaMinutes * 60000)
}

// Convert Keepa price (cents, -1=out of stock, -2=no data) to USD
export function keepaPriceToUSD(keepaPrice: number): number | null {
  if (keepaPrice < 0) return null
  return keepaPrice / 100
}

export type { KeepaConfig, KeepaProduct, KeepaResponse }
