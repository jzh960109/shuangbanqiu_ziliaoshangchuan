const { PrismaClient } = require('@prisma/client');
const { Pool } = require('pg');
const { PrismaPg } = require('@prisma/adapter-pg');
require('dotenv').config();

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

(async () => {
  try {
    // 查询所有资料
    const allMaterials = await prisma.materialGroup.findMany({
      include: {
        form: {
          include: {
            school: true,
          },
        },
        subject: true,
      },
      orderBy: { createdAt: 'desc' },
      take: 10,
    });

    console.log('\n=== 最近的 10 条资料 ===\n');
    allMaterials.forEach((m, index) => {
      console.log(`${index + 1}. ${m.description || '无描述'}`);
      console.log(`   学校: ${m.form.school.name}`);
      console.log(`   科目: ${m.subject.name}`);
      console.log(`   类型: ${m.type}`);
      console.log(`   状态: ${m.reviewStatus}`);
      console.log(`   一审金额: ${m.firstReviewAmount || '未设置'}`);
      console.log(`   创建时间: ${m.createdAt}`);
      console.log('');
    });

    // 查询 APPROVED 状态的资料
    const approvedMaterials = await prisma.materialGroup.findMany({
      where: { reviewStatus: 'APPROVED' },
      include: {
        subject: true,
        form: {
          include: {
            school: true,
          },
        },
      },
    });

    console.log(`\n=== APPROVED 状态的资料数量: ${approvedMaterials.length} ===`);
    approvedMaterials.forEach((m) => {
      console.log(`- ${m.description || '无描述'} (${m.subject.name} - ${m.form.school.name})`);
    });

  } catch (error) {
    console.error('Error:', error);
  } finally {
    await prisma.$disconnect();
  }
})();
