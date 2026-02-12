import { PrismaClient } from '@prisma/client'
import { PrismaBetterSqlite3 } from '@prisma/adapter-better-sqlite3'

const adapter = new PrismaBetterSqlite3({
  url: process.env.DATABASE_URL || 'file:./dev.db',
})

const prisma = new PrismaClient({
  adapter,
  log: ['query', 'error', 'warn'],
})

async function main() {
  console.log('开始迁移 reviewStatus 数据...')

  // 查询所有资料
  const materialGroups = await prisma.materialGroup.findMany()

  let updateCount = 0

  for (const group of materialGroups) {
    let newStatus: string | null = null

    // 迁移旧状态到新状态
    if (group.reviewStatus === 'APPROVED') {
      // APPROVED 需要判断是一审通过还是二审通过
      // 如果有 secondReviewConfirmedAt，说明是二审通过
      if (group.secondReviewConfirmedAt) {
        newStatus = 'SECOND_REVIEW_APPROVED'
        console.log(`资料 ${group.id}: APPROVED -> SECOND_REVIEW_APPROVED (有二审确认时间)`)
      } else {
        newStatus = 'FIRST_REVIEW_APPROVED'
        console.log(`资料 ${group.id}: APPROVED -> FIRST_REVIEW_APPROVED (无二审确认时间)`)
      }
    }

    if (newStatus && newStatus !== group.reviewStatus) {
      await prisma.materialGroup.update({
        where: { id: group.id },
        data: { reviewStatus: newStatus as any }
      })
      updateCount++
    }
  }

  console.log(`迁移完成，共更新 ${updateCount} 条记录`)
}

main()
  .catch((e) => {
    console.error('迁移失败:', e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
