'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'

interface Subject {
  id: string
  name: string
  pptCount: number
  examCount: number
  otherCount: number
  pendingFirstCount: number
  approvedCount: number
  pendingSecondCount: number
  lastUploadTime: string | null
  isCollectionComplete: boolean
  reviewStage: string
  hasPricedMaterials: boolean
}

export default function FirstReviewSubjectsPage() {
  const router = useRouter()
  const [loading, setLoading] = useState(true)
  const [subjects, setSubjects] = useState<Subject[]>([])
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

    // 检查是否是一审审核员
    if (reviewer.role !== 'FIRST_REVIEWER') {
      alert('只有一审审核员才能访问此页面')
      router.push('/review/login')
      return
    }

    fetchSubjects()
  }, [router])

  const fetchSubjects = async () => {
    try {
      const token = localStorage.getItem('token')
      const response = await fetch('/api/review/first/subjects', {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      })

      const data = await response.json()

      if (data.success) {
        setSubjects(data.data.subjects)
      } else {
        alert(data.error.message)
        router.push('/review/first')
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

  const formatDate = (dateString: string | null) => {
    if (!dateString) return '无'
    return new Date(dateString).toLocaleString('zh-CN')
  }

  const getStatusBadge = (subject: Subject) => {
    if (subject.reviewStage === 'PENDING_SECOND_REVIEW') {
      return (
        <span className="px-2 inline-flex text-xs leading-5 font-semibold rounded-full bg-blue-100 text-blue-800">
          待二审
        </span>
      )
    }
    if (subject.reviewStage === 'COMPLETED') {
      return (
        <span className="px-2 inline-flex text-xs leading-5 font-semibold rounded-full bg-green-100 text-green-800">
          已达标
        </span>
      )
    }
    if (subject.isCollectionComplete) {
      return (
        <span className="px-2 inline-flex text-xs leading-5 font-semibold rounded-full bg-green-100 text-green-800">
          已达标
        </span>
      )
    }
    if (subject.hasPricedMaterials) {
      return (
        <span className="px-2 inline-flex text-xs leading-5 font-semibold rounded-full bg-yellow-100 text-yellow-800">
          进行中
        </span>
      )
    }
    return (
      <span className="px-2 inline-flex text-xs leading-5 font-semibold rounded-full bg-gray-100 text-gray-800">
        未开始
      </span>
    )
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
                href="/review/first"
                className="text-indigo-600 hover:text-indigo-900"
              >
                ← 返回
              </Link>
              <h1 className="text-xl font-semibold text-gray-900">
                按科目查看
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
          <div className="bg-white shadow overflow-hidden rounded-lg">
            <div className="px-4 py-5 sm:px-6 border-b border-gray-200">
              <h3 className="text-lg leading-6 font-medium text-gray-900">
                科目列表
              </h3>
            </div>

            {subjects.length === 0 ? (
              <div className="text-center py-12">
                <p className="text-gray-500">暂无科目</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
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
                        待一审
                      </th>
                      <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                        一审通过
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        最近上传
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
                      <tr key={subject.id} className="hover:bg-gray-50">
                        <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                          {subject.name}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 text-center">
                          {subject.pptCount || '-'}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 text-center">
                          {subject.examCount || '-'}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 text-center">
                          {subject.otherCount || '-'}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 text-center">
                          {subject.pendingFirstCount || '-'}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 text-center">
                          {subject.approvedCount || '-'}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                          {formatDate(subject.lastUploadTime)}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-center">
                          {getStatusBadge(subject)}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-center text-sm font-medium">
                          {subject.reviewStage === 'PENDING_SECOND_REVIEW' ? (
                            <span className="text-gray-400">已提交二审</span>
                          ) : (
                            <Link
                              href={`/review/first/subjects/${subject.id}`}
                              className="text-indigo-600 hover:text-indigo-900"
                            >
                              查看
                            </Link>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  )
}
