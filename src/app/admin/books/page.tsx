import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import NewBookForm from './NewBookForm'
import GradeAssignment from './GradeAssignment'
import DeleteBookButton from './DeleteBookButton'

const ALL_GRADES = ['中1', '中2', '中3', '高1', '高2', '高3']

export default async function AdminBooksPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: student, error: studentError } = await supabase
    .from('students')
    .select('role')
    .eq('id', user.id)
    .single()

  // デバッグ用
  console.log('user.id:', user.id)
  console.log('student:', student)
  console.log('studentError:', studentError)

  if (!student || student.role === 'student') redirect('/dashboard')

  const { data: subjects } = await supabase.from('subjects').select('id, name').order('name')
  const { data: books } = await supabase
    .from('books')
    .select('id, title, description, subjects(name)')
    .order('created_at', { ascending: false })

  // 全 book_grades を取得
  const { data: bookGrades } = await supabase
    .from('book_grades')
    .select('book_id, grade')

  // book_id => grade[] のマップを作成
  const gradeMap: Record<string, string[]> = {}
  for (const bg of bookGrades ?? []) {
    if (!gradeMap[bg.book_id]) gradeMap[bg.book_id] = []
    gradeMap[bg.book_id].push(bg.grade)
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white shadow-sm">
        <div className="max-w-3xl mx-auto px-4 py-4 flex items-center justify-between">
          <h1 className="text-xl font-bold text-gray-800">管理 — 問題セット</h1>
          <div className="flex items-center gap-4">
            <Link
              href="/admin/stats"
              className="text-sm bg-gray-100 text-gray-700 px-3 py-1 rounded-md hover:bg-gray-200 transition"
            >
              生徒統計
            </Link>
            <Link href="/dashboard" className="text-sm text-gray-500 hover:text-gray-700">
              ← 戻る
            </Link>
          </div>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 py-8 space-y-8">
        <NewBookForm subjects={subjects ?? []} />

        <section>
          <h2 className="text-lg font-semibold text-gray-700 mb-3">既存の問題セット</h2>
          <div className="space-y-3">
            {books?.map((book) => (
              <div
                key={book.id}
                className="bg-white rounded-xl border border-gray-100 px-5 py-4"
              >
                <div className="flex items-center justify-between mb-3">
                  <div>
                    <p className="font-medium text-gray-800">{book.title}</p>
                    <p className="text-xs text-gray-400">
                      {(Array.isArray(book.subjects) ? book.subjects[0] : book.subjects as { name: string } | null)?.name ?? '科目なし'}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <Link
                      href={`/admin/books/${book.id}`}
                      className="text-sm text-indigo-600 hover:underline"
                    >
                      CSVインポート
                    </Link>
                    <DeleteBookButton bookId={book.id} title={book.title} />
                  </div>
                </div>
                <GradeAssignment
                  bookId={book.id}
                  allGrades={ALL_GRADES}
                  assignedGrades={gradeMap[book.id] ?? []}
                />
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  )
}
