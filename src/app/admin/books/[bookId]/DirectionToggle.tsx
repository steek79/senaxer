'use client'

import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'

type Props = {
  cardId: string
  direction: 'one_way' | 'two_way'
}

export default function DirectionToggle({ cardId, direction: initialDirection }: Props) {
  const supabase = createClient()
  const [direction, setDirection] = useState(initialDirection)
  const [loading, setLoading] = useState(false)

  const toggle = async () => {
    const next = direction === 'one_way' ? 'two_way' : 'one_way'
    setLoading(true)
    await supabase.from('cards').update({ direction: next }).eq('id', cardId)
    setDirection(next)
    setLoading(false)
  }

  return (
    <button
      onClick={toggle}
      disabled={loading}
      title={direction === 'two_way' ? '双方向（クリックで単方向に）' : '単方向（クリックで双方向に）'}
      className={`shrink-0 text-xs px-2 py-1 rounded-full font-medium border transition ${
        direction === 'two_way'
          ? 'bg-indigo-100 text-indigo-700 border-indigo-300 hover:bg-indigo-200'
          : 'bg-gray-100 text-gray-500 border-gray-300 hover:bg-gray-200'
      }`}
    >
      {direction === 'two_way' ? '↔ 双方向' : '→ 単方向'}
    </button>
  )
}
