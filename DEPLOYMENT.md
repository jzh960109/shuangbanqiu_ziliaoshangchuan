# 备考资料上传系统 - 部署指南

## 目录
- [环境要求](#环境要求)
- [本地开发](#本地开发)
- [生产部署](#生产部署)
- [数据库配置](#数据库配置)
- [环境变量](#环境变量)
- [常见问题](#常见问题)

---

## 环境要求

### 必需软件
- **Node.js**: >= 18.17.0
- **npm**: >= 9.0.0
- **PostgreSQL**: >= 14.0

### 可选软件
- **Git**: 用于版本控制

---

## 本地开发

### 1. 安装依赖

```bash
cd web
npm install
```

### 2. 配置环境变量

创建 `.env` 文件：

```env
# 数据库配置
DATABASE_URL="postgresql://用户名:密码@localhost:5432/数据库名?schema=public"

# JWT 配置
JWT_SECRET="your-secret-key-change-in-production"
JWT_EXPIRES_IN="7d"

# 文件上传配置（如使用云存储）
# UPLOAD_PROVIDER="oss" | "local"
# OSS_REGION="oss-cn-hangzhou"
# OSS_BUCKET="your-bucket"
# OSS_ACCESS_KEY_ID="your-access-key"
# OSS_ACCESS_KEY_SECRET="your-secret"
```

### 3. 初始化数据库

```bash
# 生成 Prisma Client
npm run prisma:generate

# 推送数据库 schema
npm run prisma:push

# 填充初始数据（学校、科目、审核员账户）
npm run prisma:seed
```

### 4. 启动开发服务器

```bash
npm run dev
```

访问：http://localhost:3000

---

## 生产部署

### 方案 1: Vercel 部署（推荐）

1. **连接 Git 仓库**
   - 在 Vercel 导入项目
   - 连接 GitHub/GitLab/Bitbucket 仓库

2. **配置环境变量**
   在 Vercel 项目设置中添加：
   ```
   DATABASE_URL=<PostgreSQL 连接字符串>
   JWT_SECRET=<强密码>
   JWT_EXPIRES_IN=7d
   ```

3. **部署**
   - Vercel 自动检测 Next.js 项目
   - 每次 push 到主分支自动部署

### 方案 2: Docker 部署

创建 `Dockerfile`：

```dockerfile
FROM node:18-alpine AS base

# 安装依赖
FROM base AS deps
WORKDIR /app
COPY package*.json ./
RUN npm ci

# 构建应用
FROM base AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

# 运行应用
FROM base AS runner
WORKDIR /app
ENV NODE_ENV production
COPY --from=builder /app/public ./public
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static

EXPOSE 3000
CMD ["node", "server.js"]
```

构建和运行：

```bash
# 构建镜像
docker build -t exam-material-system .

# 运行容器
docker run -p 3000:3000 \
  -e DATABASE_URL="postgresql://..." \
  -e JWT_SECRET="your-secret" \
  exam-material-system
```

### 方案 3: 传统服务器部署

```bash
# 构建应用
npm run build

# 使用 PM2 运行
npm install -g pm2
pm2 start npm --name "exam-system" -- start

# 保存 PM2 配置
pm2 save
pm2 startup
```

---

## 数据库配置

### PostgreSQL 安装

**Ubuntu/Debian:**
```bash
sudo apt update
sudo apt install postgresql postgresql-contrib
```

**macOS:**
```bash
brew install postgresql
brew services start postgresql
```

**Windows:**
下载安装程序：https://www.postgresql.org/download/windows/

### 创建数据库

```sql
-- 创建数据库
CREATE DATABASE exam_material_system;

-- 创建用户（可选）
CREATE USER exam_user WITH PASSWORD 'your-password';
GRANT ALL PRIVILEGES ON DATABASE exam_material_system TO exam_user;
```

---

## 环境变量

| 变量名 | 说明 | 默认值 | 必需 |
|--------|------|--------|------|
| `DATABASE_URL` | PostgreSQL 连接字符串 | - | ✅ |
| `JWT_SECRET` | JWT 签名密钥 | - | ✅ |
| `JWT_EXPIRES_IN` | Token 过期时间 | 7d | ❌ |
| `NODE_ENV` | 运行环境 | development | ❌ |

### 生产环境建议

1. **JWT_SECRET**: 使用至少 32 字符的强随机字符串
   ```bash
   # 生成随机密钥
   node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
   ```

2. **DATABASE_URL**: 使用连接池配置
   ```
   postgresql://user:pass@host:5432/db?schema=public&connection_limit=10
   ```

---

## 常见问题

### 1. Prisma 连接错误

**问题**: `Error: P1001: Can't reach database server`

**解决**:
- 检查 PostgreSQL 是否运行
- 验证 DATABASE_URL 格式正确
- 确认防火墙允许连接

### 2. JWT 验证失败

**问题**: 登录后请求返回 401

**解决**:
- 确保 JWT_SECRET 在所有环境中一致
- 重启开发服务器加载新的环境变量
- 清除浏览器 localStorage

### 3. 文件上传失败

**问题**: 文件上传返回错误

**解决**:
- 检查文件大小限制（最大 100MB）
- 验证文件类型允许列表
- 确认有足够的磁盘空间

### 4. 构建错误

**问题**: `npm run build` 失败

**解决**:
```bash
# 清除缓存
rm -rf .next node_modules
npm install
npm run build
```

---

## 性能优化建议

### 1. 数据库优化

```sql
-- 创建索引
CREATE INDEX idx_material_group_status ON "MaterialGroup"("reviewStatus");
CREATE INDEX idx_material_group_subject ON "MaterialGroup"("subjectId");
CREATE INDEX idx_material_group_created ON "MaterialGroup"("createdAt" DESC);
```

### 2. Next.js 配置

在 `next.config.ts` 中启用压缩：

```typescript
const nextConfig = {
  compress: true,
  swcMinify: true,
}
```

### 3. CDN 配置

- 静态资源使用 CDN
- API 响应启用缓存（适当端点）

---

## 监控和日志

### 推荐工具

1. **错误追踪**: Sentry
2. **性能监控**: Vercel Analytics
3. **日志管理**: Datadog / LogRocket

### 健康检查端点

```
GET /api/health
```

---

## 备份策略

### 数据库备份

```bash
# 手动备份
pg_dump exam_material_system > backup_$(date +%Y%m%d).sql

# 自动备份（cron）
0 2 * * * pg_dump exam_material_system > /backups/db_$(date +\%Y\%m\%d).sql
```

---

## 安全建议

1. **启用 HTTPS**: 使用 Let's Encrypt 免费证书
2. **CORS 配置**: 限制允许的源
3. **速率限制**: 防止 API 滥用
4. **输入验证**: 已通过 Zod 实现
5. **SQL 注入防护**: 使用 Prisma ORM

---

## 联系支持

如有问题，请查阅：
- Prisma 文档: https://www.prisma.io/docs
- Next.js 文档: https://nextjs.org/docs
- PostgreSQL 文档: https://www.postgresql.org/docs/
