import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import CsvImporter from './CsvImporter'
import DirectionToggle from './DirectionToggle'

export default async function BookDetailPage({ params }: { params: Promise<{ bookId: string }> }) {
  const { bookId } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: student } = await supabase
    .from('students').select('role').eq('id', user.id).single()
  if (!student || student.role === 'student') redirect('/dashboard')

  const { data: book } = await supabase
    .from('books').select('id, title').eq('id', bookId).single()
  if (!book) redirect('/admin/books')

  const { data: cards } = await supabase
    .from('cards')
    .select('id, question, answer, hint, position, direction')
    .eq('book_id', bookId)
    .order('position')

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white shadow-sm">
        <div className="max-w-3xl mx-auto px-4 py-4 flex items-center justify-between">
          <h1 className="text-xl font-bold text-gray-800">{book.title}</h1>
          <Link href="/admin/books" className="text-sm text-gray-500 hover:text-gray-700">
            ← 一覧へ
          </Link>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 py-8 space-y-8">
        <CsvImporter bookId={bookId} />

        <section>
          <h2 className="text-lg font-semibold text-gray-700 mb-3">
            登録済みカード ({cards?.length ?? 0}件)
          </h2>
          <div className="space-y-2">
            {cards?.map((card, i) => (
              <div key={card.id} className="bg-white rounded-lg border border-gray-100 px-4 py-3">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1 min-w-0">
                    <p className="text-xs text-gray-400 mb-1">#{i + 1}</p>
                    <p className="font-medium text-gray-800 text-sm">{card.question}</p>
                    <p className="text-indigo-600 text-sm mt-1">{card.answer}</p>
                    {card.hint && <p className="text-yellow-600 text-xs mt-1">💡 {card.hint}</p>}
                  </div>
                  <DirectionToggle
                    cardId={card.id}
                    direction={card.direction as 'one_way' | 'two_way'}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  )
}
