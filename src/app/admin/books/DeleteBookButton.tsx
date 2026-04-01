'use client'

import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'

export default function DeleteBookButton({ bookId, title }: { bookId: string; title: string }) {
  const supabase = createClient()
  const router = useRouter()
  const [loading, setLoading] = useState(false)

  const handleDelete = async () => {
    if (!confirm(`「${title}」を削除しますか？\nカードと進捗データもすべて削除されます。`)) return
    setLoading(true)
    await supabase.from('books').delete().eq('id', bookId)
    router.refresh()
    setLoading(false)
  }

  return (
    <button
      onClick={handleDelete}
      disabled={loading}
      className="text-sm text-red-400 hover:text-red-600 transition disabled:opacity-50"
    >
      削除
    </button>
  )
}
