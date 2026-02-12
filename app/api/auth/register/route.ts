import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db/prisma'
import { hashPassword } from '@/lib/auth/password'
import { signToken } from '@/lib/auth/jwt'
import { successResponse, errorResponse, ErrorCodes } from '@/lib/utils/response'
import { registerSchema } from '@/lib/utils/validation'

/**
 * POST /api/auth/register
 * 用户注册
 */
export async function POST(request: NextRequest) {
  try {
    // 解析请求体
    const body = await request.json()

    // 验证请求参数
    const validationResult = registerSchema.safeParse(body)
    if (!validationResult.success) {
      return errorResponse(
        ErrorCodes.VALIDATION_ERROR,
        '请求参数验证失败',
        validationResult.error.flatten().fieldErrors
      )
    }

    const { email, password, name, schoolId, phone, wechatId } = validationResult.data

    // 检查邮箱是否已存在
    const existingUser = await prisma.user.findUnique({
      where: { email },
    })

    if (existingUser) {
      return errorResponse(
        ErrorCodes.USER_EMAIL_EXISTS,
        '该邮箱已被注册，请使用其他邮箱或直接登录'
      )
    }

    // 检查学校是否存在
    const school = await prisma.school.findUnique({
      where: { id: schoolId },
    })

    if (!school) {
      return errorResponse(
        ErrorCodes.SCHOOL_NOT_FOUND,
        '指定的学校不存在，请检查学校 ID'
      )
    }

    // 哈希密码
    const passwordHash = await hashPassword(password)

    // 创建用户
    const user = await prisma.user.create({
      data: {
        email,
        passwordHash,
        name,
        schoolId,
        phone,
        wechatId,
      },
      include: {
        school: true,
      },
    })

    // 生成 JWT Token
    const token = signToken({
      userId: user.id,
      email: user.email,
      role: 'user',
      schoolId: user.schoolId,
    })

    // 返回用户信息和 token
    return successResponse(
      {
        user: {
          id: user.id,
          email: user.email,
          name: user.name,
          schoolId: user.schoolId,
          school: {
            id: user.school.id,
            name: user.school.name,
          },
          createdAt: user.createdAt,
        },
        token,
      },
      '注册成功',
      201
    )
  } catch (error) {
    console.error('用户注册失败：', error)
    return errorResponse(
      ErrorCodes.INTERNAL_SERVER_ERROR,
      '服务器内部错误，请稍后重试'
    )
  }
}
