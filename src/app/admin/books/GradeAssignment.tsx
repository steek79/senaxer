'use client'

import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'

type Props = {
  bookId: string
  allGrades: string[]
  assignedGrades: string[]
}

export default function GradeAssignment({ bookId, allGrades, assignedGrades }: Props) {
  const supabase = createClient()
  const [grades, setGrades] = useState<string[]>(assignedGrades)
  const [saving, setSaving] = useState(false)

  const handleToggle = async (grade: string) => {
    setSaving(true)
    const isAssigned = grades.includes(grade)

    if (isAssigned) {
      await supabase
        .from('book_grades')
        .delete()
        .eq('book_id', bookId)
        .eq('grade', grade)
      setGrades((prev) => prev.filter((g) => g !== grade))
    } else {
      await supabase
        .from('book_grades')
        .insert({ book_id: bookId, grade })
      setGrades((prev) => [...prev, grade])
    }

    setSaving(false)
  }

  return (
    <div className="flex flex-wrap gap-2 items-center">
      <span className="text-xs text-gray-500 mr-1">対象学年:</span>
      {allGrades.map((grade) => {
        const assigned = grades.includes(grade)
        return (
          <button
            key={grade}
            onClick={() => handleToggle(grade)}
            disabled={saving}
            className={`text-xs px-2 py-1 rounded-md border transition disabled:opacity-50 ${
              assigned
                ? 'bg-indigo-600 border-indigo-600 text-white hover:bg-indigo-700'
                : 'bg-white border-gray-300 text-gray-600 hover:bg-gray-50'
            }`}
          >
            {grade}
          </button>
        )
      })}
    </div>
  )
}
