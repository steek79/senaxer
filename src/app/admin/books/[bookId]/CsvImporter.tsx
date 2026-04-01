'use client'

import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'

type ParsedRow = { question: string; answer: string; hint: string; term: string }

function parseCsv(text: string): ParsedRow[] {
  const lines = text.trim().split('\n')
  const rows: ParsedRow[] = []

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim()
    if (!line) continue

    // ヘッダー行をスキップ
    if (i === 0 && line.toLowerCase().startsWith('question')) continue

    // シンプルな CSV パース（カンマ区切り、ダブルクォート対応）
    const cols = parseCsvLine(line)
    if (cols.length < 2) continue

    rows.push({
      question: cols[0]?.trim() ?? '',
      answer: cols[1]?.trim() ?? '',
      hint: cols[2]?.trim() ?? '',
      term: cols[3]?.trim() ?? '',
    })
  }
  return rows
}

function parseCsvLine(line: string): string[] {
  const result: string[] = []
  let current = ''
  let inQuotes = false

  for (let i = 0; i < line.length; i++) {
    const ch = line[i]
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"'
        i++
      } else {
        inQuotes = !inQuotes
      }
    } else if (ch === ',' && !inQuotes) {
      result.push(current)
      current = ''
    } else {
      current += ch
    }
  }
  result.push(current)
  return result
}

export default function CsvImporter({ bookId }: { bookId: string }) {
  const supabase = createClient()
  const router = useRouter()
  const [preview, setPreview] = useState<ParsedRow[]>([])
  const [fileName, setFileName] = useState('')
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState('')

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setFileName(file.name)
    const text = await file.text()
    const rows = parseCsv(text)
    setPreview(rows)
    setMessage('')
  }

  const handleImport = async () => {
    if (preview.length === 0) return
    setLoading(true)

    // 既存カードの最大 position を取得
    const { data: existing } = await supabase
      .from('cards')
      .select('position')
      .eq('book_id', bookId)
      .order('position', { ascending: false })
      .limit(1)

    const startPos = (existing?.[0]?.position ?? -1) + 1

    const rows = preview.map((row, i) => ({
      book_id: bookId,
      question: row.question,
      answer: row.answer,
      hint: row.hint || null,
      term: row.term || null,
      direction: row.term ? 'two_way' : 'one_way',
      position: startPos + i,
    }))

    const { error } = await supabase.from('cards').insert(rows)
    setLoading(false)

    if (error) {
      setMessage(`エラー: ${error.message}`)
    } else {
      setMessage(`${rows.length}件のカードをインポートしました`)
      setPreview([])
      setFileName('')
      router.refresh()
    }
  }

  return (
    <section>
      <h2 className="text-lg font-semibold text-gray-700 mb-3">CSVインポート</h2>
      <div className="bg-white rounded-xl border border-gray-100 p-5 space-y-4">
        <p className="text-xs text-gray-500">
          CSV形式: <code className="bg-gray-100 px-1 rounded">question,answer,hint,term</code>（termは双方向問題の逆方向正解。例: "appleの意味は？,りんご,,apple"）
        </p>

        <label className="inline-flex items-center gap-2 cursor-pointer bg-white border border-gray-300 rounded-lg px-4 py-2 text-sm text-gray-700 font-medium hover:bg-gray-50 transition">
          <svg className="w-4 h-4 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
          </svg>
          {fileName ? fileName : 'CSVファイルを選択'}
          <input type="file" accept=".csv" onChange={handleFile} className="hidden" />
        </label>

        {preview.length > 0 && (
          <>
            <div className="border rounded-lg overflow-auto max-h-48">
              <table className="w-full text-xs">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-3 py-2 text-left text-gray-600">問題</th>
                    <th className="px-3 py-2 text-left text-gray-600">答え</th>
                    <th className="px-3 py-2 text-left text-gray-600">ヒント</th>
                    <th className="px-3 py-2 text-left text-gray-600">term</th>
                  </tr>
                </thead>
                <tbody>
                  {preview.map((row, i) => (
                    <tr key={i} className="border-t">
                      <td className="px-3 py-2 text-gray-700">{row.question}</td>
                      <td className="px-3 py-2 text-indigo-600">{row.answer}</td>
                      <td className="px-3 py-2 text-yellow-600">{row.hint}</td>
                      <td className="px-3 py-2 text-gray-500">{row.term}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="text-xs text-gray-400">{preview.length}行を読み込みました</p>
            <button
              onClick={handleImport}
              disabled={loading}
              className="bg-indigo-600 text-white rounded-lg px-5 py-2 text-sm font-medium hover:bg-indigo-700 transition disabled:opacity-50"
            >
              {loading ? 'インポート中...' : 'インポートする'}
            </button>
          </>
        )}

        {message && (
          <p className={`text-sm ${message.startsWith('エラー') ? 'text-red-500' : 'text-green-600'}`}>
            {message}
          </p>
        )}
      </div>
    </section>
  )
}
