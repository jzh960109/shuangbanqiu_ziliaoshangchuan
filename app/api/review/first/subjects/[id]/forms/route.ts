import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db/prisma'

// GET - 获取指定科目的提交记录列表（按 Form 分组）
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    // 获取 token 并验证审核员身份
    const token = request.headers.get('authorization')?.replace('Bearer ', '')
    if (!token) {
      return NextResponse.json(
        { success: false, error: { message: '未登录' } },
        { status: 401 }
      )
    }

    // 等待 params Promise 解析
    const { id: subjectId } = await params

    // 获取科目信息
    const subject = await prisma.subject.findUnique({
      where: { id: subjectId },
    })

    if (!subject) {
      return NextResponse.json(
        { success: false, error: { message: '科目不存在' } },
        { status: 404 }
      )
    }

    // 获取该科目的所有 Form（用户提交记录），只包含可标记达标的资料
    const forms = await prisma.form.findMany({
      where: {
        subjectId,
        // 只包含有一审通过或待二审状态的资料
        materialGroup: {
          reviewStatus: {
            in: ['FIRST_REVIEW_APPROVED', 'PENDING_SECOND_REVIEW'],
          },
        },
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
          },
        },
        // 包含该 Form 关联的 MaterialGroup（1对1关系）
        materialGroup: {
          include: {
            materialFiles: {
              orderBy: {
                uploadedAt: 'asc',
              },
            },
          },
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
    })

    // 将 materialGroup 转换为 materialGroups 数组格式，以适配前端
    const formattedForms = forms.map((form) => ({
      ...form,
      materialGroups: form.materialGroup ? [form.materialGroup] : [],
    }))

    return NextResponse.json({
      success: true,
      data: {
        subject: {
          id: subject.id,
          name: subject.name,
          isCollectionComplete: subject.isCollectionComplete,
        },
        forms: formattedForms,
      },
    })
  } catch (error) {
    console.error('获取提交记录失败：', error)
    return NextResponse.json(
      { success: false, error: { message: '获取提交记录失败' } },
      { status: 500 }
    )
  }
}
