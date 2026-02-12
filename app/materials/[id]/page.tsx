'use client'

import { useEffect, useState } from 'react'
import { useRouter, useParams } from 'next/navigation'
import Link from 'next/link'

interface MaterialDetail {
  id: string
  type: string
  description: string
  fileCount: number
  reviewStatus: string
  firstReviewAmount: number | null
  firstReviewNote: string | null
  firstReviewedAt: string | null
  secondReviewConfirmedAt: string | null
  form: {
    id: string
    textbookEdition: string | null
    createdAt: string
  }
  user: {
    id: string
    name: string | null
    email: string
  }
  school: {
    id: string
    name: string
  }
  subject: {
    id: string
    name: string
    isCollectionComplete: boolean
  }
  files: Array<{
    id: string
    fileName: string
    fileUrl: string
    fileSize: number
    uploadedAt: string
  }>
  createdAt: string
}

export default function MaterialDetailPage() {
  const router = useRouter()
  const params = useParams()
  const [loading, setLoading] = useState(true)
  const [material, setMaterial] = useState<MaterialDetail | null>(null)

  useEffect(() => {
    // 检查登录状态
    const token = localStorage.getItem('token')
    if (!token) {
      router.push('/login')
      return
    }

    // 获取资料详情
    fetchMaterialDetail()
  }, [router, params.id])

  const fetchMaterialDetail = async () => {
    try {
      const token = localStorage.getItem('token')
      const response = await fetch(`/api/materials/${params.id}`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      })

      const data = await response.json()

      if (data.success) {
        setMaterial(data.data)
      } else {
        // 处理错误
        if (data.error.code === 'AUTH_PERMISSION_DENIED') {
          alert('无权限访问该资料')
          router.push('/dashboard')
        }
      }
    } catch (error) {
      console.error('获取资料详情失败：', error)
    } finally {
      setLoading(false)
    }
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

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return bytes + ' B'
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(2) + ' KB'
    return (bytes / (1024 * 1024)).toFixed(2) + ' MB'
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-gray-600">加载中...</div>
      </div>
    )
  }

  if (!material) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-gray-600">资料不存在</div>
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
              <Link href="/dashboard" className="text-indigo-600 hover:text-indigo-900">
                ← 返回
              </Link>
            </div>
          </div>
        </div>
      </nav>

      {/* 主内容 */}
      <main className="max-w-4xl mx-auto py-6 sm:px-6 lg:px-8">
        <div className="px-4 py-6 sm:px-0">
          {/* 状态标签 */}
          <div className="mb-6">
            <span
              className={`px-3 py-1 inline-flex text-sm leading-5 font-semibold rounded-full ${getStatusColor(
                material.reviewStatus
              )}`}
            >
              {getStatusText(material.reviewStatus)}
            </span>
          </div>

          {/* 基本信息 */}
          <div className="bg-white shadow overflow-hidden sm:rounded-lg mb-6">
            <div className="px-4 py-5 sm:px-6">
              <h3 className="text-lg leading-6 font-medium text-gray-900 mb-4">
                基本信息
              </h3>
              <dl className="grid grid-cols-1 gap-x-4 gap-y-4 sm:grid-cols-2">
                <div>
                  <dt className="text-sm font-medium text-gray-500">学科</dt>
                  <dd className="mt-1 text-sm text-gray-900">
                    {material.subject.name}
                  </dd>
                </div>
                <div>
                  <dt className="text-sm font-medium text-gray-500">资料类型</dt>
                  <dd className="mt-1 text-sm text-gray-900">
                    {material.type}
                  </dd>
                </div>
                <div>
                  <dt className="text-sm font-medium text-gray-500">学校</dt>
                  <dd className="mt-1 text-sm text-gray-900">
                    {material.school.name}
                  </dd>
                </div>
                <div>
                  <dt className="text-sm font-medium text-gray-500">提交时间</dt>
                  <dd className="mt-1 text-sm text-gray-900">
                    {new Date(material.createdAt).toLocaleString('zh-CN')}
                  </dd>
                </div>
                {material.form.textbookEdition && (
                  <div className="sm:col-span-2">
                    <dt className="text-sm font-medium text-gray-500">教材版号</dt>
                    <dd className="mt-1 text-sm text-gray-900">
                      {material.form.textbookEdition}
                    </dd>
                  </div>
                )}
                {material.description && (
                  <div className="sm:col-span-2">
                    <dt className="text-sm font-medium text-gray-500">描述</dt>
                    <dd className="mt-1 text-sm text-gray-900">
                      {material.description}
                    </dd>
                  </div>
                )}
                {material.firstReviewAmount && (
                  <div>
                    <dt className="text-sm font-medium text-gray-500">定价</dt>
                    <dd className="mt-1 text-sm text-green-600 font-medium">
                      ¥{material.firstReviewAmount}
                    </dd>
                  </div>
                )}
              </dl>
            </div>
          </div>

          {/* 审核信息 */}
          {(material.firstReviewNote || material.firstReviewedAt || material.secondReviewConfirmedAt) && (
            <div className="bg-white shadow overflow-hidden sm:rounded-lg mb-6">
              <div className="px-4 py-5 sm:px-6">
                <h3 className="text-lg leading-6 font-medium text-gray-900 mb-4">
                  审核信息
                </h3>
                <dl className="grid grid-cols-1 gap-x-4 gap-y-4 sm:grid-cols-2">
                  {material.firstReviewNote && (
                    <div className="sm:col-span-2">
                      <dt className="text-sm font-medium text-gray-500">一审备注</dt>
                      <dd className="mt-1 text-sm text-gray-900">
                        {material.firstReviewNote}
                      </dd>
                    </div>
                  )}
                  {material.firstReviewedAt && (
                    <div>
                      <dt className="text-sm font-medium text-gray-500">一审时间</dt>
                      <dd className="mt-1 text-sm text-gray-900">
                        {new Date(material.firstReviewedAt).toLocaleString('zh-CN')}
                      </dd>
                    </div>
                  )}
                  {material.secondReviewConfirmedAt && (
                    <div>
                      <dt className="text-sm font-medium text-gray-500">二审确认时间</dt>
                      <dd className="mt-1 text-sm text-gray-900">
                        {new Date(material.secondReviewConfirmedAt).toLocaleString('zh-CN')}
                      </dd>
                    </div>
                  )}
                </dl>
              </div>
            </div>
          )}

          {/* 文件列表 */}
          <div className="bg-white shadow overflow-hidden sm:rounded-lg">
            <div className="px-4 py-5 sm:px-6">
              <h3 className="text-lg leading-6 font-medium text-gray-900 mb-4">
                文件列表 ({material.fileCount} 个)
              </h3>
              <ul className="divide-y divide-gray-200">
                {material.files.map((file) => (
                  <li key={file.id} className="py-4 flex">
                    <div className="flex-1">
                      <p className="text-sm font-medium text-indigo-600">
                        {file.fileName}
                      </p>
                      <p className="mt-1 text-xs text-gray-500">
                        {formatFileSize(file.fileSize)} ·{' '}
                        {new Date(file.uploadedAt).toLocaleString('zh-CN')}
                      </p>
                    </div>
                    <div className="ml-4">
                      <a
                        href={file.fileUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-indigo-600 hover:text-indigo-900 text-sm"
                      >
                        查看
                      </a>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </main>
    </div>
  )
}
