import { NextRequest } from 'next/server'
import { prisma } from '@/lib/db/prisma'
import { authenticateUser } from '@/lib/auth/middleware'
import { successResponse, errorResponse, ErrorCodes } from '@/lib/utils/response'

/**
 * GET /api/materials/:id
 * 获取提交记录详情
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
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

    const { id } = await params

    // 查询资料组详情
    const materialGroup = await prisma.materialGroup.findUnique({
      where: { id },
      include: {
        form: {
          include: {
            user: {
              select: {
                id: true,
                name: true,
                email: true,
              },
            },
            school: {
              select: {
                id: true,
                name: true,
              },
            },
          },
        },
        subject: {
          select: {
            id: true,
            name: true,
            isCollectionComplete: true,
          },
        },
        materialFiles: {
          orderBy: {
            uploadedAt: 'desc',
          },
        },
        firstReviewer: {
          select: {
            id: true,
            username: true,
          },
        },
        secondReviewer: {
          select: {
            id: true,
            username: true,
          },
        },
      },
    })

    if (!materialGroup) {
      return errorResponse(
        ErrorCodes.MATERIAL_NOT_FOUND,
        '指定的资料不存在',
        null,
        404
      )
    }

    // 验证权限：只能查看自己的资料
    if (materialGroup.form.userId !== userId) {
      return errorResponse(
        ErrorCodes.AUTH_PERMISSION_DENIED,
        '无权限访问该资料',
        null,
        403
      )
    }

    // 转换为响应格式
    const result = {
      id: materialGroup.id,
      type: materialGroup.type,
      description: materialGroup.description,
      fileCount: materialGroup.fileCount,
      reviewStatus: materialGroup.reviewStatus,
      firstReviewAmount: materialGroup.firstReviewAmount,
      firstReviewNote: materialGroup.firstReviewNote,
      firstReviewedAt: materialGroup.firstReviewedAt,
      secondReviewConfirmedAt: materialGroup.secondReviewConfirmedAt,
      form: {
        id: materialGroup.form.id,
        textbookEdition: materialGroup.form.textbookEdition,
        createdAt: materialGroup.form.createdAt,
      },
      user: materialGroup.form.user,
      school: materialGroup.form.school,
      subject: materialGroup.subject,
      firstReviewer: materialGroup.firstReviewer,
      secondReviewer: materialGroup.secondReviewer,
      files: materialGroup.materialFiles.map((file) => ({
        id: file.id,
        fileName: file.fileName,
        fileUrl: file.fileUrl,
        fileSize: file.fileSize,
        uploadedAt: file.uploadedAt,
      })),
      createdAt: materialGroup.createdAt,
    }

    return successResponse(result)
  } catch (error) {
    console.error('获取提交记录详情失败：', error)
    return errorResponse(
      ErrorCodes.INTERNAL_SERVER_ERROR,
      '服务器内部错误，请稍后重试'
    )
  }
}
