import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import Link from 'next/link'

type StudentRow = {
  id: string
  display_name: string
  email: string
  grade: string | null
}

type ProgressRow = {
  student_id: string
  correct_count: number
  wrong_count: number
  interval_days: number
  next_review_at: string
}

type StudentStats = {
  id: string
  display_name: string
  email: string
  grade: string | null
  totalStudied: number
  correctRate: number | null
  dueToday: number
  mastery: number | null
}

export default async function AdminStatsPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: currentStudent } = await supabase
    .from('students')
    .select('role')
    .eq('id', user.id)
    .single()

  if (!currentStudent || currentStudent.role === 'student') redirect('/dashboard')

  // 全生徒を取得
  const { data: students } = await supabase
    .from('students')
    .select('id, display_name, email, grade')
    .order('grade', { ascending: true })

  // 全 card_progress を取得
  const { data: allProgress } = await supabase
    .from('card_progress')
    .select('student_id, correct_count, wrong_count, interval_days, next_review_at')

  const today = new Date().toISOString().split('T')[0]

  // student_id => ProgressRow[] のマップ
  const progressMap: Record<string, ProgressRow[]> = {}
  for (const p of (allProgress ?? []) as ProgressRow[]) {
    if (!progressMap[p.student_id]) progressMap[p.student_id] = []
    progressMap[p.student_id].push(p)
  }

  // 各生徒の統計を計算
  const statsRows: StudentStats[] = (students as StudentRow[] ?? []).map((s) => {
    const rows = progressMap[s.id] ?? []
    const totalStudied = rows.length
    const totalCorrect = rows.reduce((sum, r) => sum + r.correct_count, 0)
    const totalWrong = rows.reduce((sum, r) => sum + r.wrong_count, 0)
    const totalAnswers = totalCorrect + totalWrong
    const correctRate = totalAnswers > 0 ? (totalCorrect / totalAnswers) * 100 : null
    const dueToday = rows.filter((r) => r.next_review_at <= today).length
    const masteredCount = rows.filter((r) => r.interval_days >= 14).length
    const mastery = totalStudied > 0 ? (masteredCount / totalStudied) * 100 : null

    return {
      id: s.id,
      display_name: s.display_name,
      email: s.email,
      grade: s.grade,
      totalStudied,
      correctRate,
      dueToday,
      mastery,
    }
  })

  // 学年でグループ化
  const gradeOrder = ['中1', '中2', '中3', '高1', '高2', '高3', null]
  const grouped: Record<string, StudentStats[]> = {}
  for (const s of statsRows) {
    const key = s.grade ?? '学年未設定'
    if (!grouped[key]) grouped[key] = []
    grouped[key].push(s)
  }

  const sortedGrades = [
    ...gradeOrder
      .filter((g) => g !== null && grouped[g as string])
      .map((g) => g as string),
    ...(grouped['学年未設定'] ? ['学年未設定'] : []),
  ]

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white shadow-sm">
        <div className="max-w-5xl mx-auto px-4 py-4 flex items-center justify-between">
          <h1 className="text-xl font-bold text-gray-800">生徒統計</h1>
          <Link href="/admin/books" className="text-sm text-gray-500 hover:text-gray-700">
            ← 管理に戻る
          </Link>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 py-8 space-y-8">
        {sortedGrades.map((grade) => (
          <section key={grade}>
            <h2 className="text-base font-semibold text-gray-700 mb-3">{grade}</h2>
            <div className="bg-white rounded-xl border border-gray-100 overflow-hidden">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 text-gray-500 text-xs uppercase tracking-wide">
                  <tr>
                    <th className="px-4 py-3 text-left">名前</th>
                    <th className="px-4 py-3 text-left">メール</th>
                    <th className="px-4 py-3 text-right">学習済み</th>
                    <th className="px-4 py-3 text-right">正解率</th>
                    <th className="px-4 py-3 text-right">今日の復習</th>
                    <th className="px-4 py-3 text-right">定着度</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {grouped[grade].map((s) => (
                    <tr key={s.id} className="hover:bg-gray-50 transition">
                      <td className="px-4 py-3 font-medium text-gray-800">{s.display_name}</td>
                      <td className="px-4 py-3 text-gray-500">{s.email}</td>
                      <td className="px-4 py-3 text-right text-gray-700">{s.totalStudied}</td>
                      <td className="px-4 py-3 text-right">
                        {s.correctRate !== null ? (
                          <span
                            className={`font-medium ${
                              s.correctRate >= 80
                                ? 'text-green-600'
                                : s.correctRate >= 60
                                ? 'text-yellow-600'
                                : 'text-red-500'
                            }`}
                          >
                            {s.correctRate.toFixed(1)}%
                          </span>
                        ) : (
                          <span className="text-gray-300">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {s.dueToday > 0 ? (
                          <span className="text-indigo-600 font-medium">{s.dueToday}</span>
                        ) : (
                          <span className="text-gray-400">0</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {s.mastery !== null ? (
                          <span
                            className={`font-medium ${
                              s.mastery >= 80
                                ? 'text-green-600'
                                : s.mastery >= 50
                                ? 'text-yellow-600'
                                : 'text-red-500'
                            }`}
                          >
                            {s.mastery.toFixed(1)}%
                          </span>
                        ) : (
                          <span className="text-gray-300">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        ))}
        {sortedGrades.length === 0 && (
          <p className="text-gray-400 text-sm">生徒データがありません。</p>
        )}
      </main>
    </div>
  )
}
