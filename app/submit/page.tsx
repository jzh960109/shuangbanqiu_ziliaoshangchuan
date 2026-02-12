'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'

interface Subject {
  id: string
  name: string
}

interface FileInput {
  files: File[]
  description: string
}

export default function SubmitPage() {
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [uploadProgress, setUploadProgress] = useState('')
  const [subjects, setSubjects] = useState<Subject[]>([])
  const [error, setError] = useState('')

  // 表单状态
  const [schoolId, setSchoolId] = useState('')
  const [subjectId, setSubjectId] = useState('')
  const [textbookEdition, setTextbookEdition] = useState('')

  // 三个上传区域
  const [pptData, setPptData] = useState<FileInput>({ files: [], description: '' })
  const [examData, setExamData] = useState<FileInput>({ files: [], description: '' })
  const [otherData, setOtherData] = useState<FileInput>({ files: [], description: '' })

  useEffect(() => {
    // 检查登录状态
    const token = localStorage.getItem('token')
    if (!token) {
      router.push('/login')
      return
    }

    // 获取用户信息
    const userData = localStorage.getItem('user')
    if (userData) {
      const user = JSON.parse(userData)
      setSchoolId(user.schoolId)
    }
  }, [router])

  // 当 schoolId 改变时获取学科列表
  useEffect(() => {
    if (schoolId) {
      fetchSubjects()
    }
  }, [schoolId])

  const fetchSubjects = async () => {
    setLoading(true)
    try {
      const response = await fetch(`/api/subjects?schoolId=${schoolId}`)
      const data = await response.json()

      if (data.success) {
        setSubjects(data.data.subjects)
      }
    } catch (error) {
      console.error('获取学科列表失败：', error)
    } finally {
      setLoading(false)
    }
  }

  // 处理文件选择
  const handleFileChange = (
    type: 'ppt' | 'exam' | 'other',
    files: FileList | null
  ) => {
    if (!files) return

    const fileArray = Array.from(files)

    switch (type) {
      case 'ppt':
        setPptData({ ...pptData, files: fileArray })
        break
      case 'exam':
        setExamData({ ...examData, files: fileArray })
        break
      case 'other':
        setOtherData({ ...otherData, files: fileArray })
        break
    }
  }

  // 处理描述变更
  const handleDescriptionChange = (
    type: 'ppt' | 'exam' | 'other',
    description: string
  ) => {
    switch (type) {
      case 'ppt':
        setPptData({ ...pptData, description })
        break
      case 'exam':
        setExamData({ ...examData, description })
        break
      case 'other':
        setOtherData({ ...otherData, description })
        break
    }
  }

  // 将 File 转换为 API 需要的格式
  const prepareFileData = async (file: File): Promise<{ fileName: string; fileUrl: string; fileSize: number }> => {
    // 上传文件到服务器
    const formData = new FormData()
    formData.append('file', file)

    const token = localStorage.getItem('token')
    const response = await fetch('/api/upload/file', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
      },
      body: formData,
    })

    const data = await response.json()

    if (!data.success) {
      throw new Error(data.error?.message || '文件上传失败')
    }

    return data.data
  }

  // 提交表单
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')

    // 验证至少有一个区域上传了文件
    const hasFiles =
      pptData.files.length > 0 ||
      examData.files.length > 0 ||
      otherData.files.length > 0

    if (!hasFiles) {
      setError('请至少上传一种类型的资料')
      return
    }

    if (!subjectId) {
      setError('请选择学科')
      return
    }

    // 验证已上传文件的区域都必须填写描述
    const hasDescription = (files: File[], description: string) => {
      if (files.length > 0 && !description.trim()) {
        return false
      }
      return true
    }

    if (!hasDescription(pptData.files, pptData.description) ||
        !hasDescription(examData.files, examData.description) ||
        !hasDescription(otherData.files, otherData.description)) {
      setError('所有上传资料的描述都为必填项')
      return
    }

    setSubmitting(true)
    setUploading(true)

    try {
      const token = localStorage.getItem('token')

      // 准备提交数据
      const submissions = []

      // 计算总文件数
      const totalFiles =
        pptData.files.length +
        examData.files.length +
        otherData.files.length

      let uploadedCount = 0

      // PPT
      if (pptData.files.length > 0) {
        setUploadProgress(`正在上传 PPT 课件...`)
        const files = await Promise.all(
          pptData.files.map(async (file) => {
            const result = await prepareFileData(file)
            uploadedCount++
            setUploadProgress(`正在上传文件 (${uploadedCount}/${totalFiles})...`)
            return result
          })
        )
        submissions.push({
          type: 'PPT',
          description: pptData.description,
          files,
        })
      }

      // 真题
      if (examData.files.length > 0) {
        setUploadProgress(`正在上传试卷真题...`)
        const files = await Promise.all(
          examData.files.map(async (file) => {
            const result = await prepareFileData(file)
            uploadedCount++
            setUploadProgress(`正在上传文件 (${uploadedCount}/${totalFiles})...`)
            return result
          })
        )
        submissions.push({
          type: 'EXAM',
          description: examData.description,
          files,
        })
      }

      // 其他
      if (otherData.files.length > 0) {
        setUploadProgress(`正在上传其他资料...`)
        const files = await Promise.all(
          otherData.files.map(async (file) => {
            const result = await prepareFileData(file)
            uploadedCount++
            setUploadProgress(`正在上传文件 (${uploadedCount}/${totalFiles})...`)
            return result
          })
        )
        submissions.push({
          type: 'OTHER',
          description: otherData.description,
          files,
        })
      }

      setUploadProgress('正在提交资料...')

      const response = await fetch('/api/materials/submit', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          schoolId,
          subjectId,
          textbookEdition: textbookEdition || undefined,
          submissions,
        }),
      })

      const data = await response.json()

      if (data.success) {
        alert(`提交成功！创建了 ${data.data.createdForms.length} 条审核记录`)
        router.push('/dashboard')
      } else {
        setError(data.error.message || '提交失败')
      }
    } catch (error: any) {
      console.error('提交失败：', error)
      setError(error.message || '提交失败，请稍后重试')
    } finally {
      setSubmitting(false)
      setUploading(false)
      setUploadProgress('')
    }
  }

  // 格式化文件大小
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
          <h2 className="text-2xl font-bold text-gray-900 mb-6">
            提交资料
          </h2>

          <form onSubmit={handleSubmit} className="space-y-6">
            {/* 学科选择 */}
            <div>
              <label className="block text-sm font-medium text-gray-700">
                学科 <span className="text-red-500">*</span>
              </label>
              <select
                required
                value={subjectId}
                onChange={(e) => setSubjectId(e.target.value)}
                className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
              >
                <option value="">选择学科</option>
                {subjects.map((subject) => (
                  <option key={subject.id} value={subject.id}>
                    {subject.name}
                  </option>
                ))}
              </select>
            </div>

            {/* 教材版号 */}
            <div>
              <label className="block text-sm font-medium text-gray-700">
                教材版号（选填）
              </label>
              <input
                type="text"
                value={textbookEdition}
                onChange={(e) => setTextbookEdition(e.target.value)}
                className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
                placeholder="例如：人教版 2024"
              />
            </div>

            {/* 真题上传区域 */}
            <div className="border rounded-lg p-4">
              <h3 className="text-lg font-medium text-gray-900 mb-3">真题资料</h3>
              <input
                type="file"
                multiple
                accept=".pdf,.doc,.docx,.zip,.rar"
                onChange={(e) => handleFileChange('exam', e.target.files)}
                className="block w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-md file:border-0 file:text-sm file:font-semibold file:bg-indigo-50 file:text-indigo-700 hover:file:bg-indigo-100"
              />
              {examData.files.length > 0 && (
                <div className="mt-2">
                  <p className="text-sm text-gray-600 mb-2">
                    已选择 {examData.files.length} 个文件：
                  </p>
                  <ul className="text-xs text-gray-500 space-y-1">
                    {examData.files.map((file, index) => (
                      <li key={index} className="flex items-center">
                        <span className="truncate flex-1">{file.name}</span>
                        <span className="ml-2 text-gray-400">({formatFileSize(file.size)})</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <input
                type="text"
                value={examData.description}
                onChange={(e) => handleDescriptionChange('exam', e.target.value)}
                className="mt-3 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
                placeholder="描述（必填）"
                required={examData.files.length > 0}
              />
            </div>

            {/* PPT 上传区域 */}
            <div className="border rounded-lg p-4">
              <h3 className="text-lg font-medium text-gray-900 mb-3">PPT 资料</h3>
              <input
                type="file"
                multiple
                accept=".ppt,.pptx,.pdf"
                onChange={(e) => handleFileChange('ppt', e.target.files)}
                className="block w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-md file:border-0 file:text-sm file:font-semibold file:bg-indigo-50 file:text-indigo-700 hover:file:bg-indigo-100"
              />
              {pptData.files.length > 0 && (
                <div className="mt-2">
                  <p className="text-sm text-gray-600 mb-2">
                    已选择 {pptData.files.length} 个文件：
                  </p>
                  <ul className="text-xs text-gray-500 space-y-1">
                    {pptData.files.map((file, index) => (
                      <li key={index} className="flex items-center">
                        <span className="truncate flex-1">{file.name}</span>
                        <span className="ml-2 text-gray-400">({formatFileSize(file.size)})</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <input
                type="text"
                value={pptData.description}
                onChange={(e) => handleDescriptionChange('ppt', e.target.value)}
                className="mt-3 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
                placeholder="描述（必填）"
                required={pptData.files.length > 0}
              />
            </div>

            {/* 其他资料上传区域 */}
            <div className="border rounded-lg p-4">
              <h3 className="text-lg font-medium text-gray-900 mb-3">其他资料</h3>
              <input
                type="file"
                multiple
                accept=".pdf,.doc,.docx,.zip,.rar,.ppt,.pptx"
                onChange={(e) => handleFileChange('other', e.target.files)}
                className="block w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-md file:border-0 file:text-sm file:font-semibold file:bg-indigo-50 file:text-indigo-700 hover:file:bg-indigo-100"
              />
              {otherData.files.length > 0 && (
                <div className="mt-2">
                  <p className="text-sm text-gray-600 mb-2">
                    已选择 {otherData.files.length} 个文件：
                  </p>
                  <ul className="text-xs text-gray-500 space-y-1">
                    {otherData.files.map((file, index) => (
                      <li key={index} className="flex items-center">
                        <span className="truncate flex-1">{file.name}</span>
                        <span className="ml-2 text-gray-400">({formatFileSize(file.size)})</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <input
                type="text"
                value={otherData.description}
                onChange={(e) => handleDescriptionChange('other', e.target.value)}
                className="mt-3 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
                placeholder="描述（必填）"
                required={otherData.files.length > 0}
              />
            </div>

            {error && (
              <div className="text-red-600 text-sm">{error}</div>
            )}

            {uploading && (
              <div className="bg-blue-50 border border-blue-200 rounded-md p-4">
                <div className="flex items-center">
                  <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-blue-600" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  <span className="text-sm font-medium text-blue-700">{uploadProgress}</span>
                </div>
              </div>
            )}

            <div className="flex justify-end space-x-4">
              <Link
                href="/dashboard"
                className="px-4 py-2 border border-gray-300 rounded-md text-gray-700 hover:bg-gray-50"
              >
                取消
              </Link>
              <button
                type="submit"
                disabled={submitting || uploading}
                className="px-4 py-2 bg-indigo-600 text-white rounded-md hover:bg-indigo-700 disabled:opacity-50"
              >
                {uploading ? uploadProgress : submitting ? '提交中...' : '提交'}
              </button>
            </div>
          </form>
        </div>
      </main>
    </div>
  )
}
