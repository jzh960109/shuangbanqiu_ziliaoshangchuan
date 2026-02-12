# 备考资料上传系统

一个基于 Next.js 15 + Prisma + PostgreSQL 的资料审核系统，支持用户提交、一审审核、二审确认的完整工作流。

---

## 功能特性

### 用户功能
- ✅ 用户注册/登录
- ✅ 提交备考资料（PPT、试卷、其他）
- ✅ 查看我的资料及审核状态
- ✅ 资料详情查看

### 一审审核员功能
- ✅ 审核员登录
- ✅ 查看待审核列表
- ✅ 审核（通过/拒绝）资料
- ✅ 添加审核备注
- ✅ 按科目设置定价
- ✅ 标记科目收集完成
- ✅ 查看科目统计数据

### 二审审核员功能
- ✅ 按学校选择查看
- ✅ 查看待确认列表
- ✅ 确认/拒绝一审结果
- ✅ 查看学校和科目统计

---

## 技术栈

| 类别 | 技术 |
|------|------|
| 前端框架 | Next.js 15 (App Router) |
| UI 样式 | Tailwind CSS |
| 数据库 ORM | Prisma 7.0 |
| 数据库 | PostgreSQL 14+ |
| 认证 | JWT (jsonwebtoken) |
| 密码加密 | bcrypt |
| 表单验证 | Zod |
| 运行环境 | Node.js 18+ |

---

## 快速开始

### 1. 安装依赖

```bash
npm install
```

### 2. 配置环境变量

创建 `.env` 文件：

```env
DATABASE_URL="postgresql://user:password@localhost:5432/exam_material?schema=public"
JWT_SECRET="your-secret-key-min-32-chars"
JWT_EXPIRES_IN="7d"
```

### 3. 初始化数据库

```bash
# 生成 Prisma Client
npx prisma generate

# 推送 schema 到数据库
npx prisma db push

# 填充初始数据
npx prisma db seed
```

### 4. 启动开发服务器

```bash
npm run dev
```

访问：http://localhost:3000

---

## 测试账户

### 一审审核员
| 用户名 | 密码 | 学校 |
|--------|------|------|
| reviewer_thu | password123 | 清华大学 |
| reviewer_pku | password123 | 北京大学 |
| reviewer_fudan | password123 | 复旦大学 |

### 二审审核员
| 用户名 | 密码 |
|--------|------|
| reviewer_second | password123 |

---

## 端到端测试

运行完整工作流测试：

```bash
node test-workflow.js
```

---

## 部署指南

详细部署说明请查看：[DEPLOYMENT.md](./DEPLOYMENT.md)

---

## 开发命令

```bash
# 开发服务器
npm run dev

# 构建生产版本
npm run build

# 启动生产服务器
npm start

# Prisma 相关
npx prisma generate      # 生成客户端
npx prisma db push       # 推送 schema
npx prisma db seed       # 填充数据
npx prisma studio        # 数据库管理界面
```

---

## 许可证

MIT
