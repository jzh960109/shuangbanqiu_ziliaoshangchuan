'use client'

import { useEffect, useState } from 'react'
import { useRouter, useParams } from 'next/navigation'
import Link from 'next/link'

interface MaterialFile {
  id: string
  fileName: string
  fileSize: number
  fileUrl: string
  uploadedAt: string
}

interface MaterialGroup {
  id: string
  type: string
  description: string
  fileCount: number
  reviewStatus: string
  firstReviewNote?: string
  firstReviewAmount?: number
  materialFiles: MaterialFile[]
}

interface Form {
  id: string
  user: {
    id: string
    name: string | null
  }
  createdAt: string
  textbookEdition: string | null
  materialGroups: MaterialGroup[]
}

interface SubjectData {
  id: string
  name: string
  isCollectionComplete: boolean
}

export default function SubjectDetailPage() {
  const router = useRouter()
  const params = useParams()
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [forms, setForms] = useState<Form[]>([])
  const [subject, setSubject] = useState<SubjectData | null>(null)
  const [reviewer, setReviewer] = useState<any>(null)

  // 版本号选择（单选）
  const [selectedVersion, setSelectedVersion] = useState<string | null>(null)
  // 从所有提交中提取的版本号列表（去重）
  const [versionOptions, setVersionOptions] = useState<string[]>([])

  // 选中的资料组ID（用于多选）
  const [selectedGroupIds, setSelectedGroupIds] = useState<Set<string>>(new Set())

  // 每个资料组对应的金额
  const [groupAmounts, setGroupAmounts] = useState<Record<string, number>>({})

  // 每个资料组展开的状态
  const [expandFiles, setExpandFiles] = useState<Record<string, boolean>>({})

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

    fetchForms()
  }, [router])

  const fetchForms = async () => {
    try {
      const token = localStorage.getItem('token')
      const response = await fetch(`/api/review/first/subjects/${params.id}/forms`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      })

      const data = await response.json()

      if (data.success) {
        setSubject(data.data.subject)
        setForms(data.data.forms)

        // 提取所有版本号（去重）
        const editions = new Set<string>()
        data.data.forms.forEach((form: Form) => {
          if (form.textbookEdition) {
            editions.add(form.textbookEdition)
          }
        })
        setVersionOptions(Array.from(editions))
      } else {
        alert(data.error.message)
        router.push('/review/first/subjects')
      }
    } catch (error) {
      console.error('获取科目资料失败：', error)
    } finally {
      setLoading(false)
    }
  }

  const handleToggleExpand = (groupId: string) => {
    setExpandFiles((prev) => ({
      ...prev,
      [groupId]: !prev[groupId],
    }))
  }

  const handleSelectGroup = (groupId: string) => {
    setSelectedGroupIds((prev) => {
      const newSet = new Set(prev)
      if (newSet.has(groupId)) {
        newSet.delete(groupId)
        // 取消选择时清除金额
        setGroupAmounts((prev) => {
          const newAmounts = { ...prev }
          delete newAmounts[groupId]
          return newAmounts
        })
      } else {
        newSet.add(groupId)
      }
      return newSet
    })
  }

  const handleSubmit = async () => {
    // 验证至少选择一个资料组
    if (selectedGroupIds.size === 0) {
      alert('请至少选择一个资料')
      return
    }

    // 验证已选择版本号
    if (!selectedVersion) {
      alert('请选择教材版本号')
      return
    }

    // 验证所有选中的资料组都已输入金额
    const missingAmounts = Array.from(selectedGroupIds).filter((id) => !groupAmounts[id] || groupAmounts[id] === 0)
    if (missingAmounts.length > 0) {
      alert('请为所有选中的资料输入金额')
      return
    }

    setSubmitting(true)

    try {
      const token = localStorage.getItem('token')

      // 构建请求体
      const updates = Array.from(selectedGroupIds).map((groupId) => ({
        materialGroupId: groupId,
        firstReviewAmount: groupAmounts[groupId],
      }))

      const response = await fetch(`/api/review/first/subject/${params.id}/complete`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          isCollectionComplete: true,
          textbookVersion: selectedVersion,
          updates,
        }),
      })

      const data = await response.json()

      if (data.success) {
        alert(`已成功提交 ${selectedGroupIds.size} 个资料到二审`)
        router.push('/review/first/subjects')
      } else {
        alert(data.error.message || '操作失败')
      }
    } catch (error) {
      console.error('提交失败：', error)
      alert('操作失败，请稍后重试')
    } finally {
      setSubmitting(false)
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

  const getTypeName = (type: string) => {
    const nameMap: Record<string, string> = {
      PPT: 'PPT',
      EXAM: '期末真题',
      OTHER: '其他资料',
    }
    return nameMap[type] || type
  }

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return bytes + ' B'
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(2) + ' KB'
    return (bytes / (1024 * 1024)).toFixed(2) + ' MB'
  }

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleString('zh-CN')
  }

  // 根据文件扩展名获取图标
  const getFileIcon = (fileName: string) => {
    const ext = fileName.split('.').pop()?.toLowerCase()
    switch (ext) {
      case 'pdf':
        return '📄'
      case 'doc':
      case 'docx':
        return '📝'
      case 'ppt':
      case 'pptx':
        return '📽️'
      case 'xls':
      case 'xlsx':
        return '📊'
      case 'jpg':
      case 'jpeg':
      case 'png':
      case 'gif':
        return '🖼️'
      default:
        return '📄'
    }
  }

  // 只显示可标记达标的资料（一审通过或待二审，不包括二审已完成）
  const allGroups = forms.flatMap((form) =>
    form.materialGroups
      .filter((group) => group.reviewStatus === 'FIRST_REVIEW_APPROVED' || group.reviewStatus === 'PENDING_SECOND_REVIEW')
      .map((group) => ({
        ...group,
        user: form.user,
        createdAt: form.createdAt,
      }))
  )

  // 按类型分组
  const examGroups = allGroups.filter((g) => g.type === 'EXAM')
  const pptGroups = allGroups.filter((g) => g.type === 'PPT')
  const otherGroups = allGroups.filter((g) => g.type === 'OTHER')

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
                href="/review/first/subjects"
                className="text-indigo-600 hover:text-indigo-900"
              >
                ← 返回
              </Link>
              <h1 className="ml-4 text-xl font-semibold text-gray-900">
                课程详情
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
      <main className="max-w-4xl mx-auto py-6 sm:px-6 lg:px-8">
        <div className="px-4 py-6 sm:px-0">
          {/* 版本号选择 */}
          <div className="bg-white rounded-xl shadow-sm p-6 mb-6">
            <h3 className="text-lg font-medium text-gray-900 mb-2">
              {subject?.name}
            </h3>
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-600 mb-2">
                版本号
              </label>
              <div className="space-y-2">
                {versionOptions.length === 0 ? (
                  <p className="text-sm text-gray-500">暂无版本号选项</p>
                ) : (
                  versionOptions.map((version) => (
                    <div key={version} className="flex items-center">
                      <input
                        type="radio"
                        id={`version-${version}`}
                        name="version"
                        checked={selectedVersion === version}
                        onChange={() => setSelectedVersion(version)}
                        className="mr-2 h-4 w-4 text-indigo-600 focus:ring-indigo-500 border-gray-300"
                      />
                      <label htmlFor={`version-${version}`} className="text-gray-700">
                        {version}
                      </label>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* 期末真题 */}
          <div className="bg-white rounded-xl shadow-sm p-6 mb-6">
            <h3 className="text-lg font-medium text-gray-900 mb-3">
              期末真题
            </h3>
            <div className="space-y-3">
              {examGroups.length === 0 ? (
                <p className="text-sm text-gray-500 text-center py-4">暂无资料</p>
              ) : (
                examGroups.map((group) => (
                  <div key={group.id} className="border border-gray-200 rounded-lg p-3">
                    <div className="flex items-start">
                      <input
                        type="checkbox"
                        checked={selectedGroupIds.has(group.id)}
                        onChange={() => handleSelectGroup(group.id)}
                        className="mt-1 mr-3 h-4 w-4 text-indigo-600 focus:ring-indigo-500 border-gray-300 rounded"
                      />
                      <div className="flex-1">
                        <div className="flex items-center space-x-2">
                          <span className="font-medium text-gray-700">
                            {group.description || '无描述'}
                          </span>
                          <span
                            className={`px-2 py-0.5 text-xs rounded-full ${
                              group.reviewStatus === 'PENDING_FIRST_REVIEW'
                                ? 'bg-yellow-100 text-yellow-800'
                                : group.reviewStatus === 'FIRST_REVIEW_APPROVED'
                                ? 'bg-green-100 text-green-800'
                                : group.reviewStatus === 'PENDING_SECOND_REVIEW'
                                ? 'bg-blue-100 text-blue-800'
                                : group.reviewStatus === 'SECOND_REVIEW_APPROVED'
                                ? 'bg-green-100 text-green-800'
                                : 'bg-red-100 text-red-800'
                            }`}
                          >
                            {group.reviewStatus === 'PENDING_FIRST_REVIEW'
                              ? '待一审'
                              : group.reviewStatus === 'FIRST_REVIEW_APPROVED'
                              ? '一审通过'
                              : group.reviewStatus === 'PENDING_SECOND_REVIEW'
                              ? '待二审'
                              : group.reviewStatus === 'SECOND_REVIEW_APPROVED'
                              ? '二审通过'
                              : '已拒绝'}
                          </span>
                        </div>
                        <div className="text-sm text-gray-500 mt-1">
                          上传人：{group.user?.name || '未填写'} | 上传时间：{formatDate(group.createdAt)}
                        </div>
                        {group.firstReviewNote && (
                          <div className="text-sm text-gray-500 mt-1">
                            审核意见：{group.firstReviewNote}
                          </div>
                        )}
                        <div className="mt-2">
                          <div className="text-xs font-medium text-gray-700 mb-1">
                            包含文件：
                          </div>
                          <div className="space-y-1">
                            {group.materialFiles.map((file) => (
                              <a
                                key={file.id}
                                href={file.fileUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-xs text-indigo-600 hover:text-indigo-800 flex items-center"
                              >
                                <span className="mr-1">{getFileIcon(file.fileName)}</span>
                                <span className="truncate flex-1">{file.fileName}</span>
                                <span className="ml-2 text-gray-400">({formatFileSize(file.fileSize)})</span>
                              </a>
                            ))}
                          </div>
                        </div>
                        {selectedGroupIds.has(group.id) && (
                          <div className="mt-2">
                            <button
                              onClick={() => handleToggleExpand(group.id)}
                              className="text-xs text-indigo-600 hover:text-indigo-800"
                            >
                              {expandFiles[group.id] ? '收起文件' : '展开文件'}
                            </button>
                            {expandFiles[group.id] && (
                              <div className="mt-2 space-y-1">
                                {group.materialFiles.map((file) => (
                                  <div key={file.id} className="text-xs p-2 bg-gray-50 rounded">
                                    <div className="font-medium text-gray-700">{file.fileName}</div>
                                    <div className="text-gray-500">{formatFileSize(file.fileSize)}</div>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                      <div className="w-32">
                        <input
                          type="number"
                          value={groupAmounts[group.id] || ''}
                          onChange={(e) => {
                            const value = parseFloat(e.target.value) || 0
                            setGroupAmounts((prev) => ({
                              ...prev,
                              [group.id]: value,
                            }))
                          }}
                          disabled={!selectedGroupIds.has(group.id)}
                          placeholder="金额"
                          className={`w-full px-3 py-1 border rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/50 ${
                            selectedGroupIds.has(group.id)
                              ? 'border-indigo-300 bg-white'
                              : 'border-gray-200 bg-gray-50'
                          }`}
                        />
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* PPT */}
          <div className="bg-white rounded-xl shadow-sm p-6 mb-6">
            <h3 className="text-lg font-medium text-gray-900 mb-3">
              PPT
            </h3>
            <div className="space-y-3">
              {pptGroups.length === 0 ? (
                <p className="text-sm text-gray-500 text-center py-4">暂无资料</p>
              ) : (
                pptGroups.map((group) => (
                  <div key={group.id} className="border border-gray-200 rounded-lg p-3">
                    <div className="flex items-start">
                      <input
                        type="checkbox"
                        checked={selectedGroupIds.has(group.id)}
                        onChange={() => handleSelectGroup(group.id)}
                        className="mt-1 mr-3 h-4 w-4 text-indigo-600 focus:ring-indigo-500 border-gray-300 rounded"
                      />
                      <div className="flex-1">
                        <div className="flex items-center space-x-2">
                          <span className="font-medium text-gray-700">
                            {group.description || '无描述'}
                          </span>
                          <span
                            className={`px-2 py-0.5 text-xs rounded-full ${
                              group.reviewStatus === 'PENDING_FIRST_REVIEW'
                                ? 'bg-yellow-100 text-yellow-800'
                                : group.reviewStatus === 'FIRST_REVIEW_APPROVED'
                                ? 'bg-green-100 text-green-800'
                                : group.reviewStatus === 'PENDING_SECOND_REVIEW'
                                ? 'bg-blue-100 text-blue-800'
                                : group.reviewStatus === 'SECOND_REVIEW_APPROVED'
                                ? 'bg-green-100 text-green-800'
                                : 'bg-red-100 text-red-800'
                            }`}
                          >
                            {group.reviewStatus === 'PENDING_FIRST_REVIEW'
                              ? '待一审'
                              : group.reviewStatus === 'FIRST_REVIEW_APPROVED'
                              ? '一审通过'
                              : group.reviewStatus === 'PENDING_SECOND_REVIEW'
                              ? '待二审'
                              : group.reviewStatus === 'SECOND_REVIEW_APPROVED'
                              ? '二审通过'
                              : '已拒绝'}
                          </span>
                        </div>
                        <div className="text-sm text-gray-500 mt-1">
                          上传人：{group.user?.name || '未填写'} | 上传时间：{formatDate(group.createdAt)}
                        </div>
                        {group.firstReviewNote && (
                          <div className="text-sm text-gray-500 mt-1">
                            审核意见：{group.firstReviewNote}
                          </div>
                        )}
                        <div className="mt-2">
                          <div className="text-xs font-medium text-gray-700 mb-1">
                            包含文件：
                          </div>
                          <div className="space-y-1">
                            {group.materialFiles.map((file) => (
                              <a
                                key={file.id}
                                href={file.fileUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-xs text-indigo-600 hover:text-indigo-800 flex items-center"
                              >
                                <span className="mr-1">{getFileIcon(file.fileName)}</span>
                                <span className="truncate flex-1">{file.fileName}</span>
                                <span className="ml-2 text-gray-400">({formatFileSize(file.fileSize)})</span>
                              </a>
                            ))}
                          </div>
                        </div>
                      </div>
                      <div className="w-32">
                        <input
                          type="number"
                          value={groupAmounts[group.id] || ''}
                          onChange={(e) => {
                            const value = parseFloat(e.target.value) || 0
                            setGroupAmounts((prev) => ({
                              ...prev,
                              [group.id]: value,
                            }))
                          }}
                          disabled={!selectedGroupIds.has(group.id)}
                          placeholder="金额"
                          className={`w-full px-3 py-1 border rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/50 ${
                            selectedGroupIds.has(group.id)
                              ? 'border-indigo-300 bg-white'
                              : 'border-gray-200 bg-gray-50'
                          }`}
                        />
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* 其他资料 */}
          <div className="bg-white rounded-xl shadow-sm p-6 mb-6">
            <h3 className="text-lg font-medium text-gray-900 mb-3">
              其他资料
            </h3>
            <div className="space-y-3">
              {otherGroups.length === 0 ? (
                <p className="text-sm text-gray-500 text-center py-4">暂无资料</p>
              ) : (
                otherGroups.map((group) => (
                  <div key={group.id} className="border border-gray-200 rounded-lg p-3">
                    <div className="flex items-start">
                      <input
                        type="checkbox"
                        checked={selectedGroupIds.has(group.id)}
                        onChange={() => handleSelectGroup(group.id)}
                        className="mt-1 mr-3 h-4 w-4 text-indigo-600 focus:ring-indigo-500 border-gray-300 rounded"
                      />
                      <div className="flex-1">
                        <div className="flex items-center space-x-2">
                          <span className="font-medium text-gray-700">
                            {group.description || '无描述'}
                          </span>
                          <span
                            className={`px-2 py-0.5 text-xs rounded-full ${
                              group.reviewStatus === 'PENDING_FIRST_REVIEW'
                                ? 'bg-yellow-100 text-yellow-800'
                                : group.reviewStatus === 'FIRST_REVIEW_APPROVED'
                                ? 'bg-green-100 text-green-800'
                                : group.reviewStatus === 'PENDING_SECOND_REVIEW'
                                ? 'bg-blue-100 text-blue-800'
                                : group.reviewStatus === 'SECOND_REVIEW_APPROVED'
                                ? 'bg-green-100 text-green-800'
                                : 'bg-red-100 text-red-800'
                            }`}
                          >
                            {group.reviewStatus === 'PENDING_FIRST_REVIEW'
                              ? '待一审'
                              : group.reviewStatus === 'FIRST_REVIEW_APPROVED'
                              ? '一审通过'
                              : group.reviewStatus === 'PENDING_SECOND_REVIEW'
                              ? '待二审'
                              : group.reviewStatus === 'SECOND_REVIEW_APPROVED'
                              ? '二审通过'
                              : '已拒绝'}
                          </span>
                        </div>
                        <div className="text-sm text-gray-500 mt-1">
                          上传人：{group.user?.name || '未填写'} | 上传时间：{formatDate(group.createdAt)}
                        </div>
                        {group.firstReviewNote && (
                          <div className="text-sm text-gray-500 mt-1">
                            审核意见：{group.firstReviewNote}
                          </div>
                        )}
                        <div className="mt-2">
                          <div className="text-xs font-medium text-gray-700 mb-1">
                            包含文件：
                          </div>
                          <div className="space-y-1">
                            {group.materialFiles.map((file) => (
                              <a
                                key={file.id}
                                href={file.fileUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-xs text-indigo-600 hover:text-indigo-800 flex items-center"
                              >
                                <span className="mr-1">{getFileIcon(file.fileName)}</span>
                                <span className="truncate flex-1">{file.fileName}</span>
                                <span className="ml-2 text-gray-400">({formatFileSize(file.fileSize)})</span>
                              </a>
                            ))}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* 操作按钮 */}
          {allGroups.length > 0 && (
            <div className="flex justify-end gap-3 mt-6">
              <button
                onClick={() => router.push('/review/first/subjects')}
                className="px-6 py-3 border border-gray-300 rounded-md text-gray-700 hover:bg-gray-50"
                disabled={submitting}
              >
                关闭
              </button>
              <button
                onClick={handleSubmit}
                disabled={submitting || selectedGroupIds.size === 0}
                className="px-6 py-3 bg-indigo-600 text-white rounded-md hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {submitting ? '提交中...' : '课程已达标'}
              </button>
            </div>
          )}
        </div>
      </main>
    </div>
  )
}
