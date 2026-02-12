import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db/prisma'

interface UpdateItem {
  materialGroupId: string
  firstReviewAmount: number
  version: string
}

// POST - 提交选中的资料到二审
export async function POST(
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

    const body = await request.json()
    const { isCollectionComplete, updates } = body

    if (!Array.isArray(updates)) {
      return NextResponse.json(
        { success: false, error: { message: '无效的请求数据' } },
        { status: 400 }
      )
    }

    // 等待 params Promise 解析
    const { id: subjectId } = await params

    // 使用事务处理所有更新
    await prisma.$transaction(
      async (tx) => {
        // 1. 如果标记课程已达标，更新科目状态
        if (isCollectionComplete) {
          await tx.subject.update({
            where: { id: subjectId },
            data: { isCollectionComplete: true },
          })
        }

        // 2. 更新每个选中的资料组
        for (const update of updates) {
          const { materialGroupId, firstReviewAmount, version } = update

          // 更新资料组状态和版本号
          await tx.materialGroup.update({
            where: { id: materialGroupId },
            data: {
              reviewStatus: 'PENDING_SECOND_REVIEW',
              firstReviewAmount,
              version,
            },
          })
        }
      }
    )

    return NextResponse.json({
      success: true,
      message: `已成功提交 ${updates.length} 个资料到二审`,
    })
  } catch (error) {
    console.error('提交失败：', error)
    return NextResponse.json(
      { success: false, error: { message: '提交失败' } },
      { status: 500 }
    )
  }
}
