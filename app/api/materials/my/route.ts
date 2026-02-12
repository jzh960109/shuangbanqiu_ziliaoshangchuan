import { NextRequest } from 'next/server'
import { prisma } from '@/lib/db/prisma'
import { authenticateUser } from '@/lib/auth/middleware'
import { successResponse, errorResponse, ErrorCodes } from '@/lib/utils/response'
import { ReviewStatus, MaterialType } from '@prisma/client'

/**
 * GET /api/materials/my
 * 获取我的提交记录列表
 */
export async function GET(request: NextRequest) {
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

    // 获取查询参数
    const { searchParams } = request.nextUrl
    const page = parseInt(searchParams.get('page') || '1', 10)
    const pageSize = Math.min(parseInt(searchParams.get('pageSize') || '20', 10), 100)
    const type = searchParams.get('type') as MaterialType | null
    const status = searchParams.get('status') as ReviewStatus | null
    const subjectId = searchParams.get('subjectId') || undefined

    // 构建查询条件
    const where: any = {
      form: {
        userId,
      },
    }

    if (type) {
      where.type = type
    }

    if (status) {
      where.reviewStatus = status
    }

    if (subjectId) {
      where.subjectId = subjectId
    }

    // 查询总数
    const total = await prisma.materialGroup.count({ where })

    // 查询资料组列表
    const materialGroups = await prisma.materialGroup.findMany({
      where,
      skip: (page - 1) * pageSize,
      take: pageSize,
      orderBy: [
        { reviewStatus: 'asc' }, // 待审核的排在前面
        { createdAt: 'desc' },
      ],
      include: {
        subject: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    })

    const totalPages = Math.ceil(total / pageSize)

    // 转换为响应格式
    const materials = materialGroups.map((mg) => ({
      id: mg.id,
      type: mg.type,
      description: mg.description,
      fileCount: mg.fileCount,
      reviewStatus: mg.reviewStatus,
      subject: mg.subject,
      createdAt: mg.createdAt,
      firstReviewAmount: mg.firstReviewAmount,
    }))

    return successResponse({
      materials,
      pagination: {
        page,
        pageSize,
        total,
        totalPages,
      },
    })
  } catch (error) {
    console.error('获取提交记录列表失败：', error)
    return errorResponse(
      ErrorCodes.INTERNAL_SERVER_ERROR,
      '服务器内部错误，请稍后重试'
    )
  }
}
