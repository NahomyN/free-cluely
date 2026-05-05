import * as Dialog from "@radix-ui/react-dialog"

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  patientLabel: string
  chiefComplaint: string
  screenshotCount: number
  onConfirm: () => void
}

export function SubmitConfirmModal({
  open,
  onOpenChange,
  patientLabel,
  chiefComplaint,
  screenshotCount,
  onConfirm,
}: Props) {
  const ready =
    Boolean(patientLabel) && Boolean(chiefComplaint) && screenshotCount > 0

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 bg-black/50 z-50" />
        <Dialog.Content className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-zinc-900 text-white p-6 rounded-lg max-w-md w-full z-50 shadow-2xl">
          <Dialog.Title className="text-lg font-semibold mb-3">
            Confirm submission
          </Dialog.Title>
          <div className="space-y-3 text-sm">
            <div>
              <div className="text-white/60 text-xs uppercase tracking-wide">Patient</div>
              <div>
                {patientLabel || <span className="text-red-400">(missing)</span>}
              </div>
            </div>
            <div>
              <div className="text-white/60 text-xs uppercase tracking-wide">Chief complaint</div>
              <div>
                {chiefComplaint || <span className="text-red-400">(missing)</span>}
              </div>
            </div>
            <div>
              <div className="text-white/60 text-xs uppercase tracking-wide">Screenshots in batch</div>
              <div>{screenshotCount}</div>
            </div>
          </div>
          <div className="flex gap-2 mt-6 justify-end">
            <Dialog.Close className="px-4 py-2 bg-white/10 rounded hover:bg-white/20 text-sm">
              Cancel
            </Dialog.Close>
            <button
              onClick={onConfirm}
              disabled={!ready}
              className="px-4 py-2 bg-blue-600 rounded hover:bg-blue-700 disabled:bg-zinc-700 disabled:cursor-not-allowed text-sm"
            >
              Confirm and submit
            </button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
