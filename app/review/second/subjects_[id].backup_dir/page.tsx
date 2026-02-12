'use client'

import { useEffect, useState } from 'react'
import { useRouter, useParams } from 'next/navigation'
import Link from 'next/link'

interface Material {
  id: string
  type: string
  description: string
  fileCount: number
  reviewStatus: string
  firstReviewAmount: number | null
  firstReviewNote: string | null
  firstReviewedAt: string
  createdAt: string
  user: {
    id: string
    name: string | null
  }
  firstReviewer: {
    id: string
    username: string
  }
}

interface SubjectData {
  id: string
  name: string
  isCollectionComplete: boolean
}

export default function SecondReviewSubjectDetailPage() {
  const router = useRouter()
  const params = useParams()
  const [loading, setLoading] = useState(true)
  const [materials, setMaterials] = useState<Material[]>([])
  const [subject, setSubject] = useState<SubjectData | null>(null)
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

    fetchMaterials()
  }, [router, params.schoolId, params.id])

  const fetchMaterials = async () => {
    try {
      const token = localStorage.getItem('token')
      const response = await fetch(
        `/api/review/second/subjects/${params.id}/materials`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      )

      const data = await response.json()

      if (data.success) {
        setSubject(data.data.subject)
        setMaterials(data.data.materials)
      } else {
        alert(data.error.message)
        router.push(`/review/second/${params.schoolId}/subjects`)
      }
    } catch (error) {
      console.error('获取科目资料失败：', error)
    } finally {
      setLoading(false)
    }
  }

  const handleLogout = () => {
    localStorage.removeItem('token')
    localStorage.removeItem('reviewer')
    router.push('/review/login')
  }

  const getTypeColor = (type: string) => {
    const colorMap: Record<string, string> = {
      PPT: 'bg-purple-100 text-purple-800',
      EXAM: 'bg-orange-100 text-orange-800',
      OTHER: 'bg-gray-100 text-gray-800',
    }
    return colorMap[type] || 'bg-gray-100 text-gray-800'
  }

  const getStatusText = (status: string) => {
    const statusMap: Record<string, string> = {
      PENDING_FIRST_REVIEW: '待一审',
      PENDING_SECOND_REVIEW: '待二审',
      APPROVED: '已通过',
      REJECTED: '已拒绝',
    }
    return statusMap[status] || status
  }

  const getStatusColor = (status: string) => {
    const colorMap: Record<string, string> = {
      PENDING_FIRST_REVIEW: 'bg-yellow-100 text-yellow-800',
      PENDING_SECOND_REVIEW: 'bg-blue-100 text-blue-800',
      APPROVED: 'bg-green-100 text-green-800',
      REJECTED: 'bg-red-100 text-red-800',
    }
    return colorMap[status] || 'bg-gray-100 text-gray-800'
  }

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleString('zh-CN')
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
            <div className="flex items-center">
              <Link
                href={`/review/second/${params.schoolId}/subjects`}
                className="text-indigo-600 hover:text-indigo-900"
              >
                ← 返回
              </Link>
              <h1 className="ml-4 text-xl font-semibold text-gray-900">
                {subject?.name || ''} - 资料列表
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
          {/* 资料列表 */}
          <div className="bg-white shadow overflow-hidden rounded-lg">
            <div className="px-4 py-5 sm:px-6 border-b border-gray-200">
              <h3 className="text-lg leading-6 font-medium text-gray-900">
                待确认资料列表 ({materials.length} 条)
              </h3>
            </div>

            {materials.length === 0 ? (
              <div className="text-center py-12">
                <p className="text-gray-500">暂无待确认资料</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        资料信息
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        提交者
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        提交时间
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        一审金额
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        一审备注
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
                    {materials.map((material) => (
                      <tr key={material.id} className="hover:bg-gray-50">
                        <td className="px-6 py-4">
                          <div className="flex items-center space-x-2 mb-1">
                            <span
                              className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${getTypeColor(
                                material.type
                              )}`}
                            >
                              {material.type}
                            </span>
                            <span className="text-sm font-medium text-gray-900">
                              {material.description || '无描述'}
                            </span>
                          </div>
                          <p className="text-xs text-gray-500">
                            {material.fileCount} 个文件
                          </p>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                          {material.user?.name || '未填写'}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                          {formatDate(material.createdAt)}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                          {material.firstReviewAmount ? (
                            <span className="font-medium text-green-600">
                              ¥{material.firstReviewAmount}
                            </span>
                          ) : (
                            '-'
                          )}
                        </td>
                        <td className="px-6 py-4 text-sm text-gray-500">
                          {material.firstReviewNote || '-'}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-center">
                          <span
                            className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${getStatusColor(
                              material.reviewStatus
                            )}`}
                          >
                            {getStatusText(material.reviewStatus)}
                          </span>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-center text-sm font-medium">
                          <Link
                            href={`/review/second/${params.schoolId}/${material.id}`}
                            className="text-indigo-600 hover:text-indigo-900"
                          >
                            确认
                          </Link>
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
