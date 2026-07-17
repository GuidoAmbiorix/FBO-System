import { net } from 'electron'

interface SPAPIConfig {
  client_id: string
  client_secret: string
  refresh_token: string
  marketplace_id: string
  region: string
}

interface TokenCache {
  access_token: string
  expires_at: number
}

let tokenCache: TokenCache | null = null

function getEndpoint(region: string): string {
  const endpoints: Record<string, string> = {
    na: 'https://sellingpartnerapi-na.amazon.com',
    eu: 'https://sellingpartnerapi-eu.amazon.com',
    fe: 'https://sellingpartnerapi-fe.amazon.com'
  }
  return endpoints[region] || endpoints.na
}

async function getAccessToken(config: SPAPIConfig): Promise<string> {
  if (tokenCache && Date.now() < tokenCache.expires_at - 60000) {
    return tokenCache.access_token
  }

  const body = new URLSearchParams({
    grant_type: 'refresh_token',
    refresh_token: config.refresh_token,
    client_id: config.client_id,
    client_secret: config.client_secret
  })

  const res = await fetch('https://api.amazon.com/auth/o2/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString()
  })

  if (!res.ok) {
    const text = await res.text()
    throw new Error(`SP-API auth failed (${res.status}): ${text}`)
  }

  const data = await res.json() as { access_token: string; expires_in: number }
  tokenCache = {
    access_token: data.access_token,
    expires_at: Date.now() + data.expires_in * 1000
  }
  return data.access_token
}

async function spApiRequest(config: SPAPIConfig, path: string, params?: Record<string, string>): Promise<unknown> {
  const token = await getAccessToken(config)
  const endpoint = getEndpoint(config.region)
  const url = new URL(path, endpoint)
  if (params) {
    for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v)
  }

  const res = await fetch(url.toString(), {
    headers: {
      'x-amz-access-token': token,
      'Content-Type': 'application/json'
    }
  })

  if (!res.ok) {
    const text = await res.text()
    throw new Error(`SP-API ${path} failed (${res.status}): ${text}`)
  }

  return res.json()
}

export async function testConnection(config: SPAPIConfig): Promise<{ ok: boolean; message: string }> {
  try {
    await getAccessToken(config)
    return { ok: true, message: 'Conexión SP-API exitosa' }
  } catch (e) {
    return { ok: false, message: (e as Error).message }
  }
}

export async function getOrders(config: SPAPIConfig, createdAfter: string): Promise<unknown> {
  return spApiRequest(config, '/orders/v0/orders', {
    MarketplaceIds: config.marketplace_id,
    CreatedAfter: createdAfter,
    FulfillmentChannels: 'AFN'
  })
}

export async function getInventorySummaries(config: SPAPIConfig): Promise<unknown> {
  return spApiRequest(config, '/fba/inventory/v1/summaries', {
    marketplaceIds: config.marketplace_id,
    granularityType: 'Marketplace',
    granularityId: config.marketplace_id,
    details: 'true'
  })
}

export async function getFinancialEvents(config: SPAPIConfig, postedAfter: string): Promise<unknown> {
  return spApiRequest(config, '/finances/v0/financialEvents', {
    PostedAfter: postedAfter
  })
}

export async function getMyFeesEstimate(config: SPAPIConfig, asin: string, price: number): Promise<unknown> {
  const token = await getAccessToken(config)
  const endpoint = getEndpoint(config.region)
  const url = `${endpoint}/products/fees/v0/items/${asin}/feesEstimate`

  const body = {
    FeesEstimateRequest: {
      MarketplaceId: config.marketplace_id,
      IsAmazonFulfilled: true,
      PriceToEstimateFees: {
        ListingPrice: { CurrencyCode: 'USD', Amount: price }
      },
      Identifier: `fees-${asin}`
    }
  }

  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'x-amz-access-token': token,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(body)
  })

  if (!res.ok) {
    const text = await res.text()
    throw new Error(`SP-API fees failed (${res.status}): ${text}`)
  }

  return res.json()
}

export type { SPAPIConfig }
