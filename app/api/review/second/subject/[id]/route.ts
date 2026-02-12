import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db/prisma'
import { SubjectReviewStage, ReviewStatus } from '@prisma/client'

/**
 * GET /api/review/second/subject/:id?schoolId=xxx
 * 获取指定科目详情（用于二审确认/打回）
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: subjectId } = await params

    const schoolId = request.nextUrl.searchParams.get('schoolId')

    if (!schoolId) {
      return NextResponse.json(
        { success: false, error: { message: '必须提供学校ID' } },
        { status: 400 }
      )
    }

    // 获取科目信息
    const subject = await prisma.subject.findUnique({
      where: {
        id: subjectId,
        schoolId,
      },
    })

    if (!subject) {
      return NextResponse.json(
        { success: false, error: { message: '指定的科目不存在' } },
        { status: 404 }
      )
    }

    // 获取该科目下所有已通过一审的资料（包括待二审和已通过二审）
    const materialGroups = await prisma.materialGroup.findMany({
      where: {
        subjectId,
        reviewStatus: subject.reviewStage === 'COMPLETED'
          ? ReviewStatus.SECOND_REVIEW_APPROVED  // 已完成科目只显示二审通过的资料
          : { in: [ReviewStatus.PENDING_SECOND_REVIEW, ReviewStatus.SECOND_REVIEW_APPROVED] }, // 其他科目显示所有资料
        form: {
          schoolId,
        },
      },
      include: {
        form: {
          select: {
            id: true,
            userId: true,
            schoolId: true,
            subjectId: true,
            textbookEdition: true,
            createdAt: true,
          },
        },
        subject: {
          select: {
            id: true,
            name: true,
          },
        },
        materialFiles: {
          orderBy: {
            uploadedAt: 'asc',
          },
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
    })

    // 按 Form 分组（同一个用户提交算一组）
    const formsMap = new Map<string, any>()
    materialGroups.forEach((group) => {
      const formId = group.formId
      if (!formsMap.has(formId)) {
        formsMap.set(formId, {
          id: formId,
          textbookEdition: group.form?.textbookEdition || null,
          userId: group.form?.userId || null,
          schoolId: group.form?.schoolId || null,
          subjectId: group.subjectId || null,
          subject: group.subject || null,
          createdAt: group.form?.createdAt || null,
          materialGroups: [],
        })
      }
      const form = formsMap.get(formId)
      form.materialGroups.push({
        id: group.id,
        type: group.type,
        description: group.description,
        fileCount: group.fileCount,
        reviewStatus: group.reviewStatus,
        firstReviewAmount: group.firstReviewAmount,
        firstReviewNote: group.firstReviewNote,
        firstReviewedAt: group.firstReviewedAt,
        materialFiles: group.materialFiles,
      })
    })

    const forms = Array.from(formsMap.values())

    // 获取用户和学校信息
    const userIds = Array.from(formsMap.values()).map((f) => f.userId)
    const schoolIds = Array.from(formsMap.values()).map((f) => f.schoolId)

    const [users, schools] = await Promise.all([
      prisma.user.findMany({
        where: { id: { in: userIds } },
        select: { id: true, name: true },
      }),
      prisma.school.findMany({
        where: { id: { in: schoolIds } },
        select: { id: true, name: true },
      }),
    ])

    const userMap = new Map(users.map((u) => [u.id, u]))
    const schoolMap = new Map(schools.map((s) => [s.id, s]))

    const formsWithUserAndSchool = forms.map((form) => ({
      ...form,
      user: userMap.get(form.userId),
      school: schoolMap.get(form.schoolId),
    }))

    // Flatten the forms to match what the frontend expects
    const flattenedForms = formsWithUserAndSchool.flatMap((form) =>
      form.materialGroups.map((group: any) => ({
        id: group.id,
        type: group.type,
        description: group.description,
        fileCount: group.fileCount,
        reviewStatus: group.reviewStatus,
        firstReviewAmount: group.firstReviewAmount,
        firstReviewNote: group.firstReviewNote,
        firstReviewedAt: group.firstReviewedAt,
        materialFiles: group.materialFiles,
        user: form.user,
        school: form.school,
        subject: {
          id: form.subject?.id || subjectId,
          name: form.subject?.name || subject.name,
        },
        createdAt: form.createdAt,
      }))
    )

    // 获取教材版本号（从已通过一审的资料中获取）
    const formsWithVersion = materialGroups.filter((g) => g.form?.textbookEdition)
    const textbookVersion = formsWithVersion.length > 0 ? formsWithVersion[0].form.textbookEdition! : (subject.textbookVersion || null)

    return NextResponse.json({
      success: true,
      data: {
        subject: {
          id: subject.id,
          name: subject.name,
          isCollectionComplete: subject.isCollectionComplete,
          reviewStage: subject.reviewStage,
          textbookVersion, // 从form中获取的教材版本号
        },
        forms: flattenedForms,
      },
    })
  } catch (error) {
    console.error('获取科目详情失败：', error)
    return NextResponse.json(
      { success: false, error: { message: '服务器内部错误，请稍后重试' } },
      { status: 500 }
    )
  }
}

/**
 * POST /api/review/second/subject/:id
 * 二审确认或打回科目
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: subjectId } = await params
    const body = await request.json()

    const { schoolId, action } = body

    // 验证参数
    if (!schoolId || !action) {
      return NextResponse.json(
        { success: false, error: { message: '请求参数验证失败' } },
        { status: 400 }
      )
    }

    // 获取科目信息
    const subject = await prisma.subject.findUnique({
      where: {
        id: subjectId,
        schoolId,
      },
    })

    if (!subject) {
      return NextResponse.json(
        { success: false, error: { message: '指定的科目不存在' } },
        { status: 404 }
      )
    }

    if (action === 'CONFIRM') {
      // 确认通过：将该科目下选中的待二审资料标记为二审通过，并设置科目为已完成
      const { updates } = body

      if (!updates || !Array.isArray(updates) || updates.length === 0) {
        return NextResponse.json(
          { success: false, error: { message: '请选择要确认的资料' } },
          { status: 400 }
        )
      }

      // 更新选中的资料为二审通过
      await prisma.materialGroup.updateMany({
        where: {
          id: { in: updates.map((u: any) => u.materialGroupId) },
        },
        data: {
          reviewStatus: ReviewStatus.SECOND_REVIEW_APPROVED,
          secondReviewConfirmedAt: new Date(),
        },
      })

      // 设置科目为已完成
      await prisma.subject.update({
        where: { id: subjectId },
        data: {
          reviewStage: SubjectReviewStage.COMPLETED,
        },
      })

      return NextResponse.json({
        success: true,
        data: {
          message: `已成功确认 ${updates.length} 个资料，科目已完成`,
        },
      })
    }

    if (action === 'REJECT') {
      // 打回：将该科目下所有待二审资料的状态改为一审通过（退回一审重新审核）
      await prisma.materialGroup.updateMany({
        where: {
          subjectId,
          form: {
            schoolId,
          },
          reviewStatus: ReviewStatus.PENDING_SECOND_REVIEW,
        },
        data: {
          reviewStatus: ReviewStatus.FIRST_REVIEW_APPROVED, // 改为一审通过（可再次审核）
          secondReviewConfirmedAt: null, // 清除二审确认信息
        },
      })

      // 重置科目状态为未开始
      await prisma.subject.update({
        where: { id: subjectId },
        data: {
          isCollectionComplete: false,
          reviewStage: SubjectReviewStage.NOT_STARTED,
        },
      })

      return NextResponse.json({
        success: true,
        data: {
          message: '科目已打回，状态已重置',
        },
      })
    }

    if (action === 'UPDATE_VERSION') {
      const { textbookVersion } = body

      if (!textbookVersion || textbookVersion.trim() === '') {
        return NextResponse.json(
          { success: false, error: { message: '版本号不能为空' } },
          { status: 400 }
        )
      }

      // 更新科目的教材版本号
      await prisma.subject.update({
        where: { id: subjectId },
        data: {
          textbookVersion,
        },
      })

      return NextResponse.json({
        success: true,
        data: {
          message: '版本号已更新',
        },
      })
    }

    return NextResponse.json(
      { success: false, error: { message: '无效的操作类型' } },
      { status: 400 }
    )
  } catch (error) {
    console.error('二审操作失败：', error)
    return NextResponse.json(
      { success: false, error: { message: '服务器内部错误，请稍后重试' } },
      { status: 500 }
    )
  }
}
