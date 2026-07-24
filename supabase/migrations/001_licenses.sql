-- Run this in Supabase SQL Editor (https://supabase.com/dashboard/project/xbgzesapmhaskbhixlvx/sql)

CREATE TABLE IF NOT EXISTS licenses (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  key TEXT UNIQUE NOT NULL,
  max_activations INT DEFAULT 1,
  expires_at TIMESTAMPTZ,
  active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now(),
  notes TEXT
);

CREATE TABLE IF NOT EXISTS license_machines (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  license_key TEXT NOT NULL REFERENCES licenses(key),
  machine_id TEXT NOT NULL,
  activated_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(license_key, machine_id)
);

CREATE TABLE IF NOT EXISTS heartbeats (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  machine_id TEXT,
  pinged_at TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE licenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE license_machines ENABLE ROW LEVEL SECURITY;
ALTER TABLE heartbeats ENABLE ROW LEVEL SECURITY;

-- Anon can read licenses (the key itself is the secret)
CREATE POLICY "anon read licenses" ON licenses FOR SELECT TO anon USING (true);

-- Anon can read and insert machines
CREATE POLICY "anon read machines" ON license_machines FOR SELECT TO anon USING (true);
CREATE POLICY "anon insert machines" ON license_machines FOR INSERT TO anon WITH CHECK (true);

-- Anon can insert and read heartbeats
CREATE POLICY "anon insert heartbeats" ON heartbeats FOR INSERT TO anon WITH CHECK (true);
CREATE POLICY "anon read heartbeats" ON heartbeats FOR SELECT TO anon USING (true);
