#!/usr/bin/env node
// Usage: node tools/generate-key.js <days> [notes]
// Example: node tools/generate-key.js 365 "Cliente: Juan Pérez"
//
// Inserts a new license into Supabase and prints the generated key.
// Fill in SERVICE_ROLE_KEY before running.

const SUPABASE_URL = 'https://xbgzesapmhaskbhixlvx.supabase.co'
const SERVICE_ROLE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InhiZ3plc2FwbWhhc2tiaGl4bHZ4Iiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc4NDY1MDY4NCwiZXhwIjoyMTAwMjI2Njg0fQ.GZJ7utirRjNC3LrtW8qBlehVzcQ-G0kGlsBtiFmBgj4'

function generateKey() {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'
  const segment = () =>
    Array.from({ length: 4 }, () => chars[Math.floor(Math.random() * chars.length)]).join('')
  return [segment(), segment(), segment(), segment()].join('-')
}

async function main() {
  if (SERVICE_ROLE_KEY === 'REPLACE_WITH_SERVICE_ROLE_KEY') {
    console.error('ERROR: Set SERVICE_ROLE_KEY in tools/generate-key.js before running.')
    process.exit(1)
  }

  const days = parseInt(process.argv[2] || '365', 10)
  const notes = process.argv[3] || ''

  if (isNaN(days) || days <= 0) {
    console.error('Usage: node tools/generate-key.js <days> [notes]')
    process.exit(1)
  }

  const key = generateKey()
  const expiresAt = new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString()

  const headers = {
    apikey: SERVICE_ROLE_KEY,
    Authorization: `Bearer ${SERVICE_ROLE_KEY}`,
    'Content-Type': 'application/json',
    Prefer: 'return=representation'
  }

  const res = await fetch(`${SUPABASE_URL}/rest/v1/licenses`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      key,
      max_activations: 1,
      expires_at: expiresAt,
      active: true,
      notes: notes || null
    })
  })

  if (!res.ok) {
    const body = await res.text()
    console.error('Error inserting license:', res.status, body)
    process.exit(1)
  }

  const [record] = await res.json()

  console.log('\n✅ Licencia creada exitosamente\n')
  console.log(`  Clave:      ${key}`)
  console.log(`  Expira:     ${new Date(expiresAt).toLocaleDateString('es-DO', { year: 'numeric', month: 'long', day: 'numeric' })}`)
  console.log(`  Días:       ${days}`)
  if (notes) console.log(`  Notas:      ${notes}`)
  console.log(`  ID:         ${record?.id || 'N/A'}`)
  console.log()
}

main().catch((err) => {
  console.error('Error inesperado:', err)
  process.exit(1)
})
