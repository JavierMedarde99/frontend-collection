import { useState } from 'react'
import { createPortal } from 'react-dom'
import StarRating from './StarRating'
import type { ProgressExtras } from './ReadingProgressBar'

export interface StartReadingDialogProps {
  /** Total de páginas del libro. Si falta, se acepta cualquier valor. */
  pages: number | undefined
  onSave: (pagesRead: number, extras?: ProgressExtras) => void | Promise<void>
  onClose: () => void
  busy?: boolean
}

/**
 * Diálogo para pasar un libro de TO_READ a READING indicando las páginas
 * leídas. Si se alcanza el total, pide valoración y el libro pasa a COMPLETED.
 */
export default function StartReadingDialog({ pages, onSave, onClose, busy = false }: StartReadingDialogProps) {
  const [draft, setDraft] = useState('0')
  const [finishStart, setFinishStart] = useState(0)
  const [finishComment, setFinishComment] = useState('')

  const value = draft === '' ? NaN : Number(draft)
  const invalid = Number.isNaN(value) || value < 0
  const exceeds = pages !== undefined && draft !== '' && value > pages
  const finishes = pages !== undefined && pages > 0 && !invalid && !exceeds && value === pages

  function handleSave() {
    if (invalid || exceeds) return
    if (finishes) {
      onSave(value, { start: finishStart || undefined, comment: finishComment.trim() || undefined })
    } else {
      onSave(value)
    }
  }

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/40 backdrop-blur-md modal-sheet"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Empezar a leer"
        className="modal w-full max-w-xs"
        onClick={(e) => e.stopPropagation()}
      >
        <h3 className="font-display text-heading-sm mb-1">Empezar a leer</h3>
        {pages !== undefined && <p className="text-body text-graphite mb-5">De {pages} páginas en total</p>}

        <label className="label" htmlFor="start-reading-input">
          Nº de páginas leídas
        </label>
        <input
          id="start-reading-input"
          className="input"
          type="number"
          min="0"
          max={pages}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
        />
        {exceeds && <p className="text-caption text-red-600 mt-1">No puede exceder el total de páginas</p>}
        {finishes && (
          <div className="mt-4 border-t border-silver/60 pt-4">
            <p className="text-body font-medium mb-2">¡Última página! Valora el libro</p>
            <StarRating value={finishStart} onChange={setFinishStart} />
            <label className="label mt-4" htmlFor="start-reading-finish-comment">
              Comentario
            </label>
            <textarea
              id="start-reading-finish-comment"
              className="input !h-auto !min-h-[80px] !py-3"
              value={finishComment}
              onChange={(e) => setFinishComment(e.target.value)}
              placeholder="Notas personales…"
            />
          </div>
        )}

        <div className="flex justify-end gap-3 mt-6 border-t border-silver/60 pt-5">
          <button type="button" className="btn-ghost" onClick={onClose} disabled={busy}>
            Cancelar
          </button>
          <button
            type="button"
            className="btn-primary"
            onClick={handleSave}
            disabled={invalid || exceeds || busy}
          >
            Guardar
          </button>
        </div>
      </div>
    </div>,
    document.body,
  )
}
