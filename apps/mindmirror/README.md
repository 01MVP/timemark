# AI 语音时间记录应用

通过语音快速记录时间分配，AI 自动生成时间轴和复盘洞察。

**这是一个可复用的模板项目**，展示了如何在 monorepo 中快速创建独立的 AI 应用，包含完整的认证、数据库隔离、AI 集成等功能。

## 📋 目录

- [功能特性](#功能特性)
- [技术栈](#技术栈)
- [快速开始](#快速开始)
- [项目结构](#项目结构)
- [核心功能说明](#核心功能说明)
- [🔥 如何复用此模板创建新应用](#-如何复用此模板创建新应用)
- [数据库设计](#数据库设计)
- [API 接口](#api-接口)
- [部署指南](#部署指南)
- [常见问题](#常见问题)

## 功能特性

- 🎤 **语音录入**：通过浏览器录音，自动转文字并解析时间信息
- 🤖 **AI 解析**：自动识别时间段、活动内容和分类
- 📊 **时间轴可视化**：24 小时纵向时间轴，直观展示时间分配
- ⚠️ **空白段检测**：自动检测空白时间段（>= 20 分钟），提醒补录
- 📈 **数据统计**：分类统计、时长占比、空白时长等
- 📱 **手机号登录**：基于 Better Auth 的手机号验证码登录
- 📝 **日报生成**：AI 自动生成每日总结、亮点和建议
- 📅 **历史记录**：按日期查看历史时间记录

## 技术栈

- **前端**：Next.js 16 (App Router) + React 19 + TypeScript
- **后端**：Hono (API Routes)
- **数据库**：PostgreSQL (多 schema 隔离)
- **ORM**：Prisma 7 (使用 PostgreSQL 驱动适配器)
- **AI**：
  - DashScope ASR (阿里云语音识别)
  - DeepSeek (时间解析和日报生成)
- **认证**：Better Auth (手机号登录)
- **UI**：Tailwind CSS + shadcn/ui
- **包管理**：pnpm (monorepo)

## 快速开始

### 前置要求

- Node.js >= 20
- pnpm >= 8
- PostgreSQL 数据库

### 1. 安装依赖

```bash
# 在项目根目录执行
pnpm install
```

### 2. 配置环境变量

```bash
# 复制环境变量模板
cd apps/timemark
cp .env.example .env.local

# 编辑 .env.local，填入实际配置
```

**必需的环境变量：**

```bash
# 数据库连接（与主应用共享同一数据库，但使用不同 schema）
DATABASE_URL=postgresql://user:password@host:port/database

# Better Auth 配置（复用主应用配置）
BETTER_AUTH_SECRET=your-secret-key
BETTER_AUTH_URL=http://localhost:3001

# DashScope ASR 配置（阿里云语音识别）
DASHSCOPE_API_KEY=your-dashscope-api-key
DASHSCOPE_ASR_HTTP_URL=https://dashscope.aliyuncs.com/api/v1/services/audio/asr/transcription
DASHSCOPE_ASR_MODEL=qwen3-asr-flash
DASHSCOPE_ASR_ENABLE_ITN=true

# AI 配置（用于时间解析和日报生成）
OPENAI_API_KEY=your-openai-api-key
OPENAI_BASE_URL=https://api.openai.com/v1
OPENAI_MODEL=deepseek-v3.1

# 站点配置
NEXT_PUBLIC_SITE_URL=http://localhost:3001
```

### 3. 初始化数据库

```bash
# 创建 time_tracker schema（数据隔离）
psql $DATABASE_URL -c "CREATE SCHEMA IF NOT EXISTS time_tracker;"

# 生成 Prisma Client
pnpm prisma:generate

# 推送 schema 到数据库（开发环境）
pnpm prisma:push

# 或者创建迁移（生产环境）
pnpm prisma:migrate
```

### 4. 启动开发服务器

```bash
pnpm dev
```

访问 http://localhost:3001

### 5. 首次使用

1. 访问 http://localhost:3001/auth/login
2. 输入手机号获取验证码
3. 输入验证码登录
4. 开始使用语音记录时间

## 项目结构

```
apps/timemark/
├── prisma/
│   ├── schema.prisma          # 数据库 schema（time_tracker schema）
│   └── prisma.config.ts       # Prisma 7 配置文件
├── src/
│   ├── app/                   # Next.js App Router
│   │   ├── api/               # API 路由
│   │   │   ├── auth/          # Better Auth 路由
│   │   │   └── [[...route]]/  # Hono API 挂载点
│   │   ├── auth/              # 认证页面
│   │   │   └── login/         # 手机号登录页面
│   │   ├── history/           # 历史记录页面
│   │   ├── layout.tsx         # 根布局（包含认证提供者）
│   │   ├── page.tsx           # 首页（今日时间轴）
│   │   └── globals.css        # 全局样式
│   ├── server/                # Hono 后端
│   │   ├── app.ts             # Hono 应用入口
│   │   ├── routes/            # API 路由
│   │   │   ├── voice.ts       # 语音识别路由
│   │   │   ├── time-blocks.ts # 时间块管理路由
│   │   │   └── reports.ts     # 日报生成路由
│   │   ├── middleware/        # 中间件
│   │   │   └── auth.ts        # 认证中间件
│   │   └── lib/               # 服务端工具
│   │       ├── speech.ts      # Whisper 集成
│   │       └── time-parser.ts # 时间解析逻辑
│   ├── components/            # React 组件
│   │   ├── auth-provider.tsx  # 认证提供者
│   │   ├── voice-recorder.tsx # 语音录制组件
│   │   ├── timeline-view.tsx  # 时间轴可视化
│   │   └── daily-report.tsx   # 日报展示
│   ├── hooks/                 # React Hooks
│   │   ├── use-time-blocks.ts # 时间块数据
│   │   └── use-daily-report.ts# 日报数据
│   ├── lib/                   # 工具函数
│   │   ├── db.ts              # Prisma 客户端（使用 PG 适配器）
│   │   ├── auth-client.ts     # Better Auth 客户端
│   │   └── utils.ts           # 通用工具
│   ├── types/                 # TypeScript 类型
│   │   └── index.ts
│   └── generated/             # Prisma 生成的客户端
│       └── client/
├── package.json
├── tsconfig.json
├── next.config.ts
├── tailwind.config.ts
├── .env.example
└── README.md
```

## 核心功能说明

### 1. 手机号登录

本应用使用 Better Auth 的手机号登录插件，支持：

- 手机号验证码登录（默认且唯一的登录方式）
- 验证码有效期 5 分钟
- 最多 3 次验证尝试

**配置说明：**

Better Auth 配置位于 `src/lib/auth.ts`，这是一个**完全独立的认证系统**，不依赖主应用。

**登录流程：**

1. 用户访问 `/auth/login`
2. 输入手机号（支持 +86 或直接输入 11 位数字）
3. 点击"获取验证码"，系统发送短信（开发环境会在控制台打印验证码）
4. 输入 6 位验证码
5. 验证成功后自动登录并跳转到首页

**注意：** 本应用的用户系统与主应用完全独立，用户需要在本应用中单独注册和登录。

### 2. 数据库完全隔离

本应用使用 PostgreSQL 独立 schema 实现完全的数据隔离：

- **`time_tracker` schema**：包含所有应用数据（User、Session、TimeBlock、DailyReport）

**优势：**

- ✅ 数据完全隔离，不影响主应用
- ✅ 独立的用户系统，安全性更高
- ✅ 使用同一数据库连接，无需额外配置
- ✅ 易于备份和迁移
- ✅ 可以独立部署到不同的域名

**Prisma 配置：**

```prisma
datasource db {
  provider = "postgresql"
  schemas  = ["time_tracker"]  // 只使用一个独立的 schema
}

// 独立的 User 表
model User {
  id String @id @default(cuid())
  phoneNumber String @unique
  // ...
  @@schema("time_tracker")
}

// 独立的 Session 表
model Session {
  id String @id @default(cuid())
  // ...
  @@schema("time_tracker")
}

// 业务表
model TimeBlock {
  id String @id @default(cuid())
  // ...
  @@schema("time_tracker")
}
```

**注意：** 如果你需要实现单点登录（SSO），可以参考 `docs/MONOREPO_BEST_PRACTICES.md` 中的"单域名多应用架构"方案。

### 3. Prisma 7 驱动适配器

Prisma 7 要求使用驱动适配器连接数据库。本应用使用 `@prisma/adapter-pg`：

```typescript
import { PrismaClient } from "../generated/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const adapter = new PrismaPg(pool);

export const db = new PrismaClient({ adapter });
```

### 4. AI 集成

**语音识别（DashScope ASR）：**

```typescript
import { createDashScopeAsrClient } from "@community/lib-server/asr";

const asrClient = createDashScopeAsrClient({
  apiKey: process.env.DASHSCOPE_API_KEY,
  endpoint: process.env.DASHSCOPE_ASR_HTTP_URL,
  model: process.env.DASHSCOPE_ASR_MODEL ?? "qwen3-asr-flash",
  enableItn: process.env.DASHSCOPE_ASR_ENABLE_ITN === "true",
});

export async function transcribeAudio(audioFile: File | Blob): Promise<string> {
  // Upload audio to COS/S3
  const audioUrl = await uploadAudioToCos(audioFile);

  // Transcribe using DashScope
  const { transcript } = await asrClient.transcribeAudioUrl(audioUrl, {
    systemPrompt: "请准确转写用户音频内容。",
  });

  return transcript;
}
```

**时间解析（DeepSeek）：**

复用 `@community/lib-server/ai` 的 `generateObject` 函数，使用 Zod schema 定义返回格式。

## 🔥 如何复用此模板创建新应用

这是本 README 的核心部分！以下是详细的步骤，教你如何基于此模板快速创建新的 AI 应用。

### 步骤 1：复制项目目录

```bash
# 在 monorepo 根目录执行
cp -r apps/timemark apps/your-new-app

# 进入新应用目录
cd apps/your-new-app
```

### 步骤 2：修改项目配置

#### 2.1 修改 `package.json`

```json
{
  "name": "your-new-app",  // 修改应用名称
  "version": "1.0.0",
  "scripts": {
    "dev": "dotenv -c -- pnpm prisma generate && next dev --turbopack --port 3002",  // 修改端口号
    // ... 其他脚本保持不变
  }
}
```

#### 2.2 修改 `.env.example` 和 `.env.local`

```bash
# 修改端口号和站点 URL
NEXT_PUBLIC_SITE_URL=http://localhost:3002
BETTER_AUTH_URL=http://localhost:3002

# 其他配置保持不变（共享数据库连接）
DATABASE_URL=postgresql://...
```

### 步骤 3：配置数据库 Schema

#### 3.1 修改 `prisma/schema.prisma`

```prisma
datasource db {
  provider = "postgresql"
  schemas  = ["public", "your_new_schema"]  // 修改 schema 名称
}

// 引用 public schema 的 User 表（保持不变）
model User {
  id String @id @default(cuid())
  // ...
  @@schema("public")
}

// 你的新模型（修改 schema 名称）
model YourModel {
  id String @id @default(cuid())
  // ... 你的字段
  @@schema("your_new_schema")  // 使用新的 schema 名称
}
```

#### 3.2 创建数据库 Schema

```bash
# 连接到数据库
psql $DATABASE_URL

# 创建新的 schema
CREATE SCHEMA IF NOT EXISTS your_new_schema;

# 退出
\q
```

#### 3.3 生成 Prisma Client

```bash
pnpm prisma:generate
pnpm prisma:push
```

### 步骤 4：修改应用内容

#### 4.1 更新 `src/app/layout.tsx`

```tsx
export const metadata: Metadata = {
  title: "你的应用名称",
  description: "你的应用描述",
};
```

#### 4.2 修改业务逻辑

- 删除或修改 `src/server/routes/` 中的路由文件
- 删除或修改 `src/components/` 中的组件
- 删除或修改 `src/hooks/` 中的 hooks
- 根据你的需求添加新的功能

#### 4.3 保留的核心文件（建议不要删除）

- `src/lib/db.ts` - Prisma 客户端配置
- `src/lib/auth-client.ts` - Better Auth 客户端
- `src/server/middleware/auth.ts` - 认证中间件
- `src/components/auth-provider.tsx` - 认证提供者
- `src/app/api/auth/[...all]/route.ts` - Better Auth API 路由
- `src/app/auth/login/page.tsx` - 登录页面

### 步骤 5：安装依赖并启动

```bash
# 在 monorepo 根目录执行
pnpm install

# 启动新应用
cd apps/your-new-app
pnpm dev
```

访问 http://localhost:3002（或你配置的端口）

### 步骤 6：部署到 Zeabur

#### 6.1 在 Zeabur 中创建新服务

- **Service Name**: your-new-app
- **Root Directory**: `apps/your-new-app`
- **Build Command**: `pnpm build`
- **Start Command**: `pnpm start`
- **Port**: 3000

#### 6.2 配置环境变量

在 Zeabur 服务设置中添加：

```bash
DATABASE_URL=postgresql://...
BETTER_AUTH_SECRET=...
BETTER_AUTH_URL=https://your-new-app.zeabur.app
OPENAI_API_KEY=...
OPENAI_BASE_URL=...
OPENAI_MODEL=deepseek-v3.1
NEXT_PUBLIC_SITE_URL=https://your-new-app.zeabur.app
```

#### 6.3 设置 Watch Paths（可选）

```
apps/your-new-app/**
packages/**
```

### 模板化的关键点总结

1. **独立的 Prisma Schema**：每个应用有自己的 `prisma/schema.prisma`，使用独立的 PostgreSQL schema
2. **复用共享包**：最大化使用 `packages/` 下的代码（认证、AI、UI）
3. **标准化配置**：所有配置文件保持一致的结构
4. **数据隔离**：使用 PostgreSQL 多 schema 实现完全隔离
5. **认证复用**：直接使用主应用的 Better Auth 配置
6. **端口隔离**：每个应用使用不同的端口号

## 数据库设计

### 核心表结构

#### TimeBlock（时间块）

| 字段 | 类型 | 说明 |
|------|------|------|
| id | String | 主键 |
| userId | String | 用户 ID（外键到 public.User） |
| startTime | DateTime | 开始时间 |
| endTime | DateTime? | 结束时间（可选） |
| duration | Int? | 时长（分钟） |
| audioUrl | String? | 音频文件 URL |
| transcript | String | 语音转文字 |
| activity | String | 活动内容 |
| category | String? | 分类（工作/学习/休息等） |
| tags | String[] | 标签数组 |
| isGap | Boolean | 是否是空白段 |
| confidence | Float? | AI 解析置信度 |
| createdAt | DateTime | 创建时间 |
| updatedAt | DateTime | 更新时间 |

#### DailyReport（日报）

| 字段 | 类型 | 说明 |
|------|------|------|
| id | String | 主键 |
| userId | String | 用户 ID（外键到 public.User） |
| date | Date | 日期 |
| totalMinutes | Int | 总时长（分钟） |
| workMinutes | Int | 工作/学习时长 |
| breakMinutes | Int | 休息时长 |
| gapMinutes | Int | 空白时长 |
| summary | String | AI 生成的总结 |
| highlights | String[] | 亮点列表 |
| suggestions | String[] | 建议列表 |
| createdAt | DateTime | 创建时间 |
| updatedAt | DateTime | 更新时间 |

### 索引设计

```prisma
@@index([userId, startTime])  // 按用户和时间查询
@@index([userId, createdAt])  // 按用户和创建时间查询
@@unique([userId, date])      // 每个用户每天只有一份日报
```

## API 接口

### 认证相关

```
POST /api/auth/phone-number/send-verification-code
POST /api/auth/phone-number/verify
GET  /api/auth/session
POST /api/auth/sign-out
```

### 语音识别

```
POST /api/voice/transcribe
Content-Type: multipart/form-data

Body:
- audio: File (audio/webm)

Response:
{
  "success": true,
  "transcript": "我今天2点到3点半写方案",
  "parsed": {
    "startTime": "2026-02-15T14:00:00.000Z",
    "endTime": "2026-02-15T15:30:00.000Z",
    "activity": "写方案",
    "category": "工作",
    "tags": ["方案"]
  }
}
```

### 时间块管理

```
GET    /api/time-blocks?date={YYYY-MM-DD}
POST   /api/time-blocks
PATCH  /api/time-blocks/{id}
DELETE /api/time-blocks/{id}
```

**注意**：所有 API 都需要认证，userId 从 session 中自动获取。

### 日报生成

```
GET    /api/reports?date={YYYY-MM-DD}
DELETE /api/reports/{id}
```

## 部署指南

### Zeabur 部署

1. **创建新服务**
   - 在 Zeabur 中创建新服务
   - 连接 GitHub 仓库
   - 设置 Root Directory: `apps/timemark`

2. **配置构建**
   - Build Command: `pnpm build`
   - Start Command: `pnpm start`
   - Port: 3000

3. **配置环境变量**
   ```bash
   DATABASE_URL=postgresql://...
   BETTER_AUTH_SECRET=...
   BETTER_AUTH_URL=https://your-domain.com
   DASHSCOPE_API_KEY=...
   DASHSCOPE_ASR_HTTP_URL=https://dashscope.aliyuncs.com/api/v1/services/audio/asr/transcription
   DASHSCOPE_ASR_MODEL=qwen3-asr-flash
   DASHSCOPE_ASR_ENABLE_ITN=true
   OPENAI_API_KEY=...
   OPENAI_BASE_URL=...
   OPENAI_MODEL=deepseek-v3.1
   NEXT_PUBLIC_SITE_URL=https://your-domain.com
   S3_ACCESS_KEY_ID=...
   S3_SECRET_ACCESS_KEY=...
   S3_ENDPOINT=...
   S3_REGION=...
   NEXT_PUBLIC_S3_ENDPOINT=...
   ```

4. **数据库迁移**
   ```bash
   # 在 Zeabur 控制台执行
   pnpm prisma:migrate
   ```

### Docker 部署（可选）

```dockerfile
FROM node:20-alpine AS base
RUN npm install -g pnpm

FROM base AS deps
WORKDIR /app
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile

FROM base AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN pnpm prisma:generate
RUN pnpm build

FROM base AS runner
WORKDIR /app
ENV NODE_ENV production
COPY --from=builder /app/public ./public
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static

EXPOSE 3000
CMD ["node", "server.js"]
```

## 常见问题

### 1. 麦克风权限被拒绝

**问题**：浏览器提示"无法访问麦克风"

**解决方案**：
- 检查浏览器设置，允许网站访问麦克风
- 确保使用 HTTPS 或 localhost（浏览器安全限制）
- Chrome: 设置 → 隐私和安全 → 网站设置 → 麦克风

### 2. 语音识别失败

**问题**：提示"语音识别失败"

**解决方案**：
- 检查 `OPENAI_API_KEY` 是否正确
- 检查 `OPENAI_BASE_URL` 是否可访问
- 查看浏览器控制台错误信息
- 确认音频文件格式正确（audio/webm）

### 3. 数据库连接失败

**问题**：提示"Failed to connect to database"

**解决方案**：
- 检查 `DATABASE_URL` 是否正确
- 确保数据库服务正常运行
- 检查 `time_tracker` schema 是否已创建
- 验证数据库用户权限

### 4. Prisma Client 生成失败

**问题**：`pnpm prisma:generate` 报错

**解决方案**：
- 检查 `prisma/schema.prisma` 语法是否正确
- 确保安装了 `@prisma/adapter-pg` 和 `pg` 包
- 删除 `src/generated/client` 目录后重新生成
- 检查 Prisma 版本是否为 7.x

### 5. 手机号登录失败

**问题**：无法收到验证码或验证失败

**解决方案**：
- 检查短信服务配置（腾讯云 SMS）
- 确认手机号格式正确（+86 或 11 位数字）
- 查看服务器日志中的错误信息
- 验证 Better Auth 配置是否正确

### 6. 构建失败

**问题**：`pnpm build` 报错

**解决方案**：
- 运行 `pnpm prisma:generate` 生成 Prisma Client
- 检查 TypeScript 类型错误：`pnpm type-check`
- 清理缓存：`rm -rf .next node_modules && pnpm install`
- 检查环境变量是否完整

### 7. 多 Schema 配置问题

**问题**：Prisma 无法识别多个 schema

**解决方案**：
- 确保 PostgreSQL 版本 >= 12
- 检查 `prisma/schema.prisma` 中的 `schemas` 配置
- 手动创建 schema：`CREATE SCHEMA IF NOT EXISTS time_tracker;`
- 确认数据库用户有创建 schema 的权限

## 开发指南

### 添加新功能

1. **添加新的 API 路由**
   ```bash
   # 创建新路由文件
   touch src/server/routes/your-feature.ts

   # 在 src/server/app.ts 中注册路由
   ```

2. **添加新的数据模型**
   ```bash
   # 编辑 prisma/schema.prisma
   # 添加新模型，记得加上 @@schema("time_tracker")

   # 生成并推送
   pnpm prisma:generate
   pnpm prisma:push
   ```

3. **添加新的 React 组件**
   ```bash
   # 创建组件文件
   touch src/components/your-component.tsx
   ```

### 代码规范

- 使用 Biome 进行代码格式化和 linting
- 遵循 Conventional Commits 规范
- TypeScript 严格模式
- 使用 tabs 缩进（size 4）
- 组件使用 PascalCase，函数使用 camelCase

### 测试

```bash
# 类型检查
pnpm type-check

# Linting
pnpm lint

# 格式化
pnpm format
```

## 技术亮点

1. **Prisma 7 驱动适配器**：使用最新的 Prisma 7 特性，通过 PostgreSQL 驱动适配器连接数据库
2. **多 Schema 数据隔离**：在同一数据库中实现完全的数据隔离
3. **Better Auth 集成**：复用主应用的认证系统，支持手机号登录
4. **AI 集成**：Whisper 语音识别 + DeepSeek 智能解析
5. **Monorepo 架构**：充分复用共享包，减少重复代码
6. **类型安全**：全栈 TypeScript，Prisma 自动生成类型
7. **现代化技术栈**：Next.js 16 + React 19 + Hono

## 路线图

- [x] 语音录入和 AI 解析
- [x] 时间轴可视化
- [x] 空白段检测
- [x] 手机号登录
- [x] 历史记录页面
- [x] 日报生成功能
- [ ] 周/月统计报表
- [ ] 导出功能（CSV/图片）
- [ ] 快捷标签（最近使用的活动）
- [ ] PWA 支持（离线使用）
- [ ] 数据分析和洞察

## 许可证

MIT

## 贡献

欢迎提交 Issue 和 Pull Request！

## 联系方式

如有问题，请在 GitHub 上提交 Issue。
