import { NextRequest } from 'next/server'
import { prisma } from '@/lib/db/prisma'
import { successResponse, errorResponse, ErrorCodes } from '@/lib/utils/response'
import { paginationSchema } from '@/lib/utils/validation'

/**
 * GET /api/schools
 * 获取学校列表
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

    // 构建查询条件
    const where = search
      ? {
          name: {
            contains: search,
            mode: 'insensitive' as const,
          },
        }
      : {}

    // 查询总数
    const total = await prisma.school.count({ where })

    // 查询学校列表
    const schools = await prisma.school.findMany({
      where,
      skip: (page - 1) * pageSize,
      take: pageSize,
      orderBy: {
        name: 'asc',
      },
    })

    const totalPages = Math.ceil(total / pageSize)

    return successResponse({
      schools,
      total,
      pagination: {
        page,
        pageSize,
        total,
        totalPages,
      },
    })
  } catch (error) {
    console.error('获取学校列表失败：', error)
    return errorResponse(
      ErrorCodes.INTERNAL_SERVER_ERROR,
      '服务器内部错误，请稍后重试'
    )
  }
}
