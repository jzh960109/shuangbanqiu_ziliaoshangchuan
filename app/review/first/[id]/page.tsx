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
  firstReviewNote: string | null
  firstReviewedAt: string | null
  form: {
    id: string
    textbookEdition: string | null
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

export default function FirstReviewDetailPage() {
  const router = useRouter()
  const params = useParams()
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [material, setMaterial] = useState<MaterialDetail | null>(null)
  const [reviewNote, setReviewNote] = useState('')
  const [action, setAction] = useState<'APPROVE' | 'REJECT'>('APPROVE')

  useEffect(() => {
    // 检查登录状态
    const token = localStorage.getItem('token')
    if (!token) {
      router.push('/review/login')
      return
    }

    // 获取资料详情
    fetchMaterialDetail()
  }, [router, params.id])

  const fetchMaterialDetail = async () => {
    try {
      const token = localStorage.getItem('token')
      const response = await fetch(`/api/review/first/${params.id}`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      })

      const data = await response.json()

      if (data.success) {
        setMaterial(data.data)
        setReviewNote(data.data.firstReviewNote || '')
      } else {
        alert(data.error.message)
        router.push('/review/first')
      }
    } catch (error) {
      console.error('获取资料详情失败：', error)
    } finally {
      setLoading(false)
    }
  }

  const handleSubmitReview = async () => {
    setSubmitting(true)

    try {
      const token = localStorage.getItem('token')
      const response = await fetch(`/api/review/first/${params.id}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          action,
          firstReviewNote: reviewNote.trim() || undefined,
        }),
      })

      const data = await response.json()

      if (data.success) {
        alert(action === 'APPROVE' ? '审核通过' : '已拒绝该资料')
        router.push('/review/first')
      } else {
        alert(data.error.message || '审核失败')
      }
    } catch (error) {
      console.error('提交审核失败：', error)
      alert('审核失败，请稍后重试')
    } finally {
      setSubmitting(false)
    }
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

  // 如果已经审核过，不允许再次审核
  const isAlreadyReviewed = material.reviewStatus !== 'PENDING_FIRST_REVIEW'

  return (
    <div className="min-h-screen bg-gray-50">
      {/* 顶部导航 */}
      <nav className="bg-white shadow">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16">
            <div className="flex items-center">
              <Link
                href="/review/first"
                className="text-indigo-600 hover:text-indigo-900"
              >
                ← 返回
              </Link>
            </div>
          </div>
        </div>
      </nav>

      {/* 主内容 */}
      <main className="max-w-4xl mx-auto py-6 sm:px-6 lg:px-8">
        <div className="px-4 py-6 sm:px-0">
          <h2 className="text-2xl font-bold text-gray-900 mb-6">
            审核资料
          </h2>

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
                  <dt className="text-sm font-medium text-gray-500">提交者</dt>
                  <dd className="mt-1 text-sm text-gray-900">
                    {material.user.name || '未填写'} ({material.user.email})
                  </dd>
                </div>
                <div>
                  <dt className="text-sm font-medium text-gray-500">提交时间</dt>
                  <dd className="mt-1 text-sm text-gray-900">
                    {new Date(material.createdAt).toLocaleString('zh-CN')}
                  </dd>
                </div>
                {material.form.textbookEdition && (
                  <div>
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
              </dl>
            </div>
          </div>

          {/* 文件列表 */}
          <div className="bg-white shadow overflow-hidden sm:rounded-lg mb-6">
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

          {/* 审核表单 */}
          {!isAlreadyReviewed ? (
            <div className="bg-white shadow sm:rounded-lg p-6">
              <h3 className="text-lg leading-6 font-medium text-gray-900 mb-4">
                审核操作
              </h3>

              <div className="space-y-4">
                {/* 审核结果选择 */}
                <div>
                  <label className="block text-sm font-medium text-gray-700">
                    审核结果
                  </label>
                  <div className="mt-2 space-x-4">
                    <label className="inline-flex items-center">
                      <input
                        type="radio"
                        name="action"
                        value="APPROVE"
                        checked={action === 'APPROVE'}
                        onChange={(e) => setAction(e.target.value as 'APPROVE' | 'REJECT')}
                        className="mr-2"
                      />
                      <span className="text-sm text-gray-700">通过</span>
                    </label>
                    <label className="inline-flex items-center">
                      <input
                        type="radio"
                        name="action"
                        value="REJECT"
                        checked={action === 'REJECT'}
                        onChange={(e) => setAction(e.target.value as 'APPROVE' | 'REJECT')}
                        className="mr-2"
                      />
                      <span className="text-sm text-gray-700">拒绝</span>
                    </label>
                  </div>
                </div>

                {/* 备注输入 */}
                <div>
                  <label className="block text-sm font-medium text-gray-700">
                    备注
                  </label>
                  <textarea
                    value={reviewNote}
                    onChange={(e) => setReviewNote(e.target.value)}
                    rows={3}
                    className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
                    placeholder="请输入审核备注"
                  />
                </div>

                {/* 提交按钮 */}
                <div className="flex justify-end space-x-4">
                  <button
                    onClick={handleSubmitReview}
                    disabled={submitting}
                    className={`px-4 py-2 rounded-md text-white disabled:opacity-50 ${
                      action === 'APPROVE'
                        ? 'bg-green-600 hover:bg-green-700'
                        : 'bg-red-600 hover:bg-red-700'
                    }`}
                  >
                    {submitting
                      ? '提交中...'
                      : action === 'APPROVE'
                      ? '通过'
                      : '拒绝'}
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="bg-white shadow sm:rounded-lg p-6">
              <div className="text-center text-gray-500">
                该资料已审核，审核时间：{' '}
                {material.firstReviewedAt &&
                  new Date(material.firstReviewedAt).toLocaleString('zh-CN')}
              </div>
              {material.firstReviewNote && (
                <div className="mt-4 text-center text-sm text-gray-700">
                  备注：{material.firstReviewNote}
                </div>
              )}
            </div>
          )}
        </div>
      </main>
    </div>
  )
}
