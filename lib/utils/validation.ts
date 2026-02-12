import { z } from 'zod'

// ============================================
// 认证相关验证
// ============================================

/**
 * 用户注册验证
 */
export const registerSchema = z.object({
  email: z.string().email('邮箱格式不正确'),
  password: z.string().min(6, '密码长度不能少于 6 位').max(32, '密码长度不能超过 32 位'),
  name: z.string().min(1).max(50).optional(),
  schoolId: z.string().min(1, '学校 ID 不能为空'),
  phone: z.string().regex(/^1\d{10}$/, '手机号格式不正确').optional(),
  wechatId: z.string().max(100).optional(),
})

/**
 * 用户登录验证
 */
export const loginSchema = z.object({
  email: z.string().email('邮箱格式不正确'),
  password: z.string().min(1, '密码不能为空'),
})

/**
 * 审核员登录验证
 */
export const reviewerLoginSchema = z.object({
  username: z.string().min(1, '用户名不能为空'),
  password: z.string().min(1, '密码不能为空'),
})

/**
 * 更新用户信息验证
 */
export const updateProfileSchema = z.object({
  name: z.string().min(1).max(50).optional(),
  phone: z.string().regex(/^1\d{10}$/, '手机号格式不正确').optional(),
  bankName: z.string().max(50).optional(),
  bankAccountNumber: z.string().min(10).max(30).optional(),
})

// ============================================
// 分页验证
// ============================================

/**
 * 分页参数验证
 */
export const paginationSchema = z.object({
  page: z.string().nullable().optional().default('1').transform((val) => {
    const num = parseInt(String(val), 10)
    return isNaN(num) ? 1 : Math.max(1, num)
  }),
  pageSize: z.string().nullable().optional().default('20').transform((val) => {
    const num = parseInt(String(val), 10)
    return isNaN(num) ? 20 : Math.min(100, Math.max(1, num))
  }),
})

// ============================================
// 资料提交验证
// ============================================

/**
 * 文件信息验证
 */
export const fileInfoSchema = z.object({
  fileName: z.string().min(1).max(255),
  fileUrl: z.string().min(1, '文件 URL 不能为空'),
  fileSize: z.number().positive().max(104857600, '文件大小不能超过 100MB'),
})

/**
 * 资料提交项验证
 */
export const submissionItemSchema = z.object({
  type: z.enum(['PPT', 'EXAM', 'OTHER'], {
    errorMap: () => ({ message: '资料类型只能是 PPT、EXAM 或 OTHER' }),
  }),
  description: z.string().max(500).optional(),
  files: z.array(fileInfoSchema).max(10, '最多上传 10 个文件'),
})

/**
 * 提交资料验证
 */
export const submitMaterialsSchema = z.object({
  schoolId: z.string().min(1, '学校 ID 不能为空'),
  subjectId: z.string().min(1, '学科 ID 不能为空'),
  textbookEdition: z.string().max(100).optional(),
  submissions: z.array(submissionItemSchema).min(1, '至少需要有一种类型的资料'),
})

// ============================================
// 审核验证
// ============================================

/**
 * 一审审核验证
 */
export const firstReviewSchema = z.object({
  action: z.enum(['APPROVE', 'REJECT'], {
    errorMap: () => ({ message: '操作类型只能是 APPROVE 或 REJECT' }),
  }),
  firstReviewNote: z.string().max(500).optional(),
})

/**
 * 二审确认验证
 */
export const secondReviewSchema = z.object({
  action: z.enum(['CONFIRM', 'REJECT'], {
    errorMap: () => ({ message: '操作类型只能是 CONFIRM 或 REJECT' }),
  }),
})

/**
 * 学科完成验证
 */
export const subjectCompleteSchema = z.object({
  isCollectionComplete: z.boolean({
    errorMap: () => ({ message: '必须提供是否收集达标的标记' }),
  }),
  amounts: z.array(
    z.object({
      materialGroupId: z.string().min(1, '资料组 ID 不能为空'),
      firstReviewAmount: z.number().positive().max(99999.99, '定价必须在 0.01-99999.99 之间'),
    })
  ).min(1, '至少需要提供一个资料组的金额'),
})

// ============================================
// 类型导出
// ============================================

export type RegisterInput = z.infer<typeof registerSchema>
export type LoginInput = z.infer<typeof loginSchema>
export type ReviewerLoginInput = z.infer<typeof reviewerLoginSchema>
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>
export type PaginationInput = z.infer<typeof paginationSchema>
export type SubmitMaterialsInput = z.infer<typeof submitMaterialsSchema>
export type FirstReviewInput = z.infer<typeof firstReviewSchema>
export type SecondReviewInput = z.infer<typeof secondReviewSchema>
export type SubjectCompleteInput = z.infer<typeof subjectCompleteSchema>
