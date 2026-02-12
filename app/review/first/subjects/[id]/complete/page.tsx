'use client'

import { useEffect, useState } from 'react'
import { useRouter, useParams } from 'next/navigation'
import Link from 'next/link'

interface MaterialItem {
  id: string
  type: string
  description: string
  fileCount: number
  user: {
    name: string | null
  }
  form: {
    textbookEdition: string | null
  }
}

interface SubjectData {
  id: string
  name: string
  isCollectionComplete: boolean
}

export default function SubjectCompletePage() {
  const router = useRouter()
  const params = useParams()
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [subject, setSubject] = useState<SubjectData | null>(null)
  const [materials, setMaterials] = useState<MaterialItem[]>([])
  const [amounts, setAmounts] = useState<Record<string, number>>({})
  const [isComplete, setIsComplete] = useState(false)

  useEffect(() => {
    // 检查登录状态
    const token = localStorage.getItem('token')
    if (!token) {
      router.push('/review/login')
      return
    }

    fetchData()
  }, [router, params.id])

  const fetchData = async () => {
    try {
      const token = localStorage.getItem('token')
      const response = await fetch(
        `/api/review/first/subject/${params.id}/materials`,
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
        setIsComplete(data.data.subject.isCollectionComplete)

        // 初始化金额
        const initialAmounts: Record<string, number> = {}
        data.data.materials.forEach((m: MaterialItem) => {
          initialAmounts[m.id] = 0
        })
        setAmounts(initialAmounts)
      } else {
        alert(data.error.message)
        router.push('/review/first/subjects')
      }
    } catch (error) {
      console.error('获取资料列表失败：', error)
    } finally {
      setLoading(false)
    }
  }

  const handleAmountChange = (materialId: string, value: string) => {
    const amount = parseFloat(value) || 0
    setAmounts({ ...amounts, [materialId]: amount })
  }

  const handleSubmit = async () => {
    // 验证所有资料组都已设置金额
    const unfilledItems = materials.filter((m) => !amounts[m.id] || amounts[m.id] <= 0)
    if (unfilledItems.length > 0) {
      alert('请为所有资料组设置金额')
      return
    }

    setSubmitting(true)

    try {
      const token = localStorage.getItem('token')
      const response = await fetch(
        `/api/review/first/subject/${params.id}/complete`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            isCollectionComplete: isComplete,
            amounts: materials.map((m) => ({
              materialGroupId: m.id,
              firstReviewAmount: amounts[m.id],
            })),
          }),
        }
      )

      const data = await response.json()

      if (data.success) {
        alert(`已成功设置 ${materials.length} 个资料组的金额，总额：¥${data.data.totalAmount.toFixed(2)}`)
        router.push(`/review/first/subjects/${params.id}`)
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

  const getTypeText = (type: string) => {
    const typeMap: Record<string, string> = {
      PPT: 'PPT',
      EXAM: '真题',
      OTHER: '其他',
    }
    return typeMap[type] || type
  }

  const getTypeColor = (type: string) => {
    const colorMap: Record<string, string> = {
      PPT: 'bg-purple-100 text-purple-800',
      EXAM: 'bg-orange-100 text-orange-800',
      OTHER: 'bg-gray-100 text-gray-800',
    }
    return colorMap[type] || 'bg-gray-100 text-gray-800'
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-gray-600">加载中...</div>
      </div>
    )
  }

  if (!subject) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-gray-600">学科不存在</div>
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
                href={`/review/first/subjects/${params.id}`}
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
            {subject.name} - 设置金额
          </h2>

          {/* 说明 */}
          <div className="bg-blue-50 border-l-4 border-blue-400 p-4 mb-6">
            <div className="flex">
              <div className="flex-shrink-0">
                <svg
                  className="h-5 w-5 text-blue-400"
                  viewBox="0 0 20 20"
                  fill="currentColor"
                >
                  <path
                    fillRule="evenodd"
                    d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z"
                    clipRule="evenodd"
                  />
                </svg>
              </div>
              <div className="ml-3">
                <p className="text-sm text-blue-700">
                  为所有已通过一审的资料组设置定价（单位：元）
                </p>
              </div>
            </div>
          </div>

          {/* 资料列表 */}
          {materials.length === 0 ? (
            <div className="text-center py-12 bg-white rounded-lg shadow">
              <p className="text-gray-500">暂无需设置金额的资料</p>
            </div>
          ) : (
            <div className="bg-white shadow overflow-hidden sm:rounded-lg mb-6">
              <ul className="divide-y divide-gray-200">
                {materials.map((item) => (
                  <li key={item.id} className="px-4 py-4 sm:px-6">
                    <div className="flex items-center justify-between">
                      <div className="flex-1">
                        <div className="flex items-center space-x-2 mb-1">
                          <span
                            className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${getTypeColor(
                              item.type
                            )}`}
                          >
                            {getTypeText(item.type)}
                          </span>
                          <p className="text-sm text-gray-500">
                            {item.fileCount} 个文件
                          </p>
                        </div>
                        <p className="text-sm text-gray-900">
                          {item.description || '无描述'}
                        </p>
                        <p className="mt-1 text-xs text-gray-500">
                          提交者: {item.user.name || '未填写'}
                          {item.form.textbookEdition &&
                            ` · ${item.form.textbookEdition}`}
                        </p>
                      </div>
                      <div className="ml-4">
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          max="99999.99"
                          value={amounts[item.id] || ''}
                          onChange={(e) => handleAmountChange(item.id, e.target.value)}
                          className="w-32 px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
                          placeholder="金额"
                        />
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* 达标标记 */}
          <div className="bg-white shadow sm:rounded-lg p-6 mb-6">
            <h3 className="text-lg font-medium text-gray-900 mb-4">
              收集达标标记
            </h3>
            <div className="flex items-center">
              <input
                id="isComplete"
                type="checkbox"
                checked={isComplete}
                onChange={(e) => setIsComplete(e.target.checked)}
                className="h-4 w-4 text-indigo-600 focus:ring-indigo-500 border-gray-300 rounded"
              />
              <label
                htmlFor="isComplete"
                className="ml-2 block text-sm text-gray-900"
              >
                该学科资料收集已达标
              </label>
            </div>
          </div>

          {/* 提交按钮 */}
          {materials.length > 0 && (
            <div className="flex justify-end space-x-4">
              <button
                onClick={handleSubmit}
                disabled={submitting}
                className="px-6 py-3 bg-indigo-600 text-white rounded-md hover:bg-indigo-700 disabled:opacity-50"
              >
                {submitting ? '提交中...' : '提交'}
              </button>
            </div>
          )}
        </div>
      </main>
    </div>
  )
}
