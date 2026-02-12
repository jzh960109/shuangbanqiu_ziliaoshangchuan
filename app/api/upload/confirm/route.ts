import { NextRequest } from 'next/server'
import { authenticateUser } from '@/lib/auth/middleware'
import { successResponse, errorResponse, ErrorCodes } from '@/lib/utils/response'

/**
 * POST /api/upload/confirm
 * 确认文件上传完成
 * 暂时简化实现，直接返回文件信息
 * 实际生产环境应集成 OSS/CDN
 */
export async function POST(request: NextRequest) {
  try {
    // 验证用户身份
    const userId = authenticateUser(request)
    if (!userId) {
      return errorResponse(
        ErrorCodes.AUTH_TOKEN_INVALID,
        'Token 无效，请重新登录',
        null,
        401
      )
    }

    // 解析请求体
    const body = await request.json()
    const { files } = body

    // 验证文件列表
    if (!files || !Array.isArray(files) || files.length === 0) {
      return errorResponse(
        ErrorCodes.VALIDATION_ERROR,
        '至少需要上传 1 个文件'
      )
    }

    if (files.length > 10) {
      return errorResponse(
        ErrorCodes.VALIDATION_ERROR,
        '最多上传 10 个文件'
      )
    }

    // 验证每个文件
    for (const file of files) {
      if (!file.fileName || !file.fileUrl || !file.fileSize) {
        return errorResponse(
          ErrorCodes.VALIDATION_ERROR,
          '文件信息不完整'
        )
      }

      if (file.fileSize > 104857600) {
        return errorResponse(
          ErrorCodes.FILE_SIZE_EXCEEDED,
          '文件大小超过限制',
          {
            fileName: file.fileName,
            fileSize: file.fileSize,
            maxSize: 104857600,
            message: '文件大小不能超过 100MB',
          }
        )
      }
    }

    // 生成文件 ID（实际应该在上传时生成）
    const fileIds = files.map(() => `file_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`)

    return successResponse(
      {
        fileIds,
        files: files.map((file, index) => ({
          ...file,
          id: fileIds[index],
        })),
        message: '文件已确认，可以提交资料',
      },
      '文件已确认'
    )
  } catch (error) {
    console.error('确认文件上传失败：', error)
    return errorResponse(
      ErrorCodes.INTERNAL_SERVER_ERROR,
      '服务器内部错误，请稍后重试'
    )
  }
}
