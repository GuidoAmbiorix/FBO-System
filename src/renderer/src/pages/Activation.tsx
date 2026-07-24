import { useState, useEffect, useRef } from 'react'
import { KeyRound, CheckCircle2, XCircle, Loader2, ShieldCheck, Clock } from 'lucide-react'
import { useTranslation } from 'react-i18next'

type LicenseMode =
  | { mode: 'active'; key: string; expiresAt: string | null }
  | { mode: 'trial'; daysLeft: number }
  | { mode: 'expired' }
  | { mode: 'invalid'; message: string }
  | null

interface Props {
  initialMode?: LicenseMode
  onActivated?: (mode: LicenseMode) => void
}

export default function Activation({ initialMode, onActivated }: Props) {
  const { t } = useTranslation()
  const [key, setKey] = useState('')
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle')
  const [message, setMessage] = useState('')
  const [machineId, setMachineId] = useState('')
  const [currentMode, setCurrentMode] = useState<LicenseMode>(initialMode ?? null)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    // Load machine ID for support reference
    window.api.license.getMachineId().then((id: string) => setMachineId(id))

    // Re-check license on mount in case initialMode wasn't passed
    if (!initialMode) {
      window.api.license.check().then((mode: LicenseMode) => setCurrentMode(mode))
    }
  }, [initialMode])

  // Auto-format key as XXXX-XXXX-XXXX-XXXX
  function handleKeyChange(e: React.ChangeEvent<HTMLInputElement>) {
    const raw = e.target.value.replace(/[^A-Za-z0-9]/g, '').toUpperCase()
    const chunks: string[] = []
    for (let i = 0; i < Math.min(raw.length, 16); i += 4) {
      chunks.push(raw.slice(i, i + 4))
    }
    setKey(chunks.join('-'))
  }

  async function handleActivate(e: React.FormEvent) {
    e.preventDefault()
    if (!key.trim()) return
    setStatus('loading')
    setMessage('')

    try {
      const result = await window.api.license.activate(key.trim())
      if (result.success) {
        setStatus('success')
        setMessage(t('activation.activationSuccess'))
        const newMode = await window.api.license.check()
        setCurrentMode(newMode)
        onActivated?.(newMode)
      } else {
        setStatus('error')
        setMessage(result.message || t('activation.invalidSub', { message: result.message }))
      }
    } catch {
      setStatus('error')
      setMessage(t('activation.invalidSub', { message: 'Connection error' }))
    }
  }

  const isTrialActive = currentMode?.mode === 'trial' && currentMode.daysLeft > 0
  const isExpired = currentMode?.mode === 'expired'
  const isInvalid = currentMode?.mode === 'invalid'

  return (
    <div
      className="flex h-screen flex-col items-center justify-center relative overflow-hidden"
      style={{ background: '#0a0f1e' }}
    >
      {/* Background glow */}
      <div
        className="absolute pointer-events-none"
        style={{
          width: 600,
          height: 600,
          borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(59,130,246,0.06) 0%, transparent 70%)',
          top: '50%',
          left: '50%',
          transform: 'translate(-50%, -50%)'
        }}
      />

      <div className="relative z-10 flex flex-col items-center w-full max-w-sm px-6">
        {/* Logo */}
        <div className="flex flex-col items-center mb-8">
          <span
            style={{
              fontSize: 40,
              filter: 'drop-shadow(0 0 18px #3B82F6)',
              color: '#60A5FA',
              lineHeight: 1,
              marginBottom: 12
            }}
          >
            ◈
          </span>
          <h1 className="text-2xl font-bold text-slate-100 tracking-wide">
            FBA<span className="text-blue-400">track</span>
          </h1>
          <p className="text-slate-500 text-sm mt-1">{t('activation.subtitle')}</p>
        </div>

        {/* Status banner */}
        {isTrialActive && currentMode?.mode === 'trial' && (
          <div
            className="w-full flex items-center gap-2.5 px-4 py-3 rounded-xl mb-6"
            style={{
              background: 'rgba(251,191,36,0.08)',
              border: '1px solid rgba(251,191,36,0.2)'
            }}
          >
            <Clock size={16} className="text-yellow-400 flex-shrink-0" />
            <div>
              <p className="text-yellow-300 text-sm font-semibold">{t('activation.trial')}</p>
              <p className="text-yellow-500/80 text-xs">
                {t('activation.trialRemaining', { days: currentMode.daysLeft })}
              </p>
            </div>
          </div>
        )}

        {isExpired && (
          <div
            className="w-full flex items-center gap-2.5 px-4 py-3 rounded-xl mb-6"
            style={{
              background: 'rgba(239,68,68,0.08)',
              border: '1px solid rgba(239,68,68,0.2)'
            }}
          >
            <XCircle size={16} className="text-red-400 flex-shrink-0" />
            <div>
              <p className="text-red-300 text-sm font-semibold">{t('activation.trialExpired')}</p>
              <p className="text-red-500/80 text-xs">{t('activation.trialExpiredSub')}</p>
            </div>
          </div>
        )}

        {isInvalid && currentMode?.mode === 'invalid' && (
          <div
            className="w-full flex items-center gap-2.5 px-4 py-3 rounded-xl mb-6"
            style={{
              background: 'rgba(239,68,68,0.08)',
              border: '1px solid rgba(239,68,68,0.2)'
            }}
          >
            <XCircle size={16} className="text-red-400 flex-shrink-0" />
            <div>
              <p className="text-red-300 text-sm font-semibold">{t('activation.invalid')}</p>
              <p className="text-red-500/80 text-xs">{t('activation.invalidSub', { message: currentMode.message })}</p>
            </div>
          </div>
        )}

        {/* Activation card */}
        <div
          className="w-full rounded-2xl p-6"
          style={{
            background: 'rgba(255,255,255,0.03)',
            border: '1px solid rgba(59,130,246,0.12)'
          }}
        >
          <div className="flex items-center gap-2 mb-5">
            <ShieldCheck size={18} className="text-blue-400" />
            <h2 className="text-slate-100 font-semibold text-sm">{t('activation.activateTitle')}</h2>
          </div>

          <form onSubmit={handleActivate}>
            {/* Key input */}
            <div className="mb-4">
              <label className="block text-xs text-slate-500 mb-2 font-medium">
                {t('activation.machineId')}
              </label>
              <div className="relative">
                <KeyRound
                  size={15}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-600"
                />
                <input
                  ref={inputRef}
                  type="text"
                  value={key}
                  onChange={handleKeyChange}
                  placeholder={t('activation.keyPlaceholder')}
                  maxLength={19}
                  spellCheck={false}
                  autoComplete="off"
                  className="w-full rounded-xl py-3 pl-9 pr-4 text-center font-mono tracking-widest text-sm text-slate-100 placeholder-slate-600 outline-none transition-all"
                  style={{
                    background: 'rgba(255,255,255,0.04)',
                    border: '1px solid rgba(59,130,246,0.2)',
                    letterSpacing: '0.12em'
                  }}
                  onFocus={(e) =>
                    (e.currentTarget.style.borderColor = 'rgba(59,130,246,0.5)')
                  }
                  onBlur={(e) =>
                    (e.currentTarget.style.borderColor = 'rgba(59,130,246,0.2)')
                  }
                  disabled={status === 'loading' || status === 'success'}
                />
              </div>
            </div>

            {/* Feedback message */}
            {status === 'success' && (
              <div className="flex items-center gap-2 mb-4 px-3 py-2.5 rounded-xl"
                style={{ background: 'rgba(34,197,94,0.08)', border: '1px solid rgba(34,197,94,0.2)' }}>
                <CheckCircle2 size={14} className="text-green-400 flex-shrink-0" />
                <p className="text-green-300 text-xs">{message}</p>
              </div>
            )}

            {status === 'error' && (
              <div className="flex items-center gap-2 mb-4 px-3 py-2.5 rounded-xl"
                style={{ background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.2)' }}>
                <XCircle size={14} className="text-red-400 flex-shrink-0" />
                <p className="text-red-300 text-xs">{message}</p>
              </div>
            )}

            {/* Submit button */}
            <button
              type="submit"
              disabled={!key.trim() || status === 'loading' || status === 'success'}
              className="w-full py-3 rounded-xl text-sm font-semibold transition-all duration-150 flex items-center justify-center gap-2"
              style={{
                background:
                  status === 'success'
                    ? 'rgba(34,197,94,0.15)'
                    : key.trim()
                    ? 'linear-gradient(135deg, #2563EB 0%, #1D4ED8 100%)'
                    : 'rgba(255,255,255,0.04)',
                color:
                  status === 'success'
                    ? '#4ADE80'
                    : key.trim()
                    ? '#fff'
                    : '#4B5563',
                border:
                  status === 'success'
                    ? '1px solid rgba(34,197,94,0.3)'
                    : '1px solid transparent',
                cursor: !key.trim() || status === 'loading' || status === 'success' ? 'not-allowed' : 'pointer'
              }}
            >
              {status === 'loading' ? (
                <>
                  <Loader2 size={15} className="animate-spin" />
                  {t('activation.verifying')}
                </>
              ) : status === 'success' ? (
                <>
                  <CheckCircle2 size={15} />
                  {t('activation.activated')}
                </>
              ) : (
                <>
                  <ShieldCheck size={15} />
                  {t('activation.activate')}
                </>
              )}
            </button>
          </form>
        </div>

        {/* Trial options */}
        <div className="mt-4 w-full flex flex-col items-center gap-2">
          {isTrialActive && (
            <button
              onClick={() => onActivated?.(currentMode)}
              className="text-xs text-slate-600 hover:text-slate-400 transition-colors underline underline-offset-2"
            >
              {t('activation.continueTrial')}
            </button>
          )}
          {!isTrialActive && (
            <button
              onClick={async () => {
                const mode = await window.api.license.startTrial() as typeof currentMode
                setCurrentMode(mode)
              }}
              className="w-full py-2.5 rounded-xl text-sm font-medium flex items-center justify-center gap-2 transition-all duration-150"
              style={{
                background: 'rgba(251,191,36,0.08)',
                border: '1px solid rgba(251,191,36,0.20)',
                color: '#FBBF24'
              }}
            >
              <Clock size={14} />
              {t('activation.startTrial')}
            </button>
          )}
        </div>

        {/* Machine ID footer */}
        <div className="mt-6 text-center">
          <p className="text-[10px] text-slate-700 mb-0.5">{t('activation.machineId')} (para soporte)</p>
          <p className="font-mono text-[10px] text-slate-600 select-all break-all">{machineId || '…'}</p>
        </div>
      </div>
    </div>
  )
}
