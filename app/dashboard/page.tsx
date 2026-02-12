'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'

interface Material {
  id: string
  type: string
  description: string
  fileCount: number
  reviewStatus: string
  subject: {
    id: string
    name: string
  }
  createdAt: string
  firstReviewAmount: number | null
}

export default function DashboardPage() {
  const router = useRouter()
  const [materials, setMaterials] = useState<Material[]>([])
  const [loading, setLoading] = useState(true)
  const [user, setUser] = useState<any>(null)

  useEffect(() => {
    // 检查登录状态
    const token = localStorage.getItem('token')
    const userData = localStorage.getItem('user')

    if (!token || !userData) {
      router.push('/login')
      return
    }

    setUser(JSON.parse(userData))

    // 获取提交记录列表
    fetchMaterials()
  }, [router])

  const fetchMaterials = async () => {
    try {
      const token = localStorage.getItem('token')
      const response = await fetch('/api/materials/my?page=1&pageSize=50', {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      })

      const data = await response.json()

      if (data.success) {
        setMaterials(data.data.materials)
      }
    } catch (error) {
      console.error('获取提交记录失败：', error)
    } finally {
      setLoading(false)
    }
  }

  const handleLogout = () => {
    localStorage.removeItem('token')
    localStorage.removeItem('user')
    router.push('/login')
  }

  const getStatusText = (status: string) => {
    const statusMap: Record<string, string> = {
      PENDING_FIRST_REVIEW: '待一审',
      FIRST_REVIEW_APPROVED: '一审通过',
      PENDING_SECOND_REVIEW: '待二审',
      SECOND_REVIEW_APPROVED: '二审通过',
      REJECTED: '已拒绝',
    }
    return statusMap[status] || status
  }

  const getStatusColor = (status: string) => {
    const colorMap: Record<string, string> = {
      PENDING_FIRST_REVIEW: 'bg-yellow-100 text-yellow-800',
      FIRST_REVIEW_APPROVED: 'bg-green-100 text-green-800',
      PENDING_SECOND_REVIEW: 'bg-blue-100 text-blue-800',
      SECOND_REVIEW_APPROVED: 'bg-green-100 text-green-800',
      REJECTED: 'bg-red-100 text-red-800',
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
            <div className="flex items-center">
              <h1 className="text-xl font-semibold text-gray-900">
                市场资料收集系统
              </h1>
            </div>
            <div className="flex items-center space-x-4">
              <span className="text-gray-700">
                {user?.name || user?.email}
              </span>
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
          {/* 操作栏 */}
          <div className="flex justify-between items-center mb-6">
            <h2 className="text-2xl font-bold text-gray-900">
              我的提交记录
            </h2>
            <Link
              href="/submit"
              className="px-4 py-2 bg-indigo-600 text-white rounded-md hover:bg-indigo-700"
            >
              新增申请
            </Link>
          </div>

          {/* 提交记录列表 */}
          {materials.length === 0 ? (
            <div className="text-center py-12 bg-white rounded-lg shadow">
              <p className="text-gray-500">还没有提交记录，点击上方按钮开始提交</p>
            </div>
          ) : (
            <div className="bg-white shadow overflow-hidden rounded-lg">
              <ul className="divide-y divide-gray-200">
                {materials.map((material) => (
                  <li key={material.id}>
                    <Link
                      href={`/materials/${material.id}`}
                      className="block hover:bg-gray-50"
                    >
                      <div className="px-4 py-4 sm:px-6">
                        <div className="flex items-center justify-between">
                          <div className="flex-1">
                            <p className="text-sm font-medium text-indigo-600 truncate">
                              {material.subject.name} - {material.type}
                            </p>
                            <p className="mt-1 text-sm text-gray-500">
                              {material.description || '无描述'}
                            </p>
                            <p className="mt-1 text-xs text-gray-400">
                              {new Date(material.createdAt).toLocaleString('zh-CN')}
                            </p>
                          </div>
                          <div className="ml-4 flex items-center space-x-4">
                            <div className="text-sm text-gray-900">
                              {material.fileCount} 个文件
                            </div>
                            <span
                              className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${getStatusColor(
                                material.reviewStatus
                              )}`}
                            >
                              {getStatusText(material.reviewStatus)}
                            </span>
                            {material.firstReviewAmount && (
                              <div className="text-sm font-medium text-green-600">
                                ¥{material.firstReviewAmount}
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </main>
    </div>
  )
}
