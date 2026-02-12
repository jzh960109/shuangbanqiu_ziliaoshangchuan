import { NextRequest } from 'next/server'
import { writeFile, mkdir } from 'fs/promises'
import { join } from 'path'
import { authenticateUser } from '@/lib/auth/middleware'
import { successResponse, errorResponse, ErrorCodes } from '@/lib/utils/response'

/**
 * POST /api/upload/file
 * 上传单个文件
 */
export async function POST(request: NextRequest) {
  try {
    // 验证用户身份
    const userId = authenticateUser(request)
    if (!userId) {
      return errorResponse(
        ErrorCodes.AUTH_UNAUTHORIZED,
        '请先登录',
        null,
        401
      )
    }

    const formData = await request.formData()
    const file = formData.get('file') as File

    if (!file) {
      return errorResponse(
        ErrorCodes.VALIDATION_ERROR,
        '请选择要上传的文件'
      )
    }

    // 验证文件大小（100MB）
    const MAX_SIZE = 100 * 1024 * 1024
    if (file.size > MAX_SIZE) {
      return errorResponse(
        ErrorCodes.FILE_SIZE_EXCEEDED,
        `文件大小不能超过 ${MAX_SIZE / 1024 / 1024}MB`
      )
    }

    // 验证文件类型
    const allowedTypes = [
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/vnd.ms-powerpoint',
      'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      'application/zip',
      'application/x-rar-compressed',
      'application/x-zip-compressed',
    ]

    const fileExt = '.' + file.name.split('.').pop()?.toLowerCase()
    const allowedExtensions = ['.pdf', '.doc', '.docx', '.ppt', '.pptx', '.zip', '.rar']

    if (!allowedExtensions.includes(fileExt)) {
      return errorResponse(
        ErrorCodes.VALIDATION_ERROR,
        `不支持的文件类型: ${fileExt}`
      )
    }

    // 创建上传目录
    const uploadDir = join(process.cwd(), 'public', 'uploads')
    try {
      await mkdir(uploadDir, { recursive: true })
    } catch (error) {
      // 目录已存在，忽略
    }

    // 生成唯一文件名
    const timestamp = Date.now()
    const randomStr = Math.random().toString(36).substring(2, 15)
    const fileName = `${timestamp}_${randomStr}_${file.name}`

    // 保存文件到本地
    const filePath = join(uploadDir, fileName)
    const bytes = await file.arrayBuffer()
    const buffer = Buffer.from(bytes)
    await writeFile(filePath, buffer)

    // 返回文件信息
    const fileUrl = `/uploads/${fileName}`

    return successResponse({
      fileName: file.name,
      fileUrl,
      fileSize: file.size,
    }, '文件上传成功')
  } catch (error) {
    console.error('文件上传失败：', error)
    return errorResponse(
      ErrorCodes.INTERNAL_SERVER_ERROR,
      '文件上传失败，请稍后重试'
    )
  }
}
