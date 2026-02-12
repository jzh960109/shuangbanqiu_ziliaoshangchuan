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
  firstReviewAmount: number | null
  firstReviewNote: string | null
  firstReviewedAt: string
  materialFiles: MaterialFile[]
  user: {
    id: string
    name: string | null
  }
  subject: {
    id: string
    name: string
  }
  school: {
    id: string
    name: string
  }
  createdAt: string
}

interface SubjectData {
  id: string
  name: string
  isCollectionComplete: boolean
  reviewStage: string
  textbookVersion: string | null
}

interface FormData {
  subject: SubjectData
  forms: MaterialGroup[]
}

export default function SecondReviewSubjectDetailPage() {
  const router = useRouter()
  const params = useParams()
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [formData, setFormData] = useState<FormData | null>(null)
  const [reviewer, setReviewer] = useState<any>(null)

  // 选中的资料组ID（用于多选）
  const [selectedGroupIds, setSelectedGroupIds] = useState<Set<string>>(new Set())

  // 每个资料组对应的金额
  const [groupAmounts, setGroupAmounts] = useState<Record<string, number>>({})

  // 每个资料组展开的状态
  const [expandFiles, setExpandFiles] = useState<Record<string, boolean>>({})

  // 是否在编辑版本号模式
  const [isEditingVersion, setIsEditingVersion] = useState(false)
  const [editingVersion, setEditingVersion] = useState('')

  // 科目是否已完成
  const isCompleted = formData?.subject.reviewStage === 'COMPLETED'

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

    fetchSubjectData()
  }, [router, params.schoolId, params.subjectId])

  const fetchSubjectData = async () => {
    try {
      const token = localStorage.getItem('token')
      const schoolId = params.schoolId
      const subjectId = params.subjectId

      const response = await fetch(
        `/api/review/second/subject/${subjectId}?schoolId=${schoolId}`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      )

      const data = await response.json()

      if (data.success) {
        setFormData(data.data)
        // 初始化金额
        const initialAmounts: Record<string, number> = {}
        data.data.forms.forEach((form: MaterialGroup) => {
          initialAmounts[form.id] = form.firstReviewAmount || 0
        })
        setGroupAmounts(initialAmounts)
      } else {
        alert(data.error.message)
        router.push(`/review/second/${schoolId}/subjects`)
      }
    } catch (error) {
      console.error('获取科目数据失败：', error)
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
      } else {
        newSet.add(groupId)
      }
      return newSet
    })
  }

  const handleStartEditVersion = () => {
    setIsEditingVersion(true)
    setEditingVersion(formData?.subject?.textbookVersion || '')
  }

  const handleSaveVersion = async () => {
    if (!editingVersion.trim()) {
      alert('请输入版本号')
      return
    }

    setSubmitting(true)

    try {
      const token = localStorage.getItem('token')
      const schoolId = params.schoolId
      const subjectId = params.subjectId

      const response = await fetch(`/api/review/second/subject/${subjectId}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          schoolId,
          action: 'UPDATE_VERSION',
          textbookVersion: editingVersion,
        }),
      })

      const data = await response.json()

      if (data.success) {
        alert('版本号已更新')
        setIsEditingVersion(false)
        // 刷新数据
        fetchSubjectData()
      } else {
        alert(data.error.message || '更新失败')
      }
    } catch (error) {
      console.error('更新版本号失败：', error)
      alert('操作失败，请稍后重试')
    } finally {
      setSubmitting(false)
    }
  }

  const handleSubmit = async () => {
    if (selectedGroupIds.size === 0) {
      alert('请至少选择一个资料')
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
      const schoolId = params.schoolId
      const subjectId = params.subjectId

      // 构建请求体
      const updates = Array.from(selectedGroupIds).map((groupId) => ({
        materialGroupId: groupId,
        firstReviewAmount: groupAmounts[groupId],
      }))

      const response = await fetch(`/api/review/second/subject/${subjectId}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          schoolId,
          action: 'CONFIRM',
          updates,
        }),
      })

      const data = await response.json()

      if (data.success) {
        alert(`已成功确认 ${selectedGroupIds.size} 个资料`)
        // 刷新数据
        fetchSubjectData()
      } else {
        alert(data.error.message || '操作失败')
      }
    } catch (error) {
      console.error('确认失败：', error)
      alert('操作失败，请稍后重试')
    } finally {
      setSubmitting(false)
    }
  }

  const handleReject = async () => {
    if (!confirm('确定要驳回此科目吗？驳回后所有资料将退回到一审端。')) {
      return
    }

    setSubmitting(true)

    try {
      const token = localStorage.getItem('token')
      const schoolId = params.schoolId
      const subjectId = params.subjectId

      const response = await fetch(`/api/review/second/subject/${subjectId}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          schoolId,
          action: 'REJECT',
        }),
      })

      const data = await response.json()

      if (data.success) {
        alert('科目已驳回，资料已退回到一审端')
        // 返回科目列表
        router.push(`/review/second/${schoolId}/subjects`)
      } else {
        alert(data.error.message || '操作失败')
      }
    } catch (error) {
      console.error('驳回失败：', error)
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
      EXAM: '真题',
      OTHER: '其他',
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
                href={`/review/second/${params.schoolId}/subjects`}
                className="text-indigo-600 hover:text-indigo-900"
              >
                ← 返回
              </Link>
              <h1 className="ml-4 text-xl font-semibold text-gray-900">
                {formData?.subject.name || ''} - 二审确认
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
          {formData && (
            <>
              {/* 课程名称和版本号 */}
              <div className="bg-white rounded-xl shadow-sm p-6 mb-6">
                <h3 className="text-lg font-medium text-gray-900 mb-4">
                  {formData.subject.name}
                </h3>
                <div className="flex items-center space-x-2 mb-4">
                  {isEditingVersion ? (
                    <>
                      <input
                        type="text"
                        value={editingVersion}
                        onChange={(e) => setEditingVersion(e.target.value)}
                        className="flex-1 px-3 py-2 border border-indigo-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        placeholder="输入版本号"
                      />
                      <button
                        onClick={handleSaveVersion}
                        disabled={submitting}
                        className="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 disabled:opacity-50"
                      >
                        {submitting ? '保存中...' : '保存'}
                      </button>
                    </>
                  ) : (
                    <>
                      <span className="text-sm text-gray-700">
                        版本号: {formData.subject.textbookVersion || '未设置'}
                      </span>
                      <button
                        onClick={handleStartEditVersion}
                        className="text-indigo-600 hover:text-indigo-800 ml-2"
                      >
                        编辑
                      </button>
                    </>
                  )}
                </div>
              </div>

              {/* 资料列表 */}
              {formData.forms.length === 0 ? (
                <div className="bg-white rounded-xl shadow-sm p-12 text-center">
                  <p className="text-gray-500">暂无已提交的资料</p>
                </div>
              ) : (
                <div className="space-y-6">
                  {/* 期末真题 */}
                  <div className="bg-white rounded-xl shadow-sm p-6">
                    <h4 className="text-lg font-medium text-gray-900 mb-3">
                      期末真题
                    </h4>
                    <div className="space-y-3">
                      {formData.forms
                        .filter((f) => f.type === 'EXAM')
                        .map((group) => (
                          <div
                            key={group.id}
                            className={`border rounded-lg p-4 transition-colors ${
                              selectedGroupIds.has(group.id)
                                ? 'border-indigo-300 bg-indigo-50'
                                : 'border-gray-200 hover:bg-gray-50'
                            }`}
                          >
                            <div className="flex items-start justify-between">
                              <div className="flex items-start flex-1">
                                <input
                                  type="checkbox"
                                  checked={selectedGroupIds.has(group.id)}
                                  onChange={() => handleSelectGroup(group.id)}
                                  disabled={isCompleted}
                                  className="mt-1 mr-3 h-4 w-4 text-indigo-600 focus:ring-indigo-500 border-gray-300 rounded disabled:opacity-50"
                                />
                                <div className="flex-1">
                                  <div className="flex items-center space-x-2 mb-2">
                                    <span
                                      className={`px-2 py-1 text-sm font-medium rounded-full ${getTypeColor(
                                        group.type
                                      )}`}
                                    >
                                      {getTypeName(group.type)}
                                    </span>
                                    <span className="text-sm font-medium text-gray-900">
                                      {group.description || '无描述'}
                                    </span>
                                  </div>
                                  <div className="text-sm text-gray-500 mb-2">
                                    提交者: {group.user?.name || '未填写'} ·{' '}
                                    {formatDate(group.createdAt)}
                                  </div>
                                  {group.firstReviewNote && (
                                    <div className="text-sm text-gray-500 mb-2">
                                      一审备注: {group.firstReviewNote}
                                    </div>
                                  )}
                                  {/* 文件列表 */}
                                  {group.materialFiles && group.materialFiles.length > 0 && (
                                    <div className="mt-2 space-y-1">
                                      {group.materialFiles.map((file) => (
                                        <a
                                          key={file.id}
                                          href={file.fileUrl}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          className="flex items-center text-sm text-indigo-600 hover:text-indigo-800 bg-gray-50 px-3 py-2 rounded"
                                        >
                                          <span className="mr-2">{getFileIcon(file.fileName)}</span>
                                          <span className="flex-1 truncate">{file.fileName}</span>
                                          <span className="text-gray-400 ml-2">
                                            {formatFileSize(file.fileSize)}
                                          </span>
                                        </a>
                                      ))}
                                    </div>
                                  )}
                                </div>
                              </div>
                              <div className="ml-4 flex items-center">
                                <span className="text-sm text-gray-600 mr-2">金额</span>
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
                                  disabled={isCompleted || !selectedGroupIds.has(group.id)}
                                  placeholder="金额"
                                  className={`w-32 px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 ${
                                    selectedGroupIds.has(group.id) && !isCompleted
                                      ? 'border-indigo-300 bg-white'
                                      : 'border-gray-200 bg-gray-50'
                                  } ${isCompleted ? 'opacity-60' : ''}`}
                                />
                              </div>
                            </div>
                          </div>
                        ))}
                    </div>
                  </div>

                  {/* PPT */}
                  <div className="bg-white rounded-xl shadow-sm p-6">
                    <h4 className="text-lg font-medium text-gray-900 mb-3">
                      PPT
                    </h4>
                    <div className="space-y-3">
                      {formData.forms
                        .filter((f) => f.type === 'PPT')
                        .map((group) => (
                          <div
                            key={group.id}
                            className={`border rounded-lg p-4 transition-colors ${
                              selectedGroupIds.has(group.id)
                                ? 'border-indigo-300 bg-indigo-50'
                                : 'border-gray-200 hover:bg-gray-50'
                            }`}
                          >
                            <div className="flex items-start justify-between">
                              <div className="flex items-start flex-1">
                                <input
                                  type="checkbox"
                                  checked={selectedGroupIds.has(group.id)}
                                  onChange={() => handleSelectGroup(group.id)}
                                  disabled={isCompleted}
                                  className="mt-1 mr-3 h-4 w-4 text-indigo-600 focus:ring-indigo-500 border-gray-300 rounded disabled:opacity-50"
                                />
                                <div className="flex-1">
                                  <div className="flex items-center space-x-2 mb-2">
                                    <span
                                      className={`px-2 py-1 text-sm font-medium rounded-full ${getTypeColor(
                                        group.type
                                      )}`}
                                    >
                                      {getTypeName(group.type)}
                                    </span>
                                    <span className="text-sm font-medium text-gray-900">
                                      {group.description || '无描述'}
                                    </span>
                                  </div>
                                  <div className="text-sm text-gray-500 mb-2">
                                    提交者: {group.user?.name || '未填写'} ·{' '}
                                    {formatDate(group.createdAt)}
                                  </div>
                                  {group.firstReviewNote && (
                                    <div className="text-sm text-gray-500 mb-2">
                                      一审备注: {group.firstReviewNote}
                                    </div>
                                  )}
                                  {/* 文件列表 */}
                                  {group.materialFiles && group.materialFiles.length > 0 && (
                                    <div className="mt-2 space-y-1">
                                      {group.materialFiles.map((file) => (
                                        <a
                                          key={file.id}
                                          href={file.fileUrl}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          className="flex items-center text-sm text-indigo-600 hover:text-indigo-800 bg-gray-50 px-3 py-2 rounded"
                                        >
                                          <span className="mr-2">{getFileIcon(file.fileName)}</span>
                                          <span className="flex-1 truncate">{file.fileName}</span>
                                          <span className="text-gray-400 ml-2">
                                            {formatFileSize(file.fileSize)}
                                          </span>
                                        </a>
                                      ))}
                                    </div>
                                  )}
                                </div>
                              </div>
                              <div className="ml-4 flex items-center">
                                <span className="text-sm text-gray-600 mr-2">金额</span>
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
                                  disabled={isCompleted || !selectedGroupIds.has(group.id)}
                                  placeholder="金额"
                                  className={`w-32 px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 ${
                                    selectedGroupIds.has(group.id) && !isCompleted
                                      ? 'border-indigo-300 bg-white'
                                      : 'border-gray-200 bg-gray-50'
                                  } ${isCompleted ? 'opacity-60' : ''}`}
                                />
                              </div>
                            </div>
                          </div>
                        ))}
                    </div>
                  </div>

                  {/* 其他资料 */}
                  <div className="bg-white rounded-xl shadow-sm p-6">
                    <h4 className="text-lg font-medium text-gray-900 mb-3">
                      其他资料
                    </h4>
                    <div className="space-y-3">
                      {formData.forms
                        .filter((f) => f.type === 'OTHER')
                        .map((group) => (
                          <div
                            key={group.id}
                            className={`border rounded-lg p-4 transition-colors ${
                              selectedGroupIds.has(group.id)
                                ? 'border-indigo-300 bg-indigo-50'
                                : 'border-gray-200 hover:bg-gray-50'
                            }`}
                          >
                            <div className="flex items-start">
                              <input
                                type="checkbox"
                                checked={selectedGroupIds.has(group.id)}
                                onChange={() => handleSelectGroup(group.id)}
                                className="mt-1 mr-3 h-4 w-4 text-indigo-600 focus:ring-indigo-500 border-gray-300 rounded"
                              />
                              <div className="flex-1">
                                <div className="flex items-center space-x-2 mb-2">
                                  <span
                                    className={`px-2 py-1 text-sm font-medium rounded-full ${getTypeColor(
                                      group.type
                                    )}`}
                                  >
                                    {getTypeName(group.type)}
                                  </span>
                                  <span className="text-sm font-medium text-gray-900">
                                    {group.description || '无描述'}
                                  </span>
                                </div>
                                <div className="text-sm text-gray-500 mb-2">
                                  提交者: {group.user?.name || '未填写'} ·{' '}
                                  {formatDate(group.createdAt)}
                                </div>
                                {group.firstReviewNote && (
                                  <div className="text-sm text-gray-500 mb-2">
                                    一审备注: {group.firstReviewNote}
                                  </div>
                                )}
                                {/* 文件列表 */}
                                {group.materialFiles && group.materialFiles.length > 0 && (
                                  <div className="mt-2 space-y-1">
                                    {group.materialFiles.map((file) => (
                                      <a
                                        key={file.id}
                                        href={file.fileUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="flex items-center text-sm text-indigo-600 hover:text-indigo-800 bg-gray-50 px-3 py-2 rounded"
                                      >
                                        <span className="mr-2">{getFileIcon(file.fileName)}</span>
                                        <span className="flex-1 truncate">{file.fileName}</span>
                                        <span className="text-gray-400 ml-2">
                                          {formatFileSize(file.fileSize)}
                                        </span>
                                      </a>
                                    ))}
                                  </div>
                                )}
                              </div>
                            </div>
                          </div>
                        ))}
                    </div>
                  </div>
                </div>
              )}

              {/* 操作按钮 */}
              <div className="flex justify-end gap-3 mt-6">
                <button
                  onClick={() => router.push(`/review/second/${params.schoolId}/subjects`)}
                  className="px-6 py-3 border border-gray-300 rounded-md text-gray-700 hover:bg-gray-50"
                  disabled={submitting}
                >
                  取消
                </button>
                {formData?.subject.reviewStage === 'COMPLETED' ? (
                  <div className="px-6 py-3 bg-green-100 text-green-800 rounded-md">
                    科目已完成
                  </div>
                ) : (
                  <>
                    <button
                      onClick={handleReject}
                      disabled={submitting}
                      className="px-6 py-3 border border-red-300 rounded-md text-red-700 hover:bg-red-50 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {submitting ? '处理中...' : '驳回科目'}
                    </button>
                    <button
                      onClick={handleSubmit}
                      disabled={submitting || selectedGroupIds.size === 0}
                      className="px-6 py-3 bg-green-600 text-white rounded-md hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {submitting ? '处理中...' : '确认通过'}
                    </button>
                  </>
                )}
              </div>
            </>
          )}
        </div>
      </main>
    </div>
  )
}
