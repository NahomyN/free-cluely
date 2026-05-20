import { useEffect, useState } from "react"
import { X } from "lucide-react"

interface Props {
  onClose: () => void
}

export function SettingsPanel({ onClose }: Props) {
  const [endpoint, setEndpoint] = useState("")
  const [pin, setPin] = useState("")
  const [hasToken, setHasToken] = useState(false)
  const [isLocalDev, setIsLocalDev] = useState(false)
  const [localDevAvailable, setLocalDevAvailable] = useState(false)
  const [user, setUser] = useState<{
    display_name: string
    email: string
  } | null>(null)
  const [status, setStatus] = useState("")
  const [pairing, setPairing] = useState(false)
  const [localDevConnecting, setLocalDevConnecting] = useState(false)

  const refresh = async () => {
    const cfg = await window.electronAPI.getCasePanelConfig()
    setEndpoint(cfg.endpoint)
    setHasToken(cfg.hasToken)
    setUser(cfg.user)
    setIsLocalDev(cfg.isLocalDev)
    setLocalDevAvailable(cfg.localDevAvailable)
  }

  useEffect(() => {
    refresh()
  }, [])

  const handleSaveEndpoint = async () => {
    const result = await window.electronAPI.setCasePanelEndpoint(endpoint)
    if (result.ok) {
      setStatus("Endpoint saved.")
    } else {
      setStatus(`Error: ${result.error}`)
    }
  }

  const handlePair = async () => {
    setPairing(true)
    setStatus("Pairing...")
    const result = await window.electronAPI.casePanelPair(pin)
    setPairing(false)
    if (result.ok) {
      setStatus(`Paired as ${result.user.display_name}.`)
      setPin("")
      await refresh()
    } else {
      setStatus(`Error: ${result.error}`)
    }
  }

  const handleConnectLocalDev = async () => {
    setLocalDevConnecting(true)
    setStatus("Connecting to local CasePanel...")
    const result = await window.electronAPI.casePanelConnectLocalDev()
    setLocalDevConnecting(false)
    if (result.ok) {
      setEndpoint(result.endpoint)
      setStatus(`Connected to local CasePanel as ${result.user.display_name}.`)
      await refresh()
    } else {
      setStatus(`Error: ${result.error}`)
    }
  }

  const handleUnpair = async () => {
    await window.electronAPI.casePanelUnpair()
    setStatus("Unpaired.")
    await refresh()
  }

  return (
    <div className="hud-panel p-3 flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <span className="hud-caption">CasePanel settings</span>
        <button
          onClick={onClose}
          className="hud-icon-btn"
          title="Close settings"
          type="button"
        >
          <X className="w-3.5 h-3.5" aria-hidden />
        </button>
      </div>

      <div className="flex flex-col gap-1.5">
        <label className="hud-caption">Endpoint URL</label>
        <div className="flex gap-2">
          <input
            type="text"
            value={endpoint}
            onChange={(e) => setEndpoint(e.target.value)}
            placeholder="http://localhost:8000"
            className="hud-input"
          />
          <button
            onClick={handleSaveEndpoint}
            className="hud-btn shrink-0"
            type="button"
          >
            Save
          </button>
        </div>
        {localDevAvailable && (
          <button
            onClick={handleConnectLocalDev}
            disabled={localDevConnecting}
            className="hud-btn self-start"
            type="button"
          >
            {localDevConnecting ? "Connecting..." : "Connect local dev"}
          </button>
        )}
      </div>

      <div
        className="border-t pt-3 flex flex-col gap-2"
        style={{ borderColor: "rgba(255,255,255,0.07)" }}
      >
        <span className="hud-caption">Pairing</span>
        {hasToken && user ? (
          <div className="flex items-center justify-between gap-3 rounded-lg px-3 py-2 bg-white/[0.04]">
            <div className="min-w-0">
              <div className="text-[10px] tracking-widest uppercase text-[rgb(122,230,197)]">
                Paired
              </div>
              <div className="text-[12.5px] text-white/85 truncate">
                {user.display_name}
              </div>
              <div className="text-[11px] text-white/40 truncate">
                {user.email}
              </div>
              {isLocalDev && (
                <div className="text-[11px] text-white/40 truncate">
                  localhost:8000
                </div>
              )}
            </div>
            <button
              onClick={handleUnpair}
              className="hud-btn shrink-0"
              type="button"
            >
              Unpair
            </button>
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            <p className="text-[11px] leading-relaxed text-white/45">
              Open CasePanel web - Settings - "Pair desktop overlay", then enter
              the 5-digit code.
            </p>
            <div className="flex gap-2">
              <input
                type="text"
                inputMode="numeric"
                pattern="\d{5}"
                maxLength={5}
                value={pin}
                onChange={(e) =>
                  setPin(e.target.value.replace(/\D/g, ""))
                }
                placeholder="0 0 0 0 0"
                className="hud-input text-center tracking-[0.5em]"
              />
              <button
                onClick={handlePair}
                disabled={pin.length !== 5 || pairing || !endpoint}
                className="hud-btn hud-btn-primary shrink-0"
                type="button"
              >
                Pair
              </button>
            </div>
          </div>
        )}
      </div>

      {status && (
        <div className="text-[11px] text-white/55">{status}</div>
      )}
    </div>
  )
}
