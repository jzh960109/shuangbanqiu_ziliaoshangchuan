import { NextRequest } from 'next/server'
import { verifyToken, extractTokenFromHeader } from './jwt'
import type { JWTPayload } from './jwt'

/**
 * 从请求中获取认证的 JWT Payload
 */
export function getAuthPayload(request: NextRequest): JWTPayload | null {
  const authHeader = request.headers.get('authorization')
  const token = extractTokenFromHeader(authHeader)

  if (!token) {
    return null
  }

  return verifyToken(token)
}

/**
 * 验证用户身份（普通用户）
 * 返回用户 ID 或 null
 */
export function authenticateUser(request: NextRequest): string | null {
  const payload = getAuthPayload(request)

  if (!payload || payload.role !== 'user') {
    return null
  }

  return payload.userId
}

/**
 * 验证审核员身份
 * 返回审核员信息或 null
 */
export function authenticateReviewer(
  request: NextRequest
): { id: string; role: 'FIRST_REVIEWER' | 'SECOND_REVIEWER'; schoolId?: string } | null {
  const payload = getAuthPayload(request)

  if (!payload || payload.role !== 'reviewer') {
    return null
  }

  return {
    id: payload.userId,
    role: payload.reviewerRole!,
    schoolId: payload.schoolId,
  }
}

/**
 * 验证一审审核员身份
 */
export function authenticateFirstReviewer(request: NextRequest): string | null {
  const reviewer = authenticateReviewer(request)

  if (!reviewer || reviewer.role !== 'FIRST_REVIEWER') {
    return null
  }

  return reviewer.id
}

/**
 * 验证二审审核员身份
 */
export function authenticateSecondReviewer(request: NextRequest): string | null {
  const reviewer = authenticateReviewer(request)

  if (!reviewer || reviewer.role !== 'SECOND_REVIEWER') {
    return null
  }

  return reviewer.id
}
