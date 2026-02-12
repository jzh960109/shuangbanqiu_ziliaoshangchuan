import { NextRequest } from 'next/server'
import { prisma } from '@/lib/db/prisma'
import { successResponse, errorResponse, ErrorCodes } from '@/lib/utils/response'
import { paginationSchema } from '@/lib/utils/validation'
import { SubjectReviewStage } from '@prisma/client'

/**
 * GET /api/subjects
 * 获取学科列表
 */
export async function GET(request: NextRequest) {
  try {
    // 获取查询参数
    const { searchParams } = request.nextUrl

    // 验证分页参数
    const paginationResult = paginationSchema.safeParse({
      page: searchParams.get('page'),
      pageSize: searchParams.get('pageSize'),
    })

    if (!paginationResult.success) {
      return errorResponse(
        ErrorCodes.VALIDATION_ERROR,
        '请求参数验证失败',
        paginationResult.error.flatten().fieldErrors
      )
    }

    const { page, pageSize } = paginationResult.data
    const search = searchParams.get('search') || ''
    const schoolId = searchParams.get('schoolId') || undefined

    // 构建查询条件
    const where: any = {}

    if (search) {
      where.name = {
        contains: search,
        mode: 'insensitive',
      }
    }

    if (schoolId) {
      where.schoolId = schoolId
      // 用户端只能看到未开始的科目（不能选择待二审或已完成的科目）
      where.reviewStage = SubjectReviewStage.NOT_STARTED
    }

    // 查询总数
    const total = await prisma.subject.count({ where })

    // 查询学科列表
    const subjects = await prisma.subject.findMany({
      where,
      skip: (page - 1) * pageSize,
      take: pageSize,
      orderBy: {
        name: 'asc',
      },
      include: {
        school: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    })

    const totalPages = Math.ceil(total / pageSize)

    return successResponse({
      subjects,
      total,
      pagination: {
        page,
        pageSize,
        total,
        totalPages,
      },
    })
  } catch (error) {
    console.error('获取学科列表失败：', error)
    return errorResponse(
      ErrorCodes.INTERNAL_SERVER_ERROR,
      '服务器内部错误，请稍后重试'
    )
  }
}
