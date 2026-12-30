import { useEffect, useRef } from 'react'
import { btnPrimary, btnSecondary } from '../ui/styles.ts'

/** Small modal confirmation. Focus starts on the safe choice; Escape cancels. */
export function ConfirmDialog({ title, body, confirmLabel, cancelLabel, onConfirm, onCancel }: {
  title: string
  body: string
  confirmLabel: string
  cancelLabel: string
  onConfirm: () => void
  onCancel: () => void
}) {
  const cancelRef = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    cancelRef.current?.focus()
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onCancel() }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onCancel])
  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/50 p-4 sm:items-center" onClick={onCancel}>
      <div role="alertdialog" aria-modal="true" aria-labelledby="confirm-title" aria-describedby="confirm-body" onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl dark:bg-ink-800">
        <h2 id="confirm-title" className="text-lg font-bold">{title}</h2>
        <p id="confirm-body" className="mt-2 text-ink-600 dark:text-ink-200">{body}</p>
        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button ref={cancelRef} type="button" className={btnSecondary} onClick={onCancel}>{cancelLabel}</button>
          <button type="button" className={`${btnPrimary} !bg-red-700 hover:!bg-red-800 dark:!bg-red-400 dark:!text-ink-950`} onClick={onConfirm}>{confirmLabel}</button>
        </div>
      </div>
    </div>
  )
}
