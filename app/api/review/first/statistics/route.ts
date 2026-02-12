import { NextRequest } from 'next/server'
import { prisma } from '@/lib/db/prisma'
import { authenticateFirstReviewer } from '@/lib/auth/middleware'
import { successResponse, errorResponse, ErrorCodes } from '@/lib/utils/response'

/**
 * GET /api/review/first/statistics
 * 按学科分组统计（一审）
 */
export async function GET(request: NextRequest) {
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

    // 获取查询参数
    const { searchParams } = request.nextUrl
    const subjectId = searchParams.get('subjectId')

    if (!subjectId) {
      return errorResponse(
        ErrorCodes.VALIDATION_ERROR,
        '请求参数验证失败',
        { subjectId: '学科 ID 不能为空' }
      )
    }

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

    // 统计该学科下的资料
    const materialGroups = await prisma.materialGroup.findMany({
      where: {
        subjectId,
        form: {
          schoolId: reviewer.schoolId,
        },
      },
    })

    // 计算统计数据
    const total = materialGroups.length
    const pptCount = materialGroups.filter((m) => m.type === 'PPT').length
    const examCount = materialGroups.filter((m) => m.type === 'EXAM').length
    const otherCount = materialGroups.filter((m) => m.type === 'OTHER').length
    const approvedCount = materialGroups.filter(
      (m) => m.reviewStatus === 'FIRST_REVIEW_APPROVED' || m.reviewStatus === 'PENDING_SECOND_REVIEW'
    ).length
    const pendingFirstCount = materialGroups.filter(
      (m) => m.reviewStatus === 'PENDING_FIRST_REVIEW'
    ).length
    const pendingSecondCount = materialGroups.filter(
      (m) => m.reviewStatus === 'PENDING_SECOND_REVIEW'
    ).length
    const rejectedCount = materialGroups.filter(
      (m) => m.reviewStatus === 'REJECTED'
    ).length

    // 计算已通过资料总额（一审通过或待二审的都算）
    const totalAmount = materialGroups
      .filter((m) => (m.reviewStatus === 'FIRST_REVIEW_APPROVED' || m.reviewStatus === 'PENDING_SECOND_REVIEW') && m.firstReviewAmount)
      .reduce((sum, m) => sum + Number(m.firstReviewAmount!), 0)

    return successResponse({
      subject: {
        id: subject.id,
        name: subject.name,
        isCollectionComplete: subject.isCollectionComplete,
      },
      statistics: {
        total,
        pptCount,
        examCount,
        otherCount,
        approvedCount,
        pendingFirstCount,
        pendingSecondCount,
        rejectedCount,
        totalAmount,
      },
    })
  } catch (error) {
    console.error('获取学科统计失败：', error)
    return errorResponse(
      ErrorCodes.INTERNAL_SERVER_ERROR,
      '服务器内部错误，请稍后重试'
    )
  }
}
