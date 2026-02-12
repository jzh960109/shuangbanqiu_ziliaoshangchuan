import { NextRequest } from 'next/server'
import { prisma } from '@/lib/db/prisma'
import { authenticateUser } from '@/lib/auth/middleware'
import { successResponse, errorResponse, ErrorCodes } from '@/lib/utils/response'
import { submitMaterialsSchema } from '@/lib/utils/validation'

/**
 * POST /api/materials/submit
 * 提交资料
 */
export async function POST(request: NextRequest) {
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
    const validationResult = submitMaterialsSchema.safeParse(body)
    if (!validationResult.success) {
      return errorResponse(
        ErrorCodes.VALIDATION_ERROR,
        '请求参数验证失败',
        validationResult.error.flatten().fieldErrors
      )
    }

    const { schoolId, subjectId, textbookEdition, submissions } = validationResult.data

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

    // 检查学科是否存在
    const subject = await prisma.subject.findUnique({
      where: { id: subjectId },
    })

    if (!subject) {
      return errorResponse(
        ErrorCodes.SUBJECT_NOT_FOUND,
        '指定的学科不存在，请检查学科 ID'
      )
    }

    // 验证学科必须属于指定的学校
    if (subject.schoolId !== schoolId) {
      return errorResponse(
        ErrorCodes.VALIDATION_ERROR,
        '所选学科不属于该学校，请重新选择',
        {
          subjectSchool: subject.schoolId,
          userSchool: schoolId,
        }
      )
    }

    // 过滤出有文件的提交项
    const validSubmissions = submissions.filter((s) => s.files && s.files.length > 0)

    if (validSubmissions.length === 0) {
      return errorResponse(
        ErrorCodes.VALIDATION_ERROR,
        '所有资料类型都未上传文件，请至少上传一种类型的资料'
      )
    }

    // 获取用户信息
    const user = await prisma.user.findUnique({
      where: { id: userId },
    })

    if (!user) {
      return errorResponse(
        ErrorCodes.USER_NOT_FOUND,
        '用户不存在'
      )
    }

    // 为每个有文件的类型创建 Form + MaterialGroup
    const createdForms = []

    for (const submission of validSubmissions) {
      const { type, description, files } = submission

      // 使用事务创建 Form、MaterialGroup 和 MaterialFiles
      const result = await prisma.$transaction(async (tx) => {
        // 1. 创建 Form
        const form = await tx.form.create({
          data: {
            userId,
            schoolId,
            subjectId,
            textbookEdition,
          },
        })

        // 2. 创建 MaterialGroup
        const materialGroup = await tx.materialGroup.create({
          data: {
            formId: form.id,
            subjectId,
            type,
            description,
            fileCount: files.length,
          },
        })

        // 3. 创建 MaterialFiles
        const materialFiles = await tx.materialFile.createMany({
          data: files.map((file) => ({
            materialGroupId: materialGroup.id,
            fileName: file.fileName,
            fileUrl: file.fileUrl,
            fileSize: file.fileSize,
          })),
        })

        return {
          formId: form.id,
          materialGroupId: materialGroup.id,
          type,
          fileCount: files.length,
        }
      })

      createdForms.push(result)
    }

    return successResponse(
      {
        createdForms,
        message: `提交成功，创建了 ${createdForms.length} 条审核记录`,
      },
      '提交成功',
      201
    )
  } catch (error) {
    console.error('提交资料失败：', error)
    return errorResponse(
      ErrorCodes.INTERNAL_SERVER_ERROR,
      '服务器内部错误，请稍后重试'
    )
  }
}
