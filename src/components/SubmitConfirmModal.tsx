interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  patientLabel: string
  chiefComplaint: string
  screenshotCount: number
  onConfirm: () => void
}

// Inline confirmation panel (not a portalled overlay). The window is sized to
// its content, so a fixed centered dialog would be clipped by the small
// frameless window — an inline step also reads better for an ephemeral HUD.
export function SubmitConfirmModal({
  open,
  onOpenChange,
  patientLabel,
  chiefComplaint,
  screenshotCount,
  onConfirm,
}: Props) {
  if (!open) return null

  const ready =
    Boolean(patientLabel) && Boolean(chiefComplaint) && screenshotCount > 0

  const field = (label: string, value: string | number, ok: boolean) => (
    <div className="flex items-center justify-between gap-3">
      <span className="hud-caption">{label}</span>
      <span
        className={
          ok ? "text-[12.5px] text-white/85" : "text-[12.5px] text-[rgb(240,148,148)]"
        }
      >
        {ok ? value : "(missing)"}
      </span>
    </div>
  )

  return (
    <div
      className="hud-panel p-3 flex flex-col gap-3"
      style={{
        borderColor: "rgba(122,230,197,0.28)",
        background: "rgba(122,230,197,0.04)",
      }}
    >
      <span className="hud-caption">Confirm submission</span>

      <div className="flex flex-col gap-2">
        {field("Patient", patientLabel, Boolean(patientLabel))}
        {field("Chief complaint", chiefComplaint, Boolean(chiefComplaint))}
        {field("Screenshots", screenshotCount, screenshotCount > 0)}
      </div>

      <div className="flex gap-2 justify-end">
        <button
          onClick={() => onOpenChange(false)}
          className="hud-btn"
          type="button"
        >
          Cancel
        </button>
        <button
          onClick={onConfirm}
          disabled={!ready}
          className="hud-btn hud-btn-primary"
          type="button"
        >
          Confirm &amp; submit
        </button>
      </div>
    </div>
  )
}
