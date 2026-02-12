import { NextRequest } from 'next/server'
import { prisma } from '@/lib/db/prisma'
import { authenticateReviewer } from '@/lib/auth/middleware'
import { successResponse, errorResponse, ErrorCodes } from '@/lib/utils/response'

/**
 * GET /api/auth/reviewer/me
 * 获取当前审核员信息
 */
export async function GET(request: NextRequest) {
  try {
    // 验证审核员身份
    const reviewer = authenticateReviewer(request)
    if (!reviewer) {
      return errorResponse(
        ErrorCodes.AUTH_TOKEN_INVALID,
        'Token 无效，请重新登录',
        null,
        401
      )
    }

    // 查询审核员信息
    const reviewerData = await prisma.reviewer.findUnique({
      where: { id: reviewer.id },
      include: {
        school: true,
      },
    })

    if (!reviewerData) {
      return errorResponse(
        ErrorCodes.REVIEWER_NOT_FOUND,
        '审核员不存在',
        null,
        404
      )
    }

    return successResponse({
      id: reviewerData.id,
      username: reviewerData.username,
      role: reviewerData.role,
      schoolId: reviewerData.schoolId,
      school: reviewerData.school ? {
        id: reviewerData.school.id,
        name: reviewerData.school.name,
      } : null,
      createdAt: reviewerData.createdAt,
    })
  } catch (error) {
    console.error('获取审核员信息失败：', error)
    return errorResponse(
      ErrorCodes.INTERNAL_SERVER_ERROR,
      '服务器内部错误，请稍后重试'
    )
  }
}
