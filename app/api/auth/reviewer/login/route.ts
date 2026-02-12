import { NextRequest } from 'next/server'
import { prisma } from '@/lib/db/prisma'
import { verifyPassword } from '@/lib/auth/password'
import { signToken } from '@/lib/auth/jwt'
import { successResponse, errorResponse, ErrorCodes } from '@/lib/utils/response'
import { reviewerLoginSchema } from '@/lib/utils/validation'

/**
 * POST /api/auth/reviewer/login
 * 审核员登录
 */
export async function POST(request: NextRequest) {
  try {
    // 解析请求体
    const body = await request.json()

    // 验证请求参数
    const validationResult = reviewerLoginSchema.safeParse(body)
    if (!validationResult.success) {
      return errorResponse(
        ErrorCodes.VALIDATION_ERROR,
        '请求参数验证失败',
        validationResult.error.flatten().fieldErrors
      )
    }

    const { username, password } = validationResult.data

    // 查找审核员
    const reviewer = await prisma.reviewer.findUnique({
      where: { username },
      include: {
        school: true,
      },
    })

    if (!reviewer) {
      return errorResponse(
        ErrorCodes.REVIEWER_NOT_FOUND,
        '审核员账号不存在'
      )
    }

    // 验证密码
    const isValidPassword = await verifyPassword(password, reviewer.passwordHash)
    if (!isValidPassword) {
      return errorResponse(
        ErrorCodes.AUTH_INVALID_CREDENTIALS,
        '用户名或密码错误'
      )
    }

    // 生成 JWT Token
    const token = signToken({
      userId: reviewer.id,
      email: reviewer.username,
      role: 'reviewer',
      reviewerRole: reviewer.role,
      schoolId: reviewer.schoolId ?? undefined,
    })

    // 返回审核员信息和 token
    return successResponse({
      reviewer: {
        id: reviewer.id,
        username: reviewer.username,
        role: reviewer.role,
        schoolId: reviewer.schoolId,
        school: reviewer.school ? {
          id: reviewer.school.id,
          name: reviewer.school.name,
        } : null,
      },
      token,
    }, '登录成功')
  } catch (error) {
    console.error('审核员登录失败：', error)
    return errorResponse(
      ErrorCodes.INTERNAL_SERVER_ERROR,
      '服务器内部错误，请稍后重试'
    )
  }
}
