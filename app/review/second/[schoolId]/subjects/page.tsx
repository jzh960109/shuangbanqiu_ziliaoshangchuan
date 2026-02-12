'use client'

import { useEffect, useState } from 'react'
import { useRouter, useParams } from 'next/navigation'
import Link from 'next/link'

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

export default function SecondReviewSubjectsPage() {
  const router = useRouter()
  const params = useParams()
  const [loading, setLoading] = useState(true)
  const [subjects, setSubjects] = useState<SubjectStats[]>([])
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

    fetchSubjects()
  }, [router, params.schoolId])

  const fetchSubjects = async () => {
    try {
      const token = localStorage.getItem('token')
      const schoolId = params.schoolId

      const response = await fetch(
        `/api/review/second/subjects?schoolId=${schoolId}`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      )

      const data = await response.json()

      if (data.success) {
        setSubjects(data.data.subjects)
      } else {
        alert(data.error.message)
        router.push('/review/second')
      }
    } catch (error) {
      console.error('获取科目列表失败：', error)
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
            <div className="flex items-center space-x-4">
              <Link
                href="/review/second"
                className="text-indigo-600 hover:text-indigo-900"
              >
                ← 返回
              </Link>
              <h1 className="text-xl font-semibold text-gray-900">
                二审审核 - 科目列表
              </h1>
            </div>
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
            待审核科目
          </h2>

          {subjects.length === 0 ? (
            <div className="text-center py-12 bg-white rounded-lg shadow">
              <p className="text-gray-500">暂无待审核科目</p>
            </div>
          ) : (
            <div className="bg-white shadow overflow-hidden rounded-lg">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      科目名称
                    </th>
                    <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                      PPT
                    </th>
                    <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                      真题
                    </th>
                    <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                      其他
                    </th>
                    <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                      总金额
                    </th>
                    <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                      版本号
                    </th>
                    <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                      状态
                    </th>
                    <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                      操作
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {subjects.map((subject) => (
                    <tr
                      key={subject.subjectId}
                      className="hover:bg-gray-50 cursor-pointer"
                      onClick={() =>
                        router.push(`/review/second/${params.schoolId}/subjects/${subject.subjectId}`)
                      }
                    >
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                        {subject.subjectName}
                      </td>
                      <td className="px-6 py-4 text-center text-sm text-gray-500">
                        {subject.examCount > 0 ? subject.examCount : '-'}
                      </td>
                      <td className="px-6 py-4 text-center text-sm text-gray-500">
                        {subject.pptCount > 0 ? subject.pptCount : '-'}
                      </td>
                      <td className="px-6 py-4 text-center text-sm text-gray-500">
                        {subject.otherCount > 0 ? subject.otherCount : '-'}
                      </td>
                      <td className="px-6 py-4 text-center text-sm text-gray-900">
                        ¥{subject.totalAmount.toFixed(2)}
                      </td>
                      <td className="px-6 py-4 text-center text-sm">
                        {subject.textbookVersion || '-'}
                      </td>
                      <td className="px-6 py-4 text-center">
                        <span
                          className={`px-2 py-1 text-xs font-medium rounded-full ${getStatusColor(
                            subject.status
                          )}`}
                        >
                          {getStatusText(subject.status)}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-center">
                        <Link
                          href={`/review/second/${params.schoolId}/subjects/${subject.subjectId}`}
                          className="text-indigo-600 hover:text-indigo-800 font-medium"
                        >
                          查看
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </main>
    </div>
  )
}
