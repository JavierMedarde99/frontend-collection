import { useCallback, useEffect, useState, type CSSProperties } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useBackFallback } from '../hooks/useBackFallback'
import { getBook, deleteBook, updateBook, updateReadingProgress, bookToFormData } from '../api/booksApi'
import type { Book } from '../types'
import { BookState } from '../types'
import { TYPE_LABELS, TYPE_BADGE_COLORS } from '../constants/books'
import StatusBadge from '../components/StatusBadge'
import StarRating from '../components/StarRating'
import Spinner from '../components/Spinner'
import EmptyState from '../components/EmptyState'
import ConfirmDialog from '../components/ConfirmDialog'
import ErrorBanner from '../components/ErrorBanner'
import Breadcrumbs from '../components/Breadcrumbs'
import OwnerLine from '../components/OwnerLine'
import GenreBadges from '../components/GenreBadges'
import ReadingProgressBar, { type ProgressExtras } from '../components/ReadingProgressBar'
import StartReadingDialog from '../components/StartReadingDialog'
import MarkAsOwnedDialog from '../components/MarkAsOwnedDialog'
import { useToast } from '../components/Toast'
import { usePageTitle } from '../hooks/usePageTitle'
import { useAuth } from '../context/AuthContext'
import PageHeader from '../components/PageHeader'
import MetaList from '../components/MetaList'
import { COLLECTIONS_BY_KEY } from '../constants/collections'

export default function BookDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const goBack = useBackFallback('/coleccion')

  const [book, setBook] = useState<Book | null>(null)
  usePageTitle(book?.title || 'Libros')
  const { isAuthenticated, user } = useAuth()
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [deleting, setDeleting] = useState(false)
  const [deleteBusy, setDeleteBusy] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)

  const notify = useToast()
  const [savingProgress, setSavingProgress] = useState(false)
  const [progressError, setProgressError] = useState<string | null>(null)
  const [starting, setStarting] = useState(false)
  const [markingOwned, setMarkingOwned] = useState(false)

  const load = useCallback(async () => {
    if (!id) return
    setLoading(true)
    setError(null)
    try {
      const data = await getBook(id)
      setBook(data)
    } catch (err) {
      const message = err instanceof Error ? err.message : 'No se pudo cargar el libro.'
      setError(message)
    } finally {
      setLoading(false)
    }
  }, [id])

  useEffect(() => {
    load()
  }, [load])

  async function confirmDelete() {
    if (!id) return
    setDeleteError(null)
    setDeleteBusy(true)
    try {
      await deleteBook(id)
      navigate('/coleccion', { replace: true })
    } catch (err) {
      const message = err instanceof Error ? err.message : 'No se pudo eliminar el libro.'
      setDeleteError(message)
    } finally {
      setDeleteBusy(false)
    }
  }

  async function handleProgressChange(pagesRead: number, extras?: ProgressExtras) {
    if (!book || !id) return
    setProgressError(null)
    setSavingProgress(true)
    try {
      if (extras) {
        const updated = await updateBook(id, {
          ...bookToFormData(book),
          state: BookState.COMPLETED,
          pagesRead,
          start: extras.start,
          comment: extras.comment,
        })
        setBook(updated)
        notify('¡Libro completado!')
      } else {
        const updated = await updateReadingProgress(id, pagesRead)
        setBook(updated)
        notify('Progreso actualizado.')
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'No se pudo actualizar el progreso.'
      setProgressError(message)
    } finally {
      setSavingProgress(false)
    }
  }

  async function handleStart(pagesRead: number, extras?: ProgressExtras) {
    if (!book || !id) return
    setProgressError(null)
    setSavingProgress(true)
    const completed = book.pages !== undefined && book.pages > 0 && pagesRead >= book.pages
    try {
      const updated = await updateBook(id, {
        ...bookToFormData(book),
        state: completed ? BookState.COMPLETED : BookState.READING,
        pagesRead,
        ...(extras ? { start: extras.start, comment: extras.comment } : {}),
      })
      setStarting(false)
      setBook(updated)
      notify(completed ? '¡Libro completado!' : '¡Empezando a leer!')
    } catch (err) {
      const message = err instanceof Error ? err.message : 'No se pudo actualizar el progreso.'
      setStarting(false)
      setProgressError(message)
    } finally {
      setSavingProgress(false)
    }
  }

  async function handleMarkAsOwned(acquisitionDate: string | undefined, acquisitionPrice: number | undefined) {
    if (!book || !id) return
    setProgressError(null)
    setSavingProgress(true)
    try {
      const updated = await updateBook(id, {
        ...bookToFormData(book),
        state: BookState.TO_READ,
        acquisitionDate,
        acquisitionPrice,
      })
      setMarkingOwned(false)
      setBook(updated)
      notify('¡Añadido a tu colección!')
    } catch (err) {
      const message = err instanceof Error ? err.message : 'No se pudo actualizar el libro.'
      setMarkingOwned(false)
      setProgressError(message)
    } finally {
      setSavingProgress(false)
    }
  }

  if (loading) {
    return (
      <section className="max-w-3xl flex flex-col gap-24">
        <Spinner label="Cargando libro…" />
      </section>
    )
  }

  if (error || !book) {
    return (
      <section className="max-w-3xl flex flex-col gap-24">
        <EmptyState
          title="No se pudo cargar el libro"
          message={error || 'El libro no existe.'}
          action={
            <button className="btn-primary mt-2" onClick={goBack}>
              Volver a la colección
            </button>
          }
        />
      </section>
    )
  }

  const typeColor = TYPE_BADGE_COLORS[book.type] || TYPE_BADGE_COLORS.NOVEL

  const details: { label: string; value: string }[] = [
    ...(book.pages !== undefined ? [{ label: 'Páginas', value: `${book.pages}` }] : []),
    ...(book.publisher ? [{ label: 'Editorial', value: book.publisher }] : []),
    ...(book.publicationYear !== undefined ? [{ label: 'Año', value: `${book.publicationYear}` }] : []),
    ...(book.isbn ? [{ label: 'ISBN', value: book.isbn }] : []),
    ...(book.acquisitionDate ? [{ label: 'Fecha de obtención', value: book.acquisitionDate }] : []),
    ...(book.acquisitionPrice !== undefined && book.state !== BookState.WISHLIST
      ? [{ label: 'Precio de adquisición', value: `${book.acquisitionPrice} €` }]
      : []),
    ...(book.startDate ? [{ label: 'Fecha de inicio', value: book.startDate }] : []),
    ...(book.endDate ? [{ label: 'Fecha de fin', value: book.endDate }] : []),
  ]

  return (
    <section
      className="max-w-3xl flex flex-col gap-12"
      style={{ '--sc': COLLECTIONS_BY_KEY.books.accent.spine, '--c': COLLECTIONS_BY_KEY.books.accent.niche } as CSSProperties}
    >
      <Breadcrumbs items={[{ label: "Inicio", to: "/" }, { label: "Libros", to: "/coleccion" }, { label: book?.title || 'Detalle' }]} />
      <div className="flex items-center justify-between gap-4">
        <button className="btn-ghost !px-4 !py-2" onClick={goBack}>
          ← Volver
        </button>
        {isAuthenticated && (!book.userOwned?.username || book.userOwned.username === user?.username) && (
        <div className="flex items-center gap-2">
          <Link className="btn-ghost !px-4 !py-2" to={`/editar/${book.id}`}>
            Editar
          </Link>
          <button
            className="btn-ghost !px-4 !py-2 !text-red-600 hover:!bg-red-50 hover:!border-red-200"
            onClick={() => setDeleting(true)}
          >
            Eliminar
          </button>
        </div>
        )}
      </div>

      {deleteError && <ErrorBanner message={deleteError} />}

      <article className="card flex flex-col gap-6">
        <div className="flex flex-col sm:flex-row gap-6">
          <div className="cover-frame shrink-0">
            {book.frontpage ? (
              <img
                src={book.frontpage}
                alt={book.title}
                className="w-full sm:w-48 h-72 object-cover"
              />
            ) : (
              <div className="w-full sm:w-48 h-72 rounded-[4px_10px_10px_4px] shrink-0 bg-gradient-to-br from-brand-soft to-accent-soft border border-silver/60 flex items-center justify-center text-caption text-graphite">
                <span>Sin portada</span>
              </div>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <PageHeader eyebrow="Libros" title={book.title} subtitle={book.author} />
            <OwnerLine owner={book.userOwned} />
            <div className="flex flex-wrap items-center gap-2 mb-4">
              <StatusBadge state={book.state} />
              <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-caption font-medium ${typeColor}`}>
                {TYPE_LABELS[book.type] || book.type}
              </span>
            </div>
            <GenreBadges genres={book.genres} className="mb-4" />
            <StarRating value={book.start} readOnly />
            {book.descripcion && (
              <p className="text-body text-slate whitespace-pre-line mt-4">{book.descripcion}</p>
            )}
          </div>
        </div>

        {details.length > 0 && (
          <div className="border-t border-silver/60 pt-5">
            <MetaList columns={3} items={details} />
          </div>
        )}

        {book.comment && (
          <div className="border-t border-silver/60 pt-6">
            <h2 className="text-caption text-stone uppercase tracking-wide mb-1.5">Comentario</h2>
            <p className="text-body text-slate whitespace-pre-line">{book.comment}</p>
          </div>
        )}

        {(book.state === BookState.READING || book.state === BookState.COMPLETED) && (
          <div className="border-t border-silver/60 pt-6">
            <ReadingProgressBar
              pages={book.pages}
              pagesRead={book.pagesRead}
              state={book.state}
              showInput={book.state === BookState.READING && !savingProgress}
              onChange={handleProgressChange}
            />
            {progressError && <ErrorBanner message={progressError} />}
          </div>
        )}

        {book.state === BookState.TO_READ && (
          <div className="border-t border-silver/60 pt-6 flex flex-wrap items-center gap-3">
            <button type="button" className="btn-primary" onClick={() => setStarting(true)}>
              Empezar a leer
            </button>
            {progressError && <ErrorBanner message={progressError} />}
          </div>
        )}

        {book.state === BookState.WISHLIST && (
          <div className="border-t border-silver/60 pt-6 flex flex-wrap items-center gap-3">
            <button type="button" className="btn-primary" onClick={() => setMarkingOwned(true)}>
              Ya está en mi posesión
            </button>
            {progressError && <ErrorBanner message={progressError} />}
          </div>
        )}
      </article>

      {starting && (
        <StartReadingDialog
          pages={book.pages}
          busy={savingProgress}
          onSave={handleStart}
          onClose={() => setStarting(false)}
        />
      )}

      {markingOwned && (
        <MarkAsOwnedDialog
          acquisitionDate={book.acquisitionDate}
          acquisitionPrice={book.acquisitionPrice}
          busy={savingProgress}
          onSave={handleMarkAsOwned}
          onClose={() => setMarkingOwned(false)}
        />
      )}

      <ConfirmDialog
        open={deleting}
        title="Eliminar libro"
        message={`¿Seguro que quieres eliminar "${book.title}"? Esta acción no se puede deshacer.`}
        onConfirm={confirmDelete}
        onCancel={() => setDeleting(false)}
        busy={deleteBusy}
      />
    </section>
  )
}
