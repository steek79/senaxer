'use client'

import { useState, useMemo } from 'react'
import { createClient } from '@/lib/supabase/client'
import Link from 'next/link'

const NEXT_INTERVAL: Record<number, number> = {
  0: 3,
  3: 7,
  7: 14,
  14: 14,
}

function addDays(days: number): string {
  const d = new Date()
  d.setDate(d.getDate() + days)
  return d.toISOString().split('T')[0]
}

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

type Card = {
  id: string
  question: string
  answer: string
  hint: string | null
  term: string | null
  direction: 'one_way' | 'two_way'
  card_progress: Array<{
    correct_count: number
    wrong_count: number
    interval_days: number
    next_review_at: string
  }> | null
}

// テストモード用の出題単位（1カードが最大2問になる）
type DisplayCard = {
  sourceCard: Card
  prompt: string       // 表示する問題文
  correctAnswer: string // 正解
  questionType: 'choice' | 'input' // 4択 or テキスト入力
}

type Props = {
  bookId: string
  bookTitle: string
  cards: Card[]
  allCards: Card[]   // 4択の不正解肢生成用（全カード）
  userId: string
  mode: 'study' | 'test' | 'review'
}

export default function StudyClient({ bookId, bookTitle, cards, allCards, userId, mode }: Props) {
  const supabase = createClient()

  // テストモードは DisplayCard に展開、それ以外は Card そのまま
  const displayCards: DisplayCard[] = useMemo(() => {
    if (mode !== 'test') return []
    const result: DisplayCard[] = []
    for (const card of cards) {
      // 順方向：問題 → 答え（4択）
      result.push({ sourceCard: card, prompt: card.question, correctAnswer: card.answer, questionType: 'choice' })
      // 双方向なら逆方向も：答え → term（または問題文）を入力
      if (card.direction === 'two_way') {
        result.push({ sourceCard: card, prompt: card.answer, correctAnswer: card.term ?? card.question, questionType: 'input' })
      }
    }
    return shuffle(result)
  }, [cards, mode])

  const [index, setIndex] = useState(0)
  const [showAnswer, setShowAnswer] = useState(false)
  const [showHint, setShowHint] = useState(false)
  const [done, setDone] = useState(false)
  const [results, setResults] = useState<{ correct: number; wrong: number }>({ correct: 0, wrong: 0 })

  // 4択用
  const [selectedChoice, setSelectedChoice] = useState<string | null>(null)
  // 入力用
  const [inputValue, setInputValue] = useState('')
  const [inputFeedback, setInputFeedback] = useState<'correct' | 'wrong' | null>(null)

  const totalCount = mode === 'test' ? displayCards.length : cards.length
  const currentCard = mode !== 'test' ? cards[index] : null
  const currentDisplay = mode === 'test' ? displayCards[index] : null

  // 4択の選択肢（表示カードが変わるたびに再生成）
  const choices = useMemo(() => {
    if (!currentDisplay || currentDisplay.questionType !== 'choice') return []
    const wrongPool = allCards
      .filter((c) => c.answer !== currentDisplay.correctAnswer)
      .map((c) => c.answer)
    const picked = shuffle(wrongPool).slice(0, 3)
    return shuffle([currentDisplay.correctAnswer, ...picked])
  }, [index, mode]) // eslint-disable-line react-hooks/exhaustive-deps

  const advanceOrFinish = () => {
    const next = index + 1
    if (next >= totalCount) {
      setDone(true)
    } else {
      setIndex(next)
      setShowAnswer(false)
      setShowHint(false)
      setSelectedChoice(null)
      setInputValue('')
      setInputFeedback(null)
    }
  }

  const recordProgress = async (card: Card, correct: boolean) => {
    const progress = Array.isArray(card.card_progress) ? card.card_progress[0] : null
    const currentInterval = progress?.interval_days ?? 0
    const newInterval = correct ? (NEXT_INTERVAL[currentInterval] ?? 14) : 0
    await supabase.from('card_progress').upsert(
      {
        student_id: userId,
        card_id: card.id,
        correct_count: (progress?.correct_count ?? 0) + (correct ? 1 : 0),
        wrong_count: (progress?.wrong_count ?? 0) + (correct ? 0 : 1),
        interval_days: newInterval,
        next_review_at: addDays(correct ? newInterval : 1),
        last_reviewed_at: new Date().toISOString(),
      },
      { onConflict: 'student_id,card_id' }
    )
    setResults((r) => ({ correct: r.correct + (correct ? 1 : 0), wrong: r.wrong + (correct ? 0 : 1) }))
  }

  // 勉強・復習モードの正誤判定
  const handleStudyAnswer = async (correct: boolean) => {
    if (!currentCard) return
    await recordProgress(currentCard, correct)
    advanceOrFinish()
  }

  // 4択選択
  const handleChoiceSelect = async (choice: string) => {
    if (!currentDisplay || selectedChoice !== null) return
    setSelectedChoice(choice)
    const correct = choice === currentDisplay.correctAnswer
    await recordProgress(currentDisplay.sourceCard, correct)
    setResults((r) => ({ correct: r.correct + (correct ? 1 : 0), wrong: r.wrong + (correct ? 0 : 1) }))
    if (correct) {
      setTimeout(() => advanceOrFinish(), 600)
    }
    // 不正解の場合はユーザーが「次へ」を押すまで待つ
  }

  // テキスト入力の回答
  const handleInputSubmit = async () => {
    if (!currentDisplay || !inputValue.trim()) return
    const correct = inputValue.trim().toLowerCase() === currentDisplay.correctAnswer.trim().toLowerCase()
    setInputFeedback(correct ? 'correct' : 'wrong')
    await recordProgress(currentDisplay.sourceCard, correct)
    setResults((r) => ({ correct: r.correct + (correct ? 1 : 0), wrong: r.wrong + (correct ? 0 : 1) }))
  }

  if (totalCount === 0) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-gray-50 gap-4">
        <p className="text-gray-600 text-lg font-medium">今日の出題はありません 🎉</p>
        <Link href="/dashboard" className="text-indigo-600 hover:underline text-sm">ダッシュボードへ戻る</Link>
      </div>
    )
  }

  if (done) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-gray-50 gap-6">
        <div className="bg-white rounded-2xl shadow p-8 text-center w-full max-w-sm">
          <h2 className="text-xl font-bold text-gray-800 mb-4">
            {mode === 'test' ? 'テスト完了！' : mode === 'review' ? '復習完了！' : '学習完了！'}
          </h2>
          <div className="flex justify-center gap-8 mb-6">
            <div><p className="text-3xl font-bold text-green-500">{results.correct}</p><p className="text-sm text-gray-500">正解</p></div>
            <div><p className="text-3xl font-bold text-red-400">{results.wrong}</p><p className="text-sm text-gray-500">不正解</p></div>
          </div>
          <Link href="/dashboard" className="block w-full bg-indigo-600 text-white rounded-lg py-2 hover:bg-indigo-700 transition">
            ダッシュボードへ
          </Link>
        </div>
      </div>
    )
  }

  const modeLabel = mode === 'test' ? 'テストモード' : mode === 'review' ? '復習モード' : '勉強モード'

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      <header className="bg-white shadow-sm">
        <div className="max-w-lg mx-auto px-4 py-3 flex items-center justify-between">
          <Link href="/dashboard" className="text-gray-400 hover:text-gray-600 text-sm">← 戻る</Link>
          <div className="flex flex-col items-center">
            <h1 className="font-semibold text-gray-700 text-sm">{bookTitle}</h1>
            <span className="text-xs text-indigo-500 font-medium">{modeLabel}</span>
          </div>
          <span className="text-sm text-gray-400">{index + 1} / {totalCount}</span>
        </div>
      </header>

      <div className="w-full bg-gray-200 h-1">
        <div className="bg-indigo-500 h-1 transition-all duration-300" style={{ width: `${(index / totalCount) * 100}%` }} />
      </div>

      <main className="flex-1 flex flex-col items-center justify-center px-4 py-8">
        <div className="bg-white rounded-2xl shadow-md w-full max-w-lg p-8">

          {mode === 'test' && currentDisplay ? (
            <>
              <p className="text-xs text-gray-400 mb-2 uppercase tracking-wide">
                {currentDisplay.questionType === 'input' ? '答えを見て問題を入力' : '問題'}
              </p>
              <p className="text-xl font-bold text-gray-800 mb-6 whitespace-pre-wrap">{currentDisplay.prompt}</p>

              {currentDisplay.questionType === 'choice' ? (
                /* 4択 */
                <div className="space-y-3">
                  {choices.map((choice, i) => {
                    const isSelected = selectedChoice === choice
                    const isCorrect = choice === currentDisplay.correctAnswer
                    let btnClass = 'w-full text-left px-4 py-3 rounded-xl border font-medium text-sm transition'
                    if (selectedChoice === null) {
                      btnClass += ' border-gray-200 text-gray-800 hover:border-indigo-400 hover:bg-indigo-50'
                    } else if (isCorrect) {
                      btnClass += ' border-green-400 bg-green-50 text-green-700'
                    } else if (isSelected) {
                      btnClass += ' border-red-400 bg-red-50 text-red-700'
                    } else {
                      btnClass += ' border-gray-200 text-gray-400'
                    }
                    return (
                      <button key={i} onClick={() => handleChoiceSelect(choice)} className={btnClass} disabled={selectedChoice !== null}>
                        <span className="mr-2 text-gray-400">{['A', 'B', 'C', 'D'][i]}.</span>
                        {choice}
                        {selectedChoice !== null && isCorrect && <span className="ml-2 text-green-600">✓</span>}
                        {selectedChoice !== null && isSelected && !isCorrect && <span className="ml-2 text-red-500">✗</span>}
                      </button>
                    )
                  })}
                  {selectedChoice !== null && selectedChoice !== currentDisplay.correctAnswer && (
                    <button onClick={advanceOrFinish} className="w-full mt-2 bg-indigo-600 text-white rounded-xl py-3 font-medium hover:bg-indigo-700 transition">
                      次へ
                    </button>
                  )}
                </div>
              ) : (
                /* テキスト入力（逆方向） */
                <div className="space-y-3">
                  {inputFeedback === null ? (
                    <>
                      <input
                        type="text"
                        value={inputValue}
                        onChange={(e) => setInputValue(e.target.value)}
                        onKeyDown={(e) => { if (e.key === 'Enter' && inputValue.trim()) handleInputSubmit() }}
                        placeholder="答えを入力..."
                        className="w-full border border-gray-300 rounded-xl px-4 py-3 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-400"
                        autoFocus
                      />
                      <button
                        onClick={handleInputSubmit}
                        disabled={!inputValue.trim()}
                        className="w-full bg-indigo-600 text-white rounded-xl py-3 font-medium hover:bg-indigo-700 transition disabled:opacity-40"
                      >
                        回答する
                      </button>
                    </>
                  ) : (
                    <>
                      {inputFeedback === 'correct' ? (
                        <div className="bg-green-50 border border-green-200 rounded-xl px-4 py-4 text-center">
                          <p className="text-green-600 font-bold text-lg">○ 正解！</p>
                        </div>
                      ) : (
                        <div className="bg-red-50 border border-red-200 rounded-xl px-4 py-4">
                          <p className="text-red-600 font-bold text-lg mb-2 text-center">✗ 不正解</p>
                          <p className="text-sm text-gray-500 mb-1">あなたの回答: {inputValue}</p>
                          <p className="text-sm text-gray-700 font-medium">正解: <span className="text-indigo-700">{currentDisplay.correctAnswer}</span></p>
                        </div>
                      )}
                      <button onClick={advanceOrFinish} className="w-full bg-indigo-600 text-white rounded-xl py-3 font-medium hover:bg-indigo-700 transition">
                        次へ
                      </button>
                    </>
                  )}
                </div>
              )}
            </>
          ) : (
            /* 勉強・復習モード */
            <>
              <p className="text-xs text-gray-400 mb-2 uppercase tracking-wide">問題</p>
              <p className="text-xl font-bold text-gray-800 mb-6 whitespace-pre-wrap">{currentCard?.question}</p>

              {currentCard?.hint && !showHint && !showAnswer && (
                <button onClick={() => setShowHint(true)} className="text-sm text-indigo-400 hover:text-indigo-600 mb-4 underline">
                  ヒントを見る
                </button>
              )}
              {showHint && !showAnswer && (
                <div className="bg-yellow-50 border border-yellow-200 rounded-lg px-4 py-3 mb-4 text-sm text-yellow-800">
                  💡 {currentCard?.hint}
                </div>
              )}

              {!showAnswer ? (
                <button onClick={() => setShowAnswer(true)} className="w-full bg-indigo-600 text-white rounded-xl py-3 font-medium hover:bg-indigo-700 transition">
                  答えを見る
                </button>
              ) : (
                <>
                  <div className="border-t pt-4 mb-6">
                    <p className="text-xs text-gray-400 mb-2 uppercase tracking-wide">答え</p>
                    <p className="text-lg font-bold text-indigo-700 whitespace-pre-wrap">{currentCard?.answer}</p>
                  </div>
                  <div className="flex gap-3">
                    <button onClick={() => handleStudyAnswer(false)} className="flex-1 bg-red-50 border border-red-200 text-red-600 rounded-xl py-3 font-medium hover:bg-red-100 transition">
                      ✗ 不正解
                    </button>
                    <button onClick={() => handleStudyAnswer(true)} className="flex-1 bg-green-50 border border-green-200 text-green-600 rounded-xl py-3 font-medium hover:bg-green-100 transition">
                      ○ 正解
                    </button>
                  </div>
                </>
              )}
            </>
          )}
        </div>
      </main>
    </div>
  )
}
