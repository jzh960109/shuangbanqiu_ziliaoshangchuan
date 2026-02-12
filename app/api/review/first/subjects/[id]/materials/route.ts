import { NextRequest } from 'next/server'
import { prisma } from '@/lib/db/prisma'
import { authenticateFirstReviewer } from '@/lib/auth/middleware'
import { successResponse, errorResponse, ErrorCodes } from '@/lib/utils/response'

/**
 * GET /api/review/first/subjects/:id/materials
 * 获取科目下已通过但未定价的资料（用于批量定价）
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

    // 验证科目存在
    const subject = await prisma.subject.findUnique({
      where: { id: subjectId },
    })

    if (!subject) {
      return errorResponse(
        ErrorCodes.SUBJECT_NOT_FOUND,
        '指定的科目不存在'
      )
    }

    // 查询已通过但未定价的资料
    const materialGroups = await prisma.materialGroup.findMany({
      where: {
        subjectId,
        form: {
          schoolId: reviewer.schoolId,
        },
        reviewStatus: { in: ['FIRST_REVIEW_APPROVED', 'PENDING_SECOND_REVIEW'] },
        firstReviewAmount: null,
      },
      orderBy: {
        createdAt: 'desc',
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
          },
        },
        materialFiles: {
          select: {
            fileName: true,
            fileSize: true,
          },
        },
      },
    })

    // 转换为响应格式
    const materials = materialGroups.map((mg) => ({
      id: mg.id,
      type: mg.type,
      description: mg.description,
      fileCount: mg.fileCount,
      createdAt: mg.createdAt,
      user: mg.form.user,
      files: mg.materialFiles,
    }))

    return successResponse({
      subject: {
        id: subject.id,
        name: subject.name,
        isCollectionComplete: subject.isCollectionComplete,
      },
      materials,
    })
  } catch (error) {
    console.error('获取科目资料失败：', error)
    return errorResponse(
      ErrorCodes.INTERNAL_SERVER_ERROR,
      '服务器内部错误，请稍后重试'
    )
  }
}
