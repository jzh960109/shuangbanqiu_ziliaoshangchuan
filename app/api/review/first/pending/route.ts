import { NextRequest } from 'next/server'
import { prisma } from '@/lib/db/prisma'
import { authenticateFirstReviewer } from '@/lib/auth/middleware'
import { successResponse, errorResponse, ErrorCodes } from '@/lib/utils/response'
import { MaterialType } from '@prisma/client'

/**
 * GET /api/review/first/pending
 * 获取待审核列表（一审）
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
    const page = parseInt(searchParams.get('page') || '1', 10)
    const pageSize = Math.min(parseInt(searchParams.get('pageSize') || '20', 10), 100)
    const subjectId = searchParams.get('subjectId') || undefined
    const type = searchParams.get('type') as MaterialType | null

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

    // 构建查询条件
    const where: any = {
      form: {
        schoolId: reviewer.schoolId,
      },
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
      orderBy: [
        { reviewStatus: 'asc' }, // 待审核的排在前面
        { createdAt: 'desc' },
      ],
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
      form: {
        textbookEdition: mg.form.textbookEdition,
      },
      user: mg.form.user,
      school: mg.form.school,
      subject: mg.subject,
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
    console.error('获取待审核列表失败：', error)
    return errorResponse(
      ErrorCodes.INTERNAL_SERVER_ERROR,
      '服务器内部错误，请稍后重试'
    )
  }
}
