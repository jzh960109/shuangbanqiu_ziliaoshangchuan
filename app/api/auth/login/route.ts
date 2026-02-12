import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db/prisma'
import { verifyPassword } from '@/lib/auth/password'
import { signToken } from '@/lib/auth/jwt'
import { successResponse, errorResponse, ErrorCodes } from '@/lib/utils/response'
import { loginSchema } from '@/lib/utils/validation'

/**
 * POST /api/auth/login
 * 用户登录
 */
export async function POST(request: NextRequest) {
  try {
    // 解析请求体
    const body = await request.json()

    // 验证请求参数
    const validationResult = loginSchema.safeParse(body)
    if (!validationResult.success) {
      return errorResponse(
        ErrorCodes.VALIDATION_ERROR,
        '请求参数验证失败',
        validationResult.error.flatten().fieldErrors
      )
    }

    const { email, password } = validationResult.data

    // 查找用户
    const user = await prisma.user.findUnique({
      where: { email },
      include: {
        school: true,
      },
    })

    if (!user) {
      return errorResponse(
        ErrorCodes.USER_NOT_FOUND,
        '该用户不存在，请先注册'
      )
    }

    // 验证密码
    const isValidPassword = await verifyPassword(password, user.passwordHash)
    if (!isValidPassword) {
      return errorResponse(
        ErrorCodes.AUTH_INVALID_CREDENTIALS,
        '邮箱或密码错误，请检查后重试'
      )
    }

    // 生成 JWT Token
    const token = signToken({
      userId: user.id,
      email: user.email,
      role: 'user',
      schoolId: user.schoolId,
    })

    // 返回用户信息和 token
    return successResponse({
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        schoolId: user.schoolId,
        school: {
          id: user.school.id,
          name: user.school.name,
        },
      },
      token,
    }, '登录成功')
  } catch (error) {
    console.error('用户登录失败：', error)
    return errorResponse(
      ErrorCodes.INTERNAL_SERVER_ERROR,
      '服务器内部错误，请稍后重试'
    )
  }
}
