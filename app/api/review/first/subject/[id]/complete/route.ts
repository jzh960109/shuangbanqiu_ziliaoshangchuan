import { NextRequest } from 'next/server'
import { prisma } from '@/lib/db/prisma'
import { authenticateFirstReviewer } from '@/lib/auth/middleware'
import { successResponse, errorResponse, ErrorCodes } from '@/lib/utils/response'
import { ReviewStatus, SubjectReviewStage } from '@prisma/client'

/**
 * POST /api/review/first/subject/:id/complete
 * 确认学科收集完成（批量设置金额）
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    // 验证一审审核员身份
    const reviewerId = authenticateFirstReviewer(request)
    if (!reviewerId) {
      return errorResponse(
        ErrorCodes.AUTH_PERMISSION_DENIED,
        '只有一审审核员才能执行该操作',
        null,
        403
      )
    }

    const { id: subjectId } = await params

    // 解析请求体
    const body = await request.json()
    const { isCollectionComplete, textbookVersion, updates } = body

    if (typeof isCollectionComplete !== 'boolean') {
      return errorResponse(
        ErrorCodes.VALIDATION_ERROR,
        '请求参数验证失败',
        { isCollectionComplete: '必须提供是否收集达标的标记' }
      )
    }

    if (!updates || !Array.isArray(updates) || updates.length === 0) {
      return errorResponse(
        ErrorCodes.VALIDATION_ERROR,
        '请求参数验证失败',
        { updates: '至少需要提供一个资料组的金额' }
      )
    }

    if (isCollectionComplete && !textbookVersion) {
      return errorResponse(
        ErrorCodes.VALIDATION_ERROR,
        '请求参数验证失败',
        { textbookVersion: '标记达标时必须选择教材版本号' }
      )
    }

    const amounts = updates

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

    // 批量更新资料组金额和状态
    const updatePromises = amounts.map((item: any) => {
      return prisma.materialGroup.updateMany({
        where: {
          id: item.materialGroupId,
          subjectId,
          form: {
            schoolId: reviewer.schoolId,
          },
          reviewStatus: { in: ['FIRST_REVIEW_APPROVED', 'PENDING_SECOND_REVIEW'] },
        },
        data: {
          firstReviewAmount: item.firstReviewAmount,
          reviewStatus: ReviewStatus.PENDING_SECOND_REVIEW,
        },
      })
    })

    await Promise.all(updatePromises)

    // 查询更新后的资料信息
    const updatedMaterials = await prisma.materialGroup.findMany({
      where: {
        id: { in: amounts.map((a: any) => a.materialGroupId) },
      },
      select: {
        id: true,
        firstReviewAmount: true,
      },
    })

    // 更新学科收集完成状态和审核阶段
    await prisma.subject.update({
      where: { id: subjectId },
      data: {
        isCollectionComplete,
        reviewStage: isCollectionComplete ? SubjectReviewStage.PENDING_SECOND_REVIEW : SubjectReviewStage.NOT_STARTED,
      },
    })

    // 计算总金额
    const totalAmount = amounts.reduce(
      (sum: number, item: any) => sum + item.firstReviewAmount,
      0
    )

    return successResponse(
      {
        subject: {
          id: subject.id,
          name: subject.name,
          isCollectionComplete,
        },
        updatedMaterials: updatedMaterials.map((m) => ({
          id: m.id,
          firstReviewAmount: m.firstReviewAmount,
        })),
        totalAmount,
      },
      `已成功设置 ${updatedMaterials.length} 个资料组的金额，学科收集${isCollectionComplete ? '完成' : '未完成'}`
    )
  } catch (error) {
    console.error('确认学科收集完成失败：', error)
    return errorResponse(
      ErrorCodes.INTERNAL_SERVER_ERROR,
      '服务器内部错误，请稍后重试'
    )
  }
}
