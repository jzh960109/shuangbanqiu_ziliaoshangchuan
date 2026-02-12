'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'

interface School {
  id: string
  name: string
}

interface SubjectStats {
  subjectId: string
  subjectName: string
  pptCount: number
  examCount: number
  otherCount: number
  totalAmount: number
  status: 'pending' | 'completed' | 'rejected'
  textbookVersion: string | null
}

export default function SecondReviewPage() {
  const router = useRouter()
  const [loading, setLoading] = useState(true)
  const [schools, setSchools] = useState<School[]>([])
  const [reviewer, setReviewer] = useState<any>(null)

  useEffect(() => {
    // 检查登录状态
    const token = localStorage.getItem('token')
    const reviewerData = localStorage.getItem('reviewer')

    if (!token || !reviewerData) {
      router.push('/review/login')
      return
    }

    const reviewer = JSON.parse(reviewerData)
    setReviewer(reviewer)

    // 检查是否是二审审核员
    if (reviewer.role !== 'SECOND_REVIEWER') {
      alert('只有二审审核员才能访问此页面')
      router.push('/review/login')
      return
    }

    fetchSchools()
  }, [router])

  const fetchSchools = async () => {
    try {
      const response = await fetch('/api/schools')
      const data = await response.json()

      if (data.success) {
        setSchools(data.data.schools)
      } else {
        alert(data.error.message)
      }
    } catch (error) {
      console.error('获取学校列表失败：', error)
    } finally {
      setLoading(false)
    }
  }

  const handleLogout = () => {
    localStorage.removeItem('token')
    localStorage.removeItem('reviewer')
    router.push('/review/login')
  }

  const getStatusText = (status: string) => {
    const statusMap: Record<string, string> = {
      pending: '待审核',
      completed: '已达标',
      rejected: '已打回',
    }
    return statusMap[status] || status
  }

  const getStatusColor = (status: string) => {
    const colorMap: Record<string, string> = {
      pending: 'bg-blue-100 text-blue-800',
      completed: 'bg-green-100 text-green-800',
      rejected: 'bg-red-100 text-red-800',
    }
    return colorMap[status] || 'bg-gray-100 text-gray-800'
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-gray-600">加载中...</div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* 顶部导航 */}
      <nav className="bg-white shadow">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16">
            <h1 className="text-xl font-semibold text-gray-900">
              二审审核 - 选择学校
            </h1>
            <div className="flex items-center space-x-4">
              <span className="text-gray-700">{reviewer?.username}</span>
              <button
                onClick={handleLogout}
                className="text-gray-600 hover:text-gray-900"
              >
                退出
              </button>
            </div>
          </div>
        </div>
      </nav>

      {/* 主内容 */}
      <main className="max-w-7xl mx-auto py-6 sm:px-6 lg:px-8">
        <div className="px-4 py-6 sm:px-0">
          <h2 className="text-2xl font-bold text-gray-900 mb-6">
            选择要审核的学校
          </h2>

          {schools.length === 0 ? (
            <div className="text-center py-12 bg-white rounded-lg shadow">
              <p className="text-gray-500">暂无学校</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {schools.map((school) => (
                <div
                  key={school.id}
                  className="bg-white shadow rounded-lg overflow-hidden hover:shadow-md transition-shadow"
                >
                  <Link
                    href={`/review/second/${school.id}/subjects`}
                    className="block p-6"
                  >
                    <h3 className="text-lg font-medium text-gray-900 mb-4">
                      {school.name}
                    </h3>
                    <div className="w-full text-center px-4 py-2 bg-indigo-600 text-white rounded-md hover:bg-indigo-700">
                      进入审核
                    </div>
                  </Link>
                </div>
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  )
}
