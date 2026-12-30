import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import ActionLink from './ActionLink'
import CardMenu from './CardMenu'
import OwnerLine from './OwnerLine'
import GenreBadges from './GenreBadges'
import ReadingProgressBar, { type ProgressExtras } from './ReadingProgressBar'
import StartReadingDialog from './StartReadingDialog'
import MarkAsOwnedDialog from './MarkAsOwnedDialog'
import { updateBook, updateReadingProgress, bookToFormData } from '../api/booksApi'
import { BookState } from '../types'
import StatusBadge from './StatusBadge'
import StarRating from './StarRating'
import { TYPE_LABELS, TYPE_BADGE_COLORS } from '../constants/books'
import type { Book } from '../types'

interface BookCardProps {
  book: Book
  index?: number
  onDelete: () => Promise<void>
  readOnly?: boolean
}

export default function BookCard({ book, index = 0, onDelete, readOnly = false }: BookCardProps) {
  const typeColor = TYPE_BADGE_COLORS[book.type] || TYPE_BADGE_COLORS.NOVEL
  const [progressError, setProgressError] = useState<string | null>(null)
  const [override, setOverride] = useState<Partial<Book>>({})
  const [starting, setStarting] = useState(false)
  const [markingOwned, setMarkingOwned] = useState(false)

  const shown = { ...book, ...override }

  useEffect(() => {
    setOverride({})
  }, [book.id, book.pagesRead])

  async function handleProgressChange(value: number, extras?: ProgressExtras) {
    setProgressError(null)
    try {
      if (extras) {
        const updated = await updateBook(book.id, {
          ...bookToFormData(book),
          state: BookState.COMPLETED,
          pagesRead: value,
          start: extras.start,
          comment: extras.comment,
        })
        setOverride({ state: updated.state, pagesRead: updated.pagesRead, start: updated.start, comment: updated.comment })
      } else {
        const updated = await updateReadingProgress(book.id, value)
        setOverride((o) => ({ ...o, pagesRead: updated.pagesRead ?? value }))
      }
    } catch {
      setProgressError('No se pudo actualizar el progreso.')
    }
  }

  async function handleStart(pagesRead: number, extras?: ProgressExtras) {
    setProgressError(null)
    const completed = book.pages !== undefined && book.pages > 0 && pagesRead >= book.pages
    try {
      const updated = await updateBook(book.id, {
        ...bookToFormData(book),
        state: completed ? BookState.COMPLETED : BookState.READING,
        pagesRead,
        ...(extras ? { start: extras.start, comment: extras.comment } : {}),
      })
      setStarting(false)
      setOverride((o) => ({
        ...o,
        state: updated.state,
        pagesRead: updated.pagesRead ?? pagesRead,
        ...(completed ? { start: updated.start, comment: updated.comment } : {}),
      }))
    } catch {
      setStarting(false)
      setProgressError('No se pudo actualizar el progreso.')
    }
  }

  async function handleMarkAsOwned(acquisitionDate: string | undefined, acquisitionPrice: number | undefined) {
    setProgressError(null)
    try {
      const updated = await updateBook(book.id, {
        ...bookToFormData(book),
        state: BookState.TO_READ,
        acquisitionDate,
        acquisitionPrice,
      })
      setMarkingOwned(false)
      setOverride((o) => ({
        ...o,
        state: updated.state,
        acquisitionDate: updated.acquisitionDate,
        acquisitionPrice: updated.acquisitionPrice,
      }))
    } catch {
      setMarkingOwned(false)
      setProgressError('No se pudo actualizar el libro.')
    }
  }
  return (
    <article
      className="card card-hover animate-fade-up relative flex flex-col gap-5 group"
      style={{ animationDelay: `${Math.min(index, 12) * 40}ms` }}
    >
      {!readOnly && (
        <div className="absolute top-3 right-3">
          <CardMenu detailTo={`/coleccion/${book.id}`} editTo={`/editar/${book.id}`} itemName={book.title} onDelete={onDelete} />
        </div>
      )}
      <div className="flex gap-5">
        {book.frontpage ? (
          <Link to={`/coleccion/${book.id}`} className="shrink-0 w-28 overflow-hidden rounded-xl shadow-sm bg-paper block">
            <img
              src={book.frontpage}
              alt={book.title}
              loading="lazy"
              className="w-28 h-36 object-cover transition-transform duration-300 group-hover:scale-[1.05]"
            />
          </Link>
        ) : (
          <Link to={`/coleccion/${book.id}`} className="w-28 h-36 rounded-xl shrink-0 bg-gradient-to-br from-brand-soft to-accent-soft border border-silver/60 flex flex-col items-center justify-center gap-1.5 text-caption text-graphite">
            <svg
              aria-hidden="true"
              className="w-8 h-8 text-brand"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={1.5}
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253"
              />
            </svg>
            <span>Sin portada</span>
          </Link>
        )}
        <div className="min-w-0 flex-1 flex flex-col">
          <Link to={`/coleccion/${book.id}`} className="font-display text-heading-sm leading-snug line-clamp-2 text-ink hover:text-brand transition-colors">
            {book.title}
          </Link>
            {readOnly && <OwnerLine owner={book.userOwned} />}
          <p className="text-body-sm text-graphite mt-1 line-clamp-1">{book.author}</p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <StatusBadge state={shown.state} />
            <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-caption font-medium ${typeColor}`}>
              {TYPE_LABELS[book.type] || book.type}
            </span>
          </div>
          <ReadingProgressBar
            pages={book.pages}
            pagesRead={shown.pagesRead}
            state={shown.state}
            compact
            showInput={!readOnly}
            onChange={!readOnly ? handleProgressChange : undefined}
            className="mt-2"
          />
          <GenreBadges genres={book.genres} max={1} className="mt-2" />
          {progressError && <p className="text-caption text-red-600" role="alert">{progressError}</p>}
        </div>
      </div>

      {shown.comment && (
        <p className="text-body text-slate line-clamp-2">{shown.comment}</p>
      )}

      {shown.acquisitionDate && (
        <p className="text-caption text-stone -mt-2">Obtenido el {shown.acquisitionDate}</p>
      )}

      <div className="mt-auto flex items-center justify-between pt-4 border-t border-silver/60">
        <StarRating value={shown.start} readOnly />
{!readOnly && (
        <div className="flex items-center gap-2">
          {shown.state === BookState.WISHLIST && (
            <button
              type="button"
              className="btn-ghost !px-3 !py-1.5"
              aria-label={`Marcar ${book.title} como en posesión`}
              onClick={() => setMarkingOwned(true)}
            >
              En posesión
            </button>
          )}
          {shown.state === BookState.TO_READ && (
            <button
              type="button"
              className="btn-ghost !px-3 !py-1.5"
              aria-label={`Empezar ${book.title}`}
              onClick={() => setStarting(true)}
            >
              Empezar
            </button>
          )}
          <ActionLink className="btn-ghost !px-3 !py-1.5" to={`/editar/${book.id}`} label={`Editar ${book.title}`}>
            Editar
          </ActionLink>
        </div>
        )}
      </div>

      {starting && (
        <StartReadingDialog
          pages={book.pages}
          onSave={handleStart}
          onClose={() => setStarting(false)}
        />
      )}

      {markingOwned && (
        <MarkAsOwnedDialog
          acquisitionDate={book.acquisitionDate}
          acquisitionPrice={book.acquisitionPrice}
          onSave={handleMarkAsOwned}
          onClose={() => setMarkingOwned(false)}
        />
      )}
    </article>
  )
}
