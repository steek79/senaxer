import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import LogoutButton from '@/components/LogoutButton'

export default async function DashboardPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) redirect('/login')

  const { data: student } = await supabase
    .from('students')
    .select('display_name, role, grade')
    .eq('id', user.id)
    .single()

  // grade がある場合は book_grades で絞り込み、ない場合は全件表示
  let booksQuery = supabase
    .from('books')
    .select('id, title, description, subjects(name)')
    .order('created_at', { ascending: false })

  if (student?.grade) {
    // grade に対応する book_ids を取得してフィルタ
    const { data: bookGrades } = await supabase
      .from('book_grades')
      .select('book_id')
      .eq('grade', student.grade)

    const bookIds = (bookGrades ?? []).map((bg) => bg.book_id)
    if (bookIds.length > 0) {
      booksQuery = booksQuery.in('id', bookIds)
    } else {
      // 対象学年のブックが存在しない場合は空配列を返す
      return (
        <div className="min-h-screen bg-gray-50">
          <header className="bg-white shadow-sm">
            <div className="max-w-4xl mx-auto px-4 py-4 flex items-center justify-between">
              <h1 className="text-xl font-bold text-gray-800">セナミ学院 暗記アプリ</h1>
              <div className="flex items-center gap-4">
                <span className="text-sm text-gray-600">{student?.display_name}</span>
                {student?.role !== 'student' && (
                  <Link
                    href="/admin/books"
                    className="text-sm bg-indigo-600 text-white px-3 py-1 rounded-md hover:bg-indigo-700 transition"
                  >
                    管理
                  </Link>
                )}
                <LogoutButton />
              </div>
            </div>
          </header>
          <main className="max-w-4xl mx-auto px-4 py-8">
            <h2 className="text-lg font-semibold text-gray-700 mb-4">問題セット一覧</h2>
            <p className="text-gray-400 text-sm">問題セットがまだありません。</p>
          </main>
        </div>
      )
    }
  }

  const { data: books } = await booksQuery

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white shadow-sm">
        <div className="max-w-4xl mx-auto px-4 py-4 flex items-center justify-between">
          <h1 className="text-xl font-bold text-gray-800">セナミ学院 暗記アプリ</h1>
          <div className="flex items-center gap-4">
            <span className="text-sm text-gray-600">{student?.display_name}</span>
            {student?.role !== 'student' && (
              <Link
                href="/admin/books"
                className="text-sm bg-indigo-600 text-white px-3 py-1 rounded-md hover:bg-indigo-700 transition"
              >
                管理
              </Link>
            )}
            <LogoutButton />
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 py-8">
        <h2 className="text-lg font-semibold text-gray-700 mb-4">問題セット一覧</h2>

        {books && books.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {books.map((book) => (
              <div
                key={book.id}
                className="bg-white rounded-xl shadow-sm p-5 border border-gray-100"
              >
                <div className="text-xs text-indigo-600 font-medium mb-1">
                  {(Array.isArray(book.subjects) ? book.subjects[0] : book.subjects as { name: string } | null)?.name ?? '科目なし'}
                </div>
                <h3 className="font-bold text-gray-800 text-base mb-3">{book.title}</h3>
                {book.description && (
                  <p className="text-gray-500 text-sm mb-3 line-clamp-2">{book.description}</p>
                )}
                <div className="flex gap-2 mt-auto flex-wrap">
                  <Link
                    href={`/study/${book.id}?mode=study`}
                    className="flex-1 text-center text-sm bg-indigo-600 text-white px-3 py-2 rounded-lg hover:bg-indigo-700 transition font-medium"
                  >
                    勉強
                  </Link>
                  <Link
                    href={`/study/${book.id}?mode=test`}
                    className="flex-1 text-center text-sm bg-white border border-indigo-600 text-indigo-600 px-3 py-2 rounded-lg hover:bg-indigo-50 transition font-medium"
                  >
                    テスト
                  </Link>
                  <Link
                    href={`/study/${book.id}?mode=review`}
                    className="flex-1 text-center text-sm bg-amber-500 text-white px-3 py-2 rounded-lg hover:bg-amber-600 transition font-medium"
                  >
                    復習
                  </Link>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-gray-400 text-sm">問題セットがまだありません。</p>
        )}
      </main>
    </div>
  )
}
