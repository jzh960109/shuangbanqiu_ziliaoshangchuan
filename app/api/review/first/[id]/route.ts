import { NextRequest } from 'next/server'
import { prisma } from '@/lib/db/prisma'
import { authenticateFirstReviewer } from '@/lib/auth/middleware'
import { successResponse, errorResponse, ErrorCodes } from '@/lib/utils/response'
import { firstReviewSchema } from '@/lib/utils/validation'
import { ReviewStatus } from '@prisma/client'

/**
 * GET /api/review/first/:id
 * 获取审核详情（一审）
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

    const { id } = await params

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

    // 验证权限：只能审核本校的资料
    if (materialGroup.form.schoolId !== reviewer.schoolId) {
      return errorResponse(
        ErrorCodes.AUTH_PERMISSION_DENIED,
        '只能审核本校的资料',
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
      form: {
        id: materialGroup.form.id,
        textbookEdition: materialGroup.form.textbookEdition,
        createdAt: materialGroup.form.createdAt,
      },
      user: materialGroup.form.user,
      school: materialGroup.form.school,
      subject: materialGroup.subject,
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
    console.error('获取审核详情失败：', error)
    return errorResponse(
      ErrorCodes.INTERNAL_SERVER_ERROR,
      '服务器内部错误，请稍后重试'
    )
  }
}

/**
 * POST /api/review/first/:id
 * 提交一审审核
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

    const { id } = await params

    // 解析请求体
    const body = await request.json()

    // 验证请求参数
    const validationResult = firstReviewSchema.safeParse(body)
    if (!validationResult.success) {
      return errorResponse(
        ErrorCodes.VALIDATION_ERROR,
        '请求参数验证失败',
        validationResult.error.flatten().fieldErrors
      )
    }

    const { action, firstReviewNote } = validationResult.data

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

    // 查询资料组
    const materialGroup = await prisma.materialGroup.findUnique({
      where: { id },
      include: {
        form: {
          select: {
            schoolId: true,
          },
        },
      },
    })

    if (!materialGroup) {
      return errorResponse(
        ErrorCodes.MATERIAL_NOT_FOUND,
        '指定的资料不存在'
      )
    }

    // 验证权限：只能审核本校的资料
    if (materialGroup.form.schoolId !== reviewer.schoolId) {
      return errorResponse(
        ErrorCodes.AUTH_PERMISSION_DENIED,
        '只能审核本校的资料'
      )
    }

    // 检查是否已经审核过
    if (materialGroup.reviewStatus !== ReviewStatus.PENDING_FIRST_REVIEW) {
      return errorResponse(
        ErrorCodes.MATERIAL_ALREADY_REVIEWED,
        '该资料已被审核，无法重复审核',
        {
          reviewStatus: materialGroup.reviewStatus,
          reviewedAt: materialGroup.firstReviewedAt,
        }
      )
    }

    // 更新审核状态
    const updatedMaterialGroup = await prisma.materialGroup.update({
      where: { id },
      data: {
        reviewStatus:
          action === 'APPROVE'
            ? ReviewStatus.FIRST_REVIEW_APPROVED
            : ReviewStatus.REJECTED,
        firstReviewNote,
        firstReviewedAt: new Date(),
        firstReviewedBy: reviewerId,
      },
      include: {
        firstReviewer: {
          select: {
            id: true,
            username: true,
          },
        },
      },
    })

    return successResponse(
      {
        id: updatedMaterialGroup.id,
        reviewStatus: updatedMaterialGroup.reviewStatus,
        firstReviewNote: updatedMaterialGroup.firstReviewNote,
        firstReviewedAt: updatedMaterialGroup.firstReviewedAt,
        firstReviewedBy: updatedMaterialGroup.firstReviewedBy,
        firstReviewer: updatedMaterialGroup.firstReviewer,
      },
      action === 'APPROVE' ? '审核通过' : '已拒绝该资料'
    )
  } catch (error) {
    console.error('提交一审审核失败：', error)
    return errorResponse(
      ErrorCodes.INTERNAL_SERVER_ERROR,
      '服务器内部错误，请稍后重试'
    )
  }
}
