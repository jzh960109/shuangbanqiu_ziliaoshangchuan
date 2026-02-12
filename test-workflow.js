/**
 * 备考资料上传系统 - 端到端测试脚本
 *
 * 测试完整工作流：
 * 1. 用户注册和登录
 * 2. 用户提交资料
 * 3. 一审审核员审核
 * 4. 一审审核员定价
 * 5. 二审审核员确认
 * 6. 查看统计信息
 */

const BASE_URL = 'http://localhost:3000'

// 存储测试数据
let userToken = ''
let userId = ''
let firstReviewerToken = ''
let secondReviewerToken = ''
let materialId = ''
let schoolId = 'cml98tglg0001g4vbp1vlym0l' // 清华大学
let subjectId = 'cml98tobp0003g4vb8f2v65ic' // 高等数学

// 工具函数
async function request(url, options = {}) {
  const response = await fetch(`${BASE_URL}${url}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
    },
  })
  const data = await response.json()
  return { status: response.status, data }
}

function log(message, status = 'info') {
  const colors = {
    info: '\x1b[36m', // cyan
    success: '\x1b[32m', // green
    error: '\x1b[31m', // red
    warn: '\x1b[33m', // yellow
    reset: '\x1b[0m',
  }
  const color = colors[status] || colors.info
  console.log(`${color}[${status.toUpperCase()}]${colors.reset} ${message}`)
}

// 测试步骤
async function test1_RegisterAndLogin() {
  log('\n=== 测试 1: 用户注册和登录 ===', 'info')

  // 注册新用户
  const timestamp = Date.now()
  const email = `testuser${timestamp}@example.com`
  const password = 'Test123456'

  const registerResult = await request('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({
      email,
      password,
      name: `测试用户${timestamp}`,
      schoolId,
    }),
  })

  if (registerResult.data.success) {
    log('✓ 用户注册成功', 'success')
    userToken = registerResult.data.data.token
    userId = registerResult.data.data.user.id
  } else {
    log('✗ 用户注册失败: ' + JSON.stringify(registerResult.data.error), 'error')
    return false
  }

  // 登录验证
  const loginResult = await request('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  })

  if (loginResult.data.success) {
    log('✓ 用户登录成功', 'success')
    userToken = loginResult.data.data.token
  } else {
    log('✗ 用户登录失败', 'error')
    return false
  }

  return true
}

async function test2_SubmitMaterials() {
  log('\n=== 测试 2: 用户提交资料 ===', 'info')

  const submitResult = await request('/api/materials/submit', {
    method: 'POST',
    headers: { Authorization: `Bearer ${userToken}` },
    body: JSON.stringify({
      schoolId,
      subjectId,
      textbookEdition: '人教版 2024',
      submissions: [
        {
          type: 'PPT',
          description: '测试PPT课件-' + Date.now(),
          files: [
            {
              fileName: 'test-chapter1.pdf',
              fileUrl: 'https://example.com/test-chapter1.pdf',
              fileSize: 1024000,
            },
          ],
        },
      ],
    }),
  })

  if (submitResult.data.success) {
    log('✓ 资料提交成功', 'success')
    materialId = submitResult.data.data.createdForms[0].materialGroupId
    log(`  资料ID: ${materialId}`, 'info')
  } else {
    log('✗ 资料提交失败: ' + JSON.stringify(submitResult.data.error), 'error')
    return false
  }

  return true
}

async function test3_FirstReviewerLogin() {
  log('\n=== 测试 3: 一审审核员登录 ===', 'info')

  const loginResult = await request('/api/auth/reviewer/login', {
    method: 'POST',
    body: JSON.stringify({ username: 'reviewer_thu', password: 'password123' }),
  })

  if (loginResult.data.success) {
    log('✓ 一审审核员登录成功', 'success')
    firstReviewerToken = loginResult.data.data.token
  } else {
    log('✗ 一审审核员登录失败', 'error')
    return false
  }

  return true
}

async function test4_FirstReview() {
  log('\n=== 测试 4: 一审审核 ===', 'info')

  // 获取待审核列表
  const pendingResult = await request('/api/review/first/pending', {
    headers: { Authorization: `Bearer ${firstReviewerToken}` },
  })

  if (!pendingResult.data.success || pendingResult.data.data.materials.length === 0) {
    log('✗ 获取待审核列表失败', 'error')
    return false
  }

  log(`✓ 获取待审核列表成功，共 ${pendingResult.data.data.materials.length} 条`, 'success')

  // 审核资料
  const reviewResult = await request(`/api/review/first/${materialId}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${firstReviewerToken}` },
    body: JSON.stringify({
      action: 'APPROVE',
      firstReviewNote: '测试审核通过，建议定价50元',
    }),
  })

  if (reviewResult.data.success) {
    log('✓ 一审审核成功', 'success')
  } else {
    log('✗ 一审审核失败: ' + JSON.stringify(reviewResult.data.error), 'error')
    return false
  }

  return true
}

async function test5_SetPricing() {
  log('\n=== 测试 5: 设置定价 ===', 'info')

  const priceResult = await request(`/api/review/first/subject/${subjectId}/complete`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${firstReviewerToken}` },
    body: JSON.stringify({
      isCollectionComplete: false,
      amounts: [
        {
          materialGroupId: materialId,
          firstReviewAmount: 50,
        },
      ],
    }),
  })

  if (priceResult.data.success) {
    log('✓ 设置定价成功', 'success')
    log(`  定价: ¥50`, 'info')
  } else {
    log('✗ 设置定价失败: ' + JSON.stringify(priceResult.data.error), 'error')
    return false
  }

  return true
}

async function test6_SecondReviewerLogin() {
  log('\n=== 测试 6: 二审审核员登录 ===', 'info')

  const loginResult = await request('/api/auth/reviewer/login', {
    method: 'POST',
    body: JSON.stringify({ username: 'reviewer_second', password: 'password123' }),
  })

  if (loginResult.data.success) {
    log('✓ 二审审核员登录成功', 'success')
    secondReviewerToken = loginResult.data.data.token
  } else {
    log('✗ 二审审核员登录失败', 'error')
    return false
  }

  return true
}

async function test7_SecondReviewConfirm() {
  log('\n=== 测试 7: 二审确认 ===', 'info')

  // 获取待确认列表
  const pendingResult = await request(`/api/review/second/pending?schoolId=${schoolId}`, {
    headers: { Authorization: `Bearer ${secondReviewerToken}` },
  })

  if (!pendingResult.data.success || pendingResult.data.data.materials.length === 0) {
    log('✗ 获取待确认列表失败', 'error')
    return false
  }

  log(`✓ 获取待确认列表成功，共 ${pendingResult.data.data.materials.length} 条`, 'success')

  // 确认通过
  const confirmResult = await request(`/api/review/second/${materialId}/confirm`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${secondReviewerToken}` },
    body: JSON.stringify({ action: 'CONFIRM' }),
  })

  if (confirmResult.data.success) {
    log('✓ 二审确认成功', 'success')
    log(`  最终状态: ${confirmResult.data.data.reviewStatus}`, 'info')
  } else {
    log('✗ 二审确认失败: ' + JSON.stringify(confirmResult.data.error), 'error')
    return false
  }

  return true
}

async function test8_ViewStatistics() {
  log('\n=== 测试 8: 查看统计信息 ===', 'info')

  const statsResult = await request(`/api/review/second/statistics?schoolId=${schoolId}`, {
    headers: { Authorization: `Bearer ${secondReviewerToken}` },
  })

  if (statsResult.data.success) {
    log('✓ 获取统计信息成功', 'success')
    const stats = statsResult.data.data.statistics
    log(`  总资料数: ${stats.total}`, 'info')
    log(`  已通过: ${stats.approvedCount}`, 'info')
    log(`  总金额: ¥${stats.totalAmount}`, 'info')
  } else {
    log('✗ 获取统计信息失败: ' + JSON.stringify(statsResult.data.error), 'error')
    return false
  }

  return true
}

async function test9_UserViewMaterials() {
  log('\n=== 测试 9: 用户查看提交的资料 ===', 'info')

  const myMaterialsResult = await request('/api/materials/my', {
    headers: { Authorization: `Bearer ${userToken}` },
  })

  if (myMaterialsResult.data.success) {
    log('✓ 获取我的资料成功', 'success')
    log(`  资料数量: ${myMaterialsResult.data.data.materials.length}`, 'info')

    // 查看最后提交的资料详情
    const lastMaterial = myMaterialsResult.data.data.materials[0]
    if (lastMaterial) {
      log(`  最新资料状态: ${getStatusText(lastMaterial.reviewStatus)}`, 'info')
    }
  } else {
    log('✗ 获取我的资料失败', 'error')
    return false
  }

  return true
}

function getStatusText(status) {
  const statusMap = {
    PENDING_FIRST_REVIEW: '待一审',
    PENDING_SECOND_REVIEW: '待二审',
    APPROVED: '已通过',
    REJECTED: '已拒绝',
  }
  return statusMap[status] || status
}

// 主测试流程
async function runTests() {
  log('\n╔════════════════════════════════════════════════════════════╗', 'info')
  log('║   备考资料上传系统 - 端到端测试                            ║', 'info')
  log('╚════════════════════════════════════════════════════════════╝', 'info')

  const tests = [
    test1_RegisterAndLogin,
    test2_SubmitMaterials,
    test3_FirstReviewerLogin,
    test4_FirstReview,
    test5_SetPricing,
    test6_SecondReviewerLogin,
    test7_SecondReviewConfirm,
    test8_ViewStatistics,
    test9_UserViewMaterials,
  ]

  let passed = 0
  let failed = 0

  for (const test of tests) {
    try {
      const result = await test()
      if (result) {
        passed++
      } else {
        failed++
      }
    } catch (error) {
      log(`✗ 测试出错: ${error.message}`, 'error')
      failed++
    }
  }

  log('\n╔════════════════════════════════════════════════════════════╗', 'info')
  log('║   测试结果                                                  ║', 'info')
  log('╚════════════════════════════════════════════════════════════╝', 'info')
  log(`✓ 通过: ${passed}`, 'success')
  log(`✗ 失败: ${failed}`, failed > 0 ? 'error' : 'info')
  log(`总计: ${passed + failed}`, 'info')

  if (failed === 0) {
    log('\n🎉 所有测试通过！', 'success')
  } else {
    log(`\n⚠️  有 ${failed} 个测试失败`, 'warn')
  }
}

// 运行测试
runTests().catch(console.error)
