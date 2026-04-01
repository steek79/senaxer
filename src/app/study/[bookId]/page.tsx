import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import StudyClient from './StudyClient'

export default async function StudyPage({
  params,
  searchParams,
}: {
  params: Promise<{ bookId: string }>
  searchParams: Promise<{ mode?: string }>
}) {
  const { bookId } = await params
  const { mode } = await searchParams
  const studyMode = mode === 'test' ? 'test' : mode === 'review' ? 'review' : 'study'

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: allCards } = await supabase
    .from('cards')
    .select(`
      id, question, answer, hint, term, direction,
      card_progress!left (
        correct_count, wrong_count, interval_days, next_review_at
      )
    `)
    .eq('book_id', bookId)
    .order('position')

  const { data: book } = await supabase
    .from('books')
    .select('title')
    .eq('id', bookId)
    .single()

  const today = new Date().toISOString().split('T')[0]

  const TEST_COUNT = 10

  function shuffleArray<T>(arr: T[]): T[] {
    const a = [...arr]
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[a[i], a[j]] = [a[j], a[i]]
    }
    return a
  }

  const displayCards = studyMode === 'review'
    ? (allCards ?? []).filter((card) => {
        const progress = Array.isArray(card.card_progress) ? card.card_progress[0] : null
        if (!progress) return true
        return progress.next_review_at <= today
      })
    : studyMode === 'test'
    ? shuffleArray(allCards ?? []).slice(0, TEST_COUNT)
    : (allCards ?? [])

  return (
    <StudyClient
      bookId={bookId}
      bookTitle={book?.title ?? ''}
      cards={displayCards as never}
      allCards={allCards as never ?? []}
      userId={user.id}
      mode={studyMode}
    />
  )
}
