import { NextRequest } from 'next/server'
import { prisma } from '@/lib/db/prisma'
import { authenticateSecondReviewer } from '@/lib/auth/middleware'
import { successResponse, errorResponse, ErrorCodes } from '@/lib/utils/response'
import { MaterialType } from '@prisma/client'

/**
 * GET /api/review/second/pending
 * 获取待确认列表（二审）
 */
export async function GET(request: NextRequest) {
  try {
    // 验证二审审核员身份
    const reviewerId = authenticateSecondReviewer(request)
    if (!reviewerId) {
      return errorResponse(
        ErrorCodes.AUTH_PERMISSION_DENIED,
        '只有二审审核员才能访问该接口',
        null,
        403
      )
    }

    // 获取查询参数
    const { searchParams } = request.nextUrl
    const page = parseInt(searchParams.get('page') || '1', 10)
    const pageSize = Math.min(parseInt(searchParams.get('pageSize') || '20', 10), 100)
    const subjectId = searchParams.get('subjectId') || undefined
    const type = searchParams.get('type') as MaterialType | null
    const schoolId = searchParams.get('schoolId')

    if (!schoolId) {
      return errorResponse(
        ErrorCodes.VALIDATION_ERROR,
        '请求参数验证失败',
        { schoolId: '学校 ID 不能为空' }
      )
    }

    // 检查学校是否存在
    const school = await prisma.school.findUnique({
      where: { id: schoolId },
    })

    if (!school) {
      return errorResponse(
        ErrorCodes.SCHOOL_NOT_FOUND,
        '指定的学校不存在'
      )
    }

    // 构建查询条件
    const where: any = {
      form: {
        schoolId,
      },
      reviewStatus: 'PENDING_SECOND_REVIEW',
    }

    if (subjectId) {
      where.subjectId = subjectId
    }

    if (type) {
      where.type = type
    }

    // 查询总数
    const total = await prisma.materialGroup.count({ where })

    // 查询资料组列表
    const materialGroups = await prisma.materialGroup.findMany({
      where,
      skip: (page - 1) * pageSize,
      take: pageSize,
      orderBy: {
        firstReviewedAt: 'desc',
      },
      include: {
        form: {
          select: {
            textbookEdition: true,
            user: {
              select: {
                id: true,
                name: true,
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
          },
        },
        firstReviewer: {
          select: {
            id: true,
            username: true,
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
      firstReviewAmount: mg.firstReviewAmount,
      firstReviewNote: mg.firstReviewNote,
      firstReviewedAt: mg.firstReviewedAt,
      form: {
        textbookEdition: mg.form.textbookEdition,
      },
      user: mg.form.user,
      school: mg.form.school,
      subject: mg.subject,
      firstReviewer: mg.firstReviewer,
      createdAt: mg.createdAt,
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
    console.error('获取待确认列表失败：', error)
    return errorResponse(
      ErrorCodes.INTERNAL_SERVER_ERROR,
      '服务器内部错误，请稍后重试'
    )
  }
}
