import type { LicenseMode } from './license'

// Shared mutable state to avoid circular imports between index.ts and license-ipc.ts
export let currentLicenseMode: LicenseMode | null = null

export function setCurrentLicenseMode(mode: LicenseMode): void {
  currentLicenseMode = mode
}
