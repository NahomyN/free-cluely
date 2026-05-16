import { useEffect, useState } from "react"

interface Props {
  onClose: () => void
}

export function SettingsPanel({ onClose }: Props) {
  const [endpoint, setEndpoint] = useState("")
  const [pin, setPin] = useState("")
  const [hasToken, setHasToken] = useState(false)
  const [user, setUser] = useState<{ display_name: string; email: string } | null>(null)
  const [status, setStatus] = useState("")
  const [pairing, setPairing] = useState(false)

  const refresh = async () => {
    const cfg = await window.electronAPI.getCasePanelConfig()
    setEndpoint(cfg.endpoint)
    setHasToken(cfg.hasToken)
    setUser(cfg.user)
  }

  useEffect(() => {
    refresh()
  }, [])

  const handleSaveEndpoint = async () => {
    await window.electronAPI.setCasePanelEndpoint(endpoint)
    setStatus("Endpoint saved.")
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

  const handleUnpair = async () => {
    await window.electronAPI.casePanelUnpair()
    setStatus("Unpaired.")
    await refresh()
  }

  return (
    <div className="p-4 flex flex-col gap-3 text-white bg-zinc-900/95 rounded-lg w-full max-w-md">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">CasePanel settings</h2>
        <button
          onClick={onClose}
          className="px-2 py-1 bg-white/10 rounded hover:bg-white/20 text-xs"
        >
          Close
        </button>
      </div>

      <label className="flex flex-col gap-1 text-sm">
        Endpoint URL
        <div className="flex gap-2">
          <input
            type="text"
            value={endpoint}
            onChange={(e) => setEndpoint(e.target.value)}
            placeholder="http://localhost:7777"
            className="flex-1 bg-white/5 px-3 py-2 rounded outline-none focus:bg-white/10 text-sm"
          />
          <button
            onClick={handleSaveEndpoint}
            className="px-3 py-2 bg-blue-600 rounded hover:bg-blue-700 text-sm"
          >
            Save
          </button>
        </div>
      </label>

      <div className="border-t border-white/10 pt-3 flex flex-col gap-2">
        <div className="text-sm font-medium">Pairing</div>
        {hasToken && user ? (
          <div className="flex items-center justify-between bg-white/5 rounded px-3 py-2 text-sm">
            <div>
              <div className="text-green-400 text-xs">Paired</div>
              <div>{user.display_name}</div>
              <div className="text-white/50 text-xs">{user.email}</div>
            </div>
            <button
              onClick={handleUnpair}
              className="px-3 py-1 bg-red-600/80 rounded hover:bg-red-600 text-xs"
            >
              Unpair
            </button>
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            <p className="text-xs text-white/60">
              Open CasePanel web -&gt; Settings -&gt; "Pair desktop overlay" -&gt; enter the
              5-digit code below.
            </p>
            <div className="flex gap-2">
              <input
                type="text"
                inputMode="numeric"
                pattern="\d{5}"
                maxLength={5}
                value={pin}
                onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))}
                placeholder="12345"
                className="flex-1 bg-white/5 px-3 py-2 rounded outline-none focus:bg-white/10 text-sm font-mono tracking-widest text-center"
              />
              <button
                onClick={handlePair}
                disabled={pin.length !== 5 || pairing || !endpoint}
                className="px-3 py-2 bg-blue-600 rounded hover:bg-blue-700 disabled:bg-zinc-700 disabled:cursor-not-allowed text-sm"
              >
                Pair
              </button>
            </div>
          </div>
        )}
      </div>

      {status && <div className="text-sm text-white/70">{status}</div>}
    </div>
  )
}
