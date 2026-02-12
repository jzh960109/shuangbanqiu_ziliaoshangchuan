// ============================================
// API 通用类型
// ============================================

/**
 * 成功响应格式
 */
export interface ApiResponse<T = any> {
  success: true
  data: T
  message?: string
}

/**
 * 错误响应格式
 */
export interface ApiErrorResponse {
  success: false
  error: {
    code: string
    message: string
    details?: any
  }
}

/**
 * 分页参数
 */
export interface PaginationParams {
  page?: number
  pageSize?: number
}

/**
 * 分页响应
 */
export interface PaginatedResponse<T> {
  items: T[]
  pagination: {
    page: number
    pageSize: number
    total: number
    totalPages: number
  }
}

// ============================================
// 认证相关类型
// ============================================

/**
 * 用户注册请求
 */
export interface RegisterRequest {
  email: string
  password: string
  name?: string
  schoolId: string
  phone?: string
  wechatId?: string
}

/**
 * 用户登录请求
 */
export interface LoginRequest {
  email: string
  password: string
}

/**
 * 审核员登录请求
 */
export interface ReviewerLoginRequest {
  username: string
  password: string
}

/**
 * Token 响应
 */
export interface AuthResponse {
  user: {
    id: string
    email: string
    name?: string
    schoolId: string
    school: {
      id: string
      name: string
    }
  }
  token: string
}

/**
 * 审核员响应
 */
export interface ReviewerAuthResponse {
  reviewer: {
    id: string
    username: string
    role: 'FIRST_REVIEWER' | 'SECOND_REVIEWER'
    schoolId?: string
    school?: {
      id: string
      name: string
    }
  }
  token: string
}

// ============================================
// 资料相关类型
// ============================================

/**
 * 资料类型枚举
 */
export enum MaterialType {
  PPT = 'PPT',
  EXAM = 'EXAM',
  OTHER = 'OTHER',
}

/**
 * 审核状态枚举
 */
export enum ReviewStatus {
  PENDING_FIRST_REVIEW = 'PENDING_FIRST_REVIEW',
  FIRST_REVIEW_APPROVED = 'FIRST_REVIEW_APPROVED',
  PENDING_SECOND_REVIEW = 'PENDING_SECOND_REVIEW',
  SECOND_REVIEW_APPROVED = 'SECOND_REVIEW_APPROVED',
  REJECTED = 'REJECTED',
}

/**
 * 审核员角色枚举
 */
export enum ReviewerRole {
  FIRST_REVIEWER = 'FIRST_REVIEWER',
  SECOND_REVIEWER = 'SECOND_REVIEWER',
}

/**
 * 文件信息
 */
export interface FileInfo {
  fileName: string
  fileUrl: string
  fileSize: number
}

/**
 * 资料提交项
 */
export interface SubmissionItem {
  type: MaterialType
  description?: string
  files: FileInfo[]
}

/**
 * 提交资料请求
 */
export interface SubmitMaterialsRequest {
  schoolId: string
  subjectId: string
  textbookEdition?: string
  submissions: SubmissionItem[]
}

/**
 * 审核操作类型
 */
export enum ReviewAction {
  APPROVE = 'APPROVE',
  REJECT = 'REJECT',
  CONFIRM = 'CONFIRM',
}

/**
 * 一审审核请求
 */
export interface FirstReviewRequest {
  action: ReviewAction.APPROVE | ReviewAction.REJECT
  firstReviewNote?: string
}

/**
 * 二审确认请求
 */
export interface SecondReviewRequest {
  action: ReviewAction.CONFIRM | ReviewAction.REJECT
}

/**
 * 学科完成请求
 */
export interface SubjectCompleteRequest {
  isCollectionComplete: boolean
  amounts: {
    materialGroupId: string
    firstReviewAmount: number
  }[]
}
