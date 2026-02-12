import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db/prisma'
import { SubjectReviewStage, ReviewStatus } from '@prisma/client'

interface SubjectStats {
  subjectId: string
  subjectName: string
  pptCount: number
  examCount: number
  otherCount: number
  totalAmount: number
  status: 'pending' | 'completed' | 'rejected'
  textbookVersion: string | null
}

// GET - 获取指定学校的科目列表（二审用）
export async function GET(request: NextRequest) {
  try {
    // 获取 token 并验证审核员身份
    const token = request.headers.get('authorization')?.replace('Bearer ', '')
    if (!token) {
      return NextResponse.json(
        { success: false, error: { message: '未登录' } },
        { status: 401 }
      )
    }

    const schoolId = request.nextUrl.searchParams.get('schoolId')
    if (!schoolId) {
      return NextResponse.json(
        { success: false, error: { message: '缺少学校ID' } },
        { status: 400 }
      )
    }

    // 获取该学校下所有科目（待二审和已完成的科目）
    const subjects = await prisma.subject.findMany({
      where: {
        schoolId,
        reviewStage: {
          in: [SubjectReviewStage.PENDING_SECOND_REVIEW, SubjectReviewStage.COMPLETED], // 显示待二审和已完成的科目
        },
      },
      include: {
        _count: {
          select: {
            materialGroups: true,
          },
        },
      },
      orderBy: {
        name: 'asc',
      },
    })

    // 获取每个科目的统计信息
    const result = await Promise.all(
      subjects.map(async (subject) => {
        // 获取该科目下所有已通过一审的资料（包括待二审和已通过二审）
        const materialGroups = await prisma.materialGroup.findMany({
          where: {
            subjectId: subject.id,
            reviewStatus: {
              in: ['PENDING_SECOND_REVIEW', 'SECOND_REVIEW_APPROVED'], // 已通过一审的资料（待二审或已通过二审）
            },
          },
          include: {
            form: {
              select: {
                id: true,
                subjectId: true,
                textbookEdition: true,
              },
            },
          },
        })

        // 按类型分组
        const pptGroups = materialGroups.filter((g) => g.type === 'PPT')
        const examGroups = materialGroups.filter((g) => g.type === 'EXAM')
        const otherGroups = materialGroups.filter((g) => g.type === 'OTHER')

        // 获取教材版本号（取已通过一审的资料中的版本号）
        const formsWithVersion = materialGroups.filter((g) => g.form?.textbookEdition)
        const textbookVersion = formsWithVersion.length > 0 ? formsWithVersion[0].form.textbookEdition! : null

        // 计算总金额
        let totalAmount = 0
        if (subject.reviewStage === 'COMPLETED') {
          // 已完成科目：只计算二审通过的资料
          totalAmount = materialGroups.reduce((sum, g) => sum + (g.reviewStatus === 'SECOND_REVIEW_APPROVED' ? (g.firstReviewAmount || 0) : 0), 0)
        } else {
          // 其他科目：计算所有资料
          totalAmount = materialGroups.reduce((sum, g) => sum + (g.firstReviewAmount || 0), 0)
        }

        // 判断状态：根据科目的 reviewStage 来确定
        let status: 'pending' | 'completed' | 'rejected'
        if (subject.reviewStage === SubjectReviewStage.PENDING_SECOND_REVIEW) {
          status = 'pending' // 待二审
        } else if (subject.reviewStage === SubjectReviewStage.COMPLETED) {
          status = 'completed' // 已完成
        } else {
          status = 'rejected' // 未开始/被打回
        }

        return {
          subjectId: subject.id,
          subjectName: subject.name,
          pptCount: pptGroups.length,
          examCount: examGroups.length,
          otherCount: otherGroups.length,
          totalAmount,
          status,
          textbookVersion,
        }
      })
    )

    return NextResponse.json({
      success: true,
      data: {
        subjects: result,
      },
    })
  } catch (error) {
    console.error('获取科目列表失败：', error)
    return NextResponse.json(
      { success: false, error: { message: '获取科目列表失败' } },
      { status: 500 }
    )
  }
}
