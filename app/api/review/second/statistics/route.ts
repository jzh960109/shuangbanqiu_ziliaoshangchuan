import { NextRequest } from 'next/server'
import { prisma } from '@/lib/db/prisma'
import { authenticateSecondReviewer } from '@/lib/auth/middleware'
import { successResponse, errorResponse, ErrorCodes } from '@/lib/utils/response'

/**
 * GET /api/review/second/statistics
 * 按学校统计（二审）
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
    const schoolId = searchParams.get('schoolId')
    const subjectId = searchParams.get('subjectId') || undefined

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
    }

    if (subjectId) {
      where.subjectId = subjectId
    }

    // 查询所有资料组
    const materialGroups = await prisma.materialGroup.findMany({
      where,
      include: {
        subject: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    })

    // 计算统计数据
    const total = materialGroups.length
    const pptCount = materialGroups.filter((m) => m.type === 'PPT').length
    const examCount = materialGroups.filter((m) => m.type === 'EXAM').length
    const otherCount = materialGroups.filter((m) => m.type === 'OTHER').length
    const approvedCount = materialGroups.filter(
      (m) => m.reviewStatus === 'SECOND_REVIEW_APPROVED'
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

    // 计算已通过资料总额（只有状态为 SECOND_REVIEW_APPROVED 的才算）
    const totalAmount = materialGroups
      .filter((m) => m.reviewStatus === 'SECOND_REVIEW_APPROVED' && m.firstReviewAmount)
      .reduce((sum, m) => sum + Number(m.firstReviewAmount!), 0)

    // 按学科分组统计
    const subjectStatsMap = new Map<
      string,
      {
        subjectId: string
        subjectName: string
        total: number
        approvedCount: number
        totalAmount: number
      }
    >()

    materialGroups.forEach((mg) => {
      if (!subjectStatsMap.has(mg.subjectId)) {
        subjectStatsMap.set(mg.subjectId, {
          subjectId: mg.subjectId,
          subjectName: mg.subject.name,
          total: 0,
          approvedCount: 0,
          totalAmount: 0,
        })
      }
      const stat = subjectStatsMap.get(mg.subjectId)!
      stat.total++
      if (mg.reviewStatus === 'SECOND_REVIEW_APPROVED') {
        stat.approvedCount++
        if (mg.firstReviewAmount) {
          stat.totalAmount += Number(mg.firstReviewAmount)
        }
      }
    })

    const subjectStatistics = Array.from(subjectStatsMap.values()).map(
      (stat) => ({
        subjectId: stat.subjectId,
        subjectName: stat.subjectName,
        total: stat.total,
        approvedCount: stat.approvedCount,
        totalAmount: stat.totalAmount,
      })
    )

    return successResponse({
      school: {
        id: school.id,
        name: school.name,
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
      subjectStatistics,
    })
  } catch (error) {
    console.error('获取学校统计失败：', error)
    return errorResponse(
      ErrorCodes.INTERNAL_SERVER_ERROR,
      '服务器内部错误，请稍后重试'
    )
  }
}
