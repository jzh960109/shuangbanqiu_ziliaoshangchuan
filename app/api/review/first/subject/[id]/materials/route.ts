import { NextRequest } from 'next/server'
import { prisma } from '@/lib/db/prisma'
import { authenticateFirstReviewer } from '@/lib/auth/middleware'
import { successResponse, errorResponse, ErrorCodes } from '@/lib/utils/response'
import { ReviewStatus } from '@prisma/client'

/**
 * GET /api/review/first/subject/:id/materials
 * 获取待定价的资料组列表（收集完成界面）
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    // 验证一审审核员身份
    const reviewerId = authenticateFirstReviewer(request)
    if (!reviewerId) {
      return errorResponse(
        ErrorCodes.AUTH_PERMISSION_DENIED,
        '只有一审审核员才能访问该接口',
        null,
        403
      )
    }

    const { id: subjectId } = await params

    // 获取审核员所属学校
    const reviewer = await prisma.reviewer.findUnique({
      where: { id: reviewerId },
      select: { schoolId: true },
    })

    if (!reviewer || !reviewer.schoolId) {
      return errorResponse(
        ErrorCodes.AUTH_PERMISSION_DENIED,
        '审核员信息异常',
        null,
        403
      )
    }

    // 检查学科是否存在
    const subject = await prisma.subject.findUnique({
      where: { id: subjectId },
    })

    if (!subject) {
      return errorResponse(
        ErrorCodes.SUBJECT_NOT_FOUND,
        '指定的学科不存在'
      )
    }

    // 查询待定价的资料组（状态为 PENDING_SECOND_REVIEW 且未设置金额的）
    const materialGroups = await prisma.materialGroup.findMany({
      where: {
        subjectId,
        form: {
          schoolId: reviewer.schoolId,
        },
        reviewStatus: ReviewStatus.PENDING_SECOND_REVIEW,
        firstReviewAmount: null,
      },
      orderBy: {
        firstReviewedAt: 'desc',
      },
      include: {
        form: {
          select: {
            user: {
              select: {
                id: true,
                name: true,
              },
            },
            textbookEdition: true,
          },
        },
      },
    })

    const total = materialGroups.length

    // 转换为响应格式
    const materials = materialGroups.map((mg) => ({
      id: mg.id,
      type: mg.type,
      description: mg.description,
      fileCount: mg.fileCount,
      reviewStatus: mg.reviewStatus,
      firstReviewAmount: mg.firstReviewAmount,
      firstReviewedAt: mg.firstReviewedAt,
      user: mg.form.user,
      form: {
        textbookEdition: mg.form.textbookEdition,
      },
    }))

    return successResponse({
      subject: {
        id: subject.id,
        name: subject.name,
        isCollectionComplete: subject.isCollectionComplete,
      },
      materials,
      total,
    })
  } catch (error) {
    console.error('获取待定价资料组列表失败：', error)
    return errorResponse(
      ErrorCodes.INTERNAL_SERVER_ERROR,
      '服务器内部错误，请稍后重试'
    )
  }
}
