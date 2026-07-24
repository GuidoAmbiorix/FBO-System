import { createHash } from 'crypto'
import { hostname, userInfo } from 'os'
import Database from 'better-sqlite3'
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './supabase-config'

const HEADERS = {
  apikey: SUPABASE_ANON_KEY,
  Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
  'Content-Type': 'application/json',
  Prefer: 'return=representation'
}

// ─── Machine ID ───────────────────────────────────────────────────────────────

/**
 * Returns a stable machine ID derived from hostname + username, persisted in
 * the SQLite config table so it survives across app restarts.
 */
export function getMachineId(db: Database.Database): string {
  const row = db.prepare("SELECT valor FROM config WHERE clave = 'machine_id'").get() as
    | { valor: string }
    | undefined
  if (row?.valor) return row.valor

  const seed = `${hostname()}::${userInfo().username}`
  const hash = createHash('sha256').update(seed).digest('hex')
  const id = [
    hash.slice(0, 8),
    hash.slice(8, 12),
    '4' + hash.slice(13, 16),
    ((parseInt(hash[16], 16) & 0x3) | 0x8).toString(16) + hash.slice(17, 20),
    hash.slice(20, 32)
  ].join('-')

  db.prepare("INSERT OR REPLACE INTO config (clave, valor) VALUES ('machine_id', ?)").run(id)
  return id
}

// ─── DB helpers ───────────────────────────────────────────────────────────────

interface LicenseDB {
  license_key: string | null
  license_status: string | null
  first_run_date: string | null
  last_validated: string | null
}

export function getLicenseFromDB(db: Database.Database): LicenseDB {
  const get = (clave: string): string | null => {
    const row = db
      .prepare('SELECT valor FROM config WHERE clave = ?')
      .get(clave) as { valor: string } | undefined
    return row?.valor ?? null
  }
  return {
    license_key: get('license_key'),
    license_status: get('license_status'),
    first_run_date: get('first_run_date'),
    last_validated: get('last_validated')
  }
}

export function saveLicenseStatus(
  db: Database.Database,
  key: string,
  status: string
): void {
  const stmt = db.prepare('INSERT OR REPLACE INTO config (clave, valor) VALUES (?, ?)')
  stmt.run('license_key', key)
  stmt.run('license_status', status)
  if (status === 'active') {
    stmt.run('last_validated', new Date().toISOString())
  }
}

function setConfig(db: Database.Database, clave: string, valor: string): void {
  db.prepare('INSERT OR REPLACE INTO config (clave, valor) VALUES (?, ?)').run(clave, valor)
}

// ─── Trial machine tracking ───────────────────────────────────────────────────

export async function checkTrialUsed(machineId: string): Promise<boolean> {
  try {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/trial_machines?machine_id=eq.${encodeURIComponent(machineId)}&select=machine_id`,
      { headers: HEADERS }
    )
    if (!res.ok) return false // fail open — don't block if Supabase down
    const rows = (await res.json()) as Array<unknown>
    return rows.length > 0
  } catch {
    return false // offline → allow trial (registered when back online)
  }
}

export async function registerTrialMachine(machineId: string): Promise<void> {
  try {
    await fetch(`${SUPABASE_URL}/rest/v1/trial_machines`, {
      method: 'POST',
      headers: { ...HEADERS, Prefer: 'return=minimal' },
      body: JSON.stringify({ machine_id: machineId })
    })
  } catch {
    // fire-and-forget
  }
}

// ─── Online validation ────────────────────────────────────────────────────────

export interface ValidationResult {
  valid: boolean
  message: string
  expiresAt?: string | null
}

export async function validateLicenseOnline(
  key: string,
  machineId: string
): Promise<ValidationResult> {
  // 1. Fetch the license record
  const licRes = await fetch(
    `${SUPABASE_URL}/rest/v1/licenses?key=eq.${encodeURIComponent(key)}&select=*`,
    { headers: HEADERS }
  )
  if (!licRes.ok) {
    throw new Error(`Supabase error: ${licRes.status}`)
  }
  const licenses = (await licRes.json()) as Array<{
    key: string
    max_activations: number
    expires_at: string | null
    active: boolean
  }>

  if (!licenses.length) {
    return { valid: false, message: 'Key no encontrada' }
  }

  const lic = licenses[0]

  if (!lic.active) {
    return { valid: false, message: 'Licencia inactiva' }
  }

  if (lic.expires_at && new Date(lic.expires_at) < new Date()) {
    return { valid: false, message: 'Licencia expirada' }
  }

  // 2. Check if this machine is already registered
  const machRes = await fetch(
    `${SUPABASE_URL}/rest/v1/license_machines?license_key=eq.${encodeURIComponent(key)}&machine_id=eq.${encodeURIComponent(machineId)}&select=*`,
    { headers: HEADERS }
  )
  if (!machRes.ok) throw new Error(`Supabase error: ${machRes.status}`)
  const machines = (await machRes.json()) as Array<unknown>

  if (!machines.length) {
    // Machine not registered — check activation count
    const countRes = await fetch(
      `${SUPABASE_URL}/rest/v1/license_machines?license_key=eq.${encodeURIComponent(key)}&select=id`,
      { headers: { ...HEADERS, Prefer: 'count=exact' } }
    )
    if (!countRes.ok) throw new Error(`Supabase error: ${countRes.status}`)
    const countHeader = countRes.headers.get('content-range') // e.g. "0-0/2"
    const total = countHeader ? parseInt(countHeader.split('/')[1] ?? '0', 10) : 0

    if (total >= lic.max_activations) {
      return { valid: false, message: 'Límite de activaciones alcanzado' }
    }

    // Register this machine
    const regRes = await fetch(`${SUPABASE_URL}/rest/v1/license_machines`, {
      method: 'POST',
      headers: HEADERS,
      body: JSON.stringify({ license_key: key, machine_id: machineId })
    })
    if (!regRes.ok) {
      const body = await regRes.text()
      throw new Error(`No se pudo registrar la máquina: ${body}`)
    }
  }

  return { valid: true, message: 'Activada', expiresAt: lic.expires_at }
}

// ─── Main check ───────────────────────────────────────────────────────────────

export type LicenseMode =
  | { mode: 'active'; key: string; expiresAt: string | null }
  | { mode: 'trial'; daysLeft: number }
  | { mode: 'expired' }
  | { mode: 'invalid'; message: string }

const TRIAL_DAYS = 7
const OFFLINE_GRACE_DAYS = 3

export async function checkLicense(db: Database.Database): Promise<LicenseMode> {
  const machineId = getMachineId(db)
  const stored = getLicenseFromDB(db)

  // Ensure first_run_date is set
  if (!stored.first_run_date) {
    const now = new Date().toISOString()
    setConfig(db, 'first_run_date', now)
    stored.first_run_date = now
    // Register this machine's trial in Supabase (fire-and-forget)
    registerTrialMachine(machineId)
  }

  // No license key → trial mode
  if (!stored.license_key) {
    const firstRun = new Date(stored.first_run_date)
    const diffMs = Date.now() - firstRun.getTime()
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24))
    const daysLeft = Math.max(0, TRIAL_DAYS - diffDays)
    if (daysLeft > 0) {
      return { mode: 'trial', daysLeft }
    }
    return { mode: 'expired' }
  }

  // Has a license key → validate online
  try {
    const result = await validateLicenseOnline(stored.license_key, machineId)
    if (result.valid) {
      saveLicenseStatus(db, stored.license_key, 'active')
      return { mode: 'active', key: stored.license_key, expiresAt: result.expiresAt ?? null }
    }
    // Online says invalid
    saveLicenseStatus(db, stored.license_key, 'invalid')
    return { mode: 'invalid', message: result.message }
  } catch {
    // Offline fallback: allow if last_validated is within grace period
    if (stored.last_validated) {
      const lastValidated = new Date(stored.last_validated)
      const diffMs = Date.now() - lastValidated.getTime()
      const diffDays = diffMs / (1000 * 60 * 60 * 24)
      if (diffDays <= OFFLINE_GRACE_DAYS) {
        return { mode: 'active', key: stored.license_key, expiresAt: null }
      }
    }
    return { mode: 'invalid', message: 'Sin conexión y gracia offline expirada' }
  }
}

// ─── Activate ─────────────────────────────────────────────────────────────────

export async function activateLicense(
  db: Database.Database,
  key: string
): Promise<{ success: boolean; message: string; expiresAt?: string | null }> {
  const machineId = getMachineId(db)
  try {
    const result = await validateLicenseOnline(key.trim().toUpperCase(), machineId)
    if (result.valid) {
      saveLicenseStatus(db, key.trim().toUpperCase(), 'active')
      return { success: true, message: result.message, expiresAt: result.expiresAt }
    }
    return { success: false, message: result.message }
  } catch (err) {
    return { success: false, message: (err as Error).message }
  }
}

// ─── Heartbeat ────────────────────────────────────────────────────────────────

export async function heartbeat(db: Database.Database): Promise<void> {
  try {
    const machineId = getMachineId(db)
    await fetch(`${SUPABASE_URL}/rest/v1/heartbeats`, {
      method: 'POST',
      headers: HEADERS,
      body: JSON.stringify({ machine_id: machineId, pinged_at: new Date().toISOString() })
    })
  } catch {
    // fire-and-forget — swallow errors silently
  }
}
