import { PrismaClient } from '@prisma/client'
import { PrismaBetterSqlite3 } from '@prisma/adapter-better-sqlite3'
import bcrypt from 'bcryptjs'
import dotenv from 'dotenv'

dotenv.config()

// 创建 better-sqlite3 adapter
const adapter = new PrismaBetterSqlite3({
  url: process.env.DATABASE_URL,
})

// 创建 Prisma Client（SQLite）
const prisma = new PrismaClient({
  adapter,
  log: ['query', 'error', 'warn'],
})

async function main() {
  console.log('开始初始化种子数据...')

  // 1. 创建学校
  const schools = await Promise.all([
    prisma.school.upsert({
      where: { name: '清华大学' },
      update: {},
      create: { name: '清华大学' },
    }),
    prisma.school.upsert({
      where: { name: '北京大学' },
      update: {},
      create: { name: '北京大学' },
    }),
    prisma.school.upsert({
      where: { name: '复旦大学' },
      update: {},
      create: { name: '复旦大学' },
    }),
  ])

  console.log(`✓ 创建了 ${schools.length} 所学校`)

  // 2. 为每个学校创建学科
  const subjectNames = [
    '高等数学',
    '大学英语',
    '计算机基础',
    '数据结构',
    '操作系统',
    '计算机网络',
  ]

  for (const school of schools) {
    for (const subjectName of subjectNames) {
      await prisma.subject.upsert({
        where: {
          schoolId_name: {
            schoolId: school.id,
            name: subjectName,
          },
        },
        update: {},
        create: {
          name: subjectName,
          schoolId: school.id,
        },
      })
    }
  }

  const subjectCount = await prisma.subject.count()
  console.log(`✓ 创建了 ${subjectCount} 个学科`)

  // 3. 创建审核员账号（密码都是：password123）
  const passwordHash = await bcrypt.hash('password123', 10)

  // 一审审核员（每个学校一个）
  const firstReviewers = await Promise.all([
    prisma.reviewer.upsert({
      where: { username: 'reviewer_thu' },
      update: {},
      create: {
        username: 'reviewer_thu',
        passwordHash,
        role: 'FIRST_REVIEWER',
        schoolId: schools[0].id, // 清华大学
      },
    }),
    prisma.reviewer.upsert({
      where: { username: 'reviewer_pku' },
      update: {},
      create: {
        username: 'reviewer_pku',
        passwordHash,
        role: 'FIRST_REVIEWER',
        schoolId: schools[1].id, // 北京大学
      },
    }),
    prisma.reviewer.upsert({
      where: { username: 'reviewer_fudan' },
      update: {},
      create: {
        username: 'reviewer_fudan',
        passwordHash,
        role: 'FIRST_REVIEWER',
        schoolId: schools[2].id, // 复旦大学
      },
    }),
  ])

  // 二审审核员（只有一个，可以查看所有学校）
  const secondReviewer = await prisma.reviewer.upsert({
    where: { username: 'reviewer_second' },
    update: {},
    create: {
      username: 'reviewer_second',
      passwordHash,
      role: 'SECOND_REVIEWER',
      schoolId: null, // 二审可以查看所有学校
    },
  })

  console.log(`✓ 创建了 ${firstReviewers.length + 1} 个审核员账号`)
  console.log('  一审审核员：')
  firstReviewers.forEach((r) =>
    console.log(`    - ${r.username} (学校: ${r.schoolId})`)
  )
  console.log('  二审审核员：')
  console.log(`    - ${secondReviewer.username} (所有学校)`)

  // 4. 创建测试用户
  const testUser = await prisma.user.upsert({
    where: { email: 'test@example.com' },
    update: {},
    create: {
      email: 'test@example.com',
      passwordHash: await bcrypt.hash('password123', 10),
      name: '测试用户',
      schoolId: schools[0].id, // 清华大学
    },
  })

  console.log('✓ 创建了测试用户')
  console.log('  - test@example.com / password123')

  console.log('\n种子数据初始化完成！')
}

main()
  .catch((e) => {
    console.error('种子数据初始化失败：', e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
