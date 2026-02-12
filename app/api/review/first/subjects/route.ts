import { NextRequest } from 'next/server'
import { prisma } from '@/lib/db/prisma'
import { authenticateFirstReviewer } from '@/lib/auth/middleware'
import { successResponse, errorResponse, ErrorCodes } from '@/lib/utils/response'
import { SubjectReviewStage } from '@prisma/client'

/**
 * GET /api/review/first/subjects
 * 获取科目列表（一审）- 显示统计信息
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

    // 查询该学校的所有科目及其资料统计（只显示未开始的科目）
    const subjects = await prisma.subject.findMany({
      where: {
        schoolId: reviewer.schoolId,
        reviewStage: SubjectReviewStage.NOT_STARTED, // 只显示未开始的科目
      },
      orderBy: { name: 'asc' },
    })

    // 获取每个科目的统计信息
    const subjectList = await Promise.all(
      subjects.map(async (subject) => {
        // 查询该科目的所有资料
        const materialGroups = await prisma.materialGroup.findMany({
          where: {
            subjectId: subject.id,
            form: {
              schoolId: reviewer.schoolId,
            },
          },
          select: {
            type: true,
            reviewStatus: true,
            createdAt: true,
          },
        })

        // 统计各类型和状态的数量
        const pptCount = materialGroups.filter((m) => m.type === 'PPT').length
        const examCount = materialGroups.filter((m) => m.type === 'EXAM').length
        const otherCount = materialGroups.filter((m) => m.type === 'OTHER').length

        const pendingFirstCount = materialGroups.filter(
          (m) => m.reviewStatus === 'PENDING_FIRST_REVIEW'
        ).length
        const approvedCount = materialGroups.filter(
          (m) => m.reviewStatus === 'FIRST_REVIEW_APPROVED' || m.reviewStatus === 'PENDING_SECOND_REVIEW'
        ).length
        const pendingSecondCount = materialGroups.filter(
          (m) => m.reviewStatus === 'PENDING_SECOND_REVIEW'
        ).length

        // 最近上传时间
        const lastUploadTime =
          materialGroups.length > 0
            ? new Date(
                Math.max(...materialGroups.map((m) => new Date(m.createdAt).getTime()))
              )
            : null

        // 检查是否有已定价的资料（曾提交过二审）
        const hasPricedMaterials = await prisma.materialGroup.findFirst({
          where: {
            subjectId: subject.id,
            form: { schoolId: reviewer.schoolId },
            firstReviewAmount: { not: null },
          },
          select: { id: true },
        })

        return {
          id: subject.id,
          name: subject.name,
          pptCount,
          examCount,
          otherCount,
          pendingFirstCount,
          approvedCount,
          pendingSecondCount,
          lastUploadTime,
          isCollectionComplete: subject.isCollectionComplete,
          reviewStage: subject.reviewStage,
          hasPricedMaterials: !!hasPricedMaterials,
        }
      })
    )

    return successResponse({
      subjects: subjectList,
    })
  } catch (error) {
    console.error('获取科目列表失败：', error)
    return errorResponse(
      ErrorCodes.INTERNAL_SERVER_ERROR,
      '服务器内部错误，请稍后重试'
    )
  }
}
