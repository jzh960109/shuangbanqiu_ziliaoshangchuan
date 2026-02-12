import { NextRequest } from 'next/server'
import { prisma } from '@/lib/db/prisma'
import { authenticateUser } from '@/lib/auth/middleware'
import { successResponse, errorResponse, ErrorCodes } from '@/lib/utils/response'
import { updateProfileSchema } from '@/lib/utils/validation'

/**
 * GET /api/auth/me
 * 获取当前用户信息
 */
export async function GET(request: NextRequest) {
  try {
    // 验证用户身份
    const userId = authenticateUser(request)
    if (!userId) {
      return errorResponse(
        ErrorCodes.AUTH_TOKEN_INVALID,
        'Token 无效，请重新登录',
        null,
        401
      )
    }

    // 查询用户信息
    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: {
        school: true,
      },
    })

    if (!user) {
      return errorResponse(
        ErrorCodes.USER_NOT_FOUND,
        '用户不存在',
        null,
        404
      )
    }

    return successResponse({
      id: user.id,
      email: user.email,
      name: user.name,
      phone: user.phone,
      bankName: user.bankName,
      bankAccountNumber: user.bankAccountNumber,
      schoolId: user.schoolId,
      school: {
        id: user.school.id,
        name: user.school.name,
      },
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    })
  } catch (error) {
    console.error('获取用户信息失败：', error)
    return errorResponse(
      ErrorCodes.INTERNAL_SERVER_ERROR,
      '服务器内部错误，请稍后重试'
    )
  }
}

/**
 * PATCH /api/auth/me
 * 更新用户信息
 */
export async function PATCH(request: NextRequest) {
  try {
    // 验证用户身份
    const userId = authenticateUser(request)
    if (!userId) {
      return errorResponse(
        ErrorCodes.AUTH_TOKEN_INVALID,
        'Token 无效，请重新登录',
        null,
        401
      )
    }

    // 解析请求体
    const body = await request.json()

    // 验证请求参数
    const validationResult = updateProfileSchema.safeParse(body)
    if (!validationResult.success) {
      return errorResponse(
        ErrorCodes.VALIDATION_ERROR,
        '请求参数验证失败',
        validationResult.error.flatten().fieldErrors
      )
    }

    // 更新用户信息
    const updatedUser = await prisma.user.update({
      where: { id: userId },
      data: validationResult.data,
    })

    return successResponse({
      id: updatedUser.id,
      email: updatedUser.email,
      name: updatedUser.name,
      phone: updatedUser.phone,
      bankName: updatedUser.bankName,
      bankAccountNumber: updatedUser.bankAccountNumber,
      schoolId: updatedUser.schoolId,
    }, '更新成功')
  } catch (error) {
    console.error('更新用户信息失败：', error)
    return errorResponse(
      ErrorCodes.INTERNAL_SERVER_ERROR,
      '服务器内部错误，请稍后重试'
    )
  }
}
