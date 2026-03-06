# 独立开发者 Monorepo 最佳实践：完全独立应用架构

## 核心理念
**默认分离 (Shared Nothing)**。
每个应用都是一个完全独立的“孤岛”，拥有独立的数据库 Schema、独立的用户表、独立的认证系统。

**适用场景：**
- 你正在探索不同的产品方向，这些产品之间业务关联度极低。
- 你可能随时会废弃某个产品，或者将某个产品独立打包卖掉。
- 你不需要复杂的单点登录 (SSO)，用户在不同产品分别注册是可以接受的。

---

## 1. 数据库设计 (Prisma)

**策略：完全隔离的 Schema，各自拥有独立的 User 表**

每个应用只关心自己的 Schema，互不引用。

`apps/timemark/prisma/schema.prisma`:
```prisma
datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
  // 只包含当前应用的 schema
  schemas  = ["time_tracker"] 
}

generator client {
  provider        = "prisma-client-js"
  previewFeatures = ["multiSchema"]
}

// 1. 独立的用户表 (就在 time_tracker schema 下)
model User {
  id       String   @id @default(cuid())
  email    String   @unique
  name     String?
  password String?  // 存密码 hash
  
  // 业务关联
  timeBlocks TimeBlock[] 

  @@schema("time_tracker") 
}

// 2. 独立的 Session 表 (Better Auth 需要)
model Session {
  id        String   @id
  userId    String
  expiresAt DateTime
  // ...
  user      User     @relation(fields: [userId], references: [id])

  @@schema("time_tracker")
}

// 3. 业务表
model TimeBlock {
  id     String @id @default(cuid())
  userId String
  user   User   @relation(fields: [userId], references: [id])
  
  @@schema("time_tracker") 
}
```

**操作命令：**
- `apps/web`: `pnpm prisma db push` (只更新 public schema)
- `apps/timemark`: `pnpm prisma db push` (只更新 time_tracker schema)
- **互不干扰**，就算删了 `time_tracker` schema，`web` 应用也毫不知情。

---

## 2. 认证系统 (Better Auth)

**策略：每个应用独立的 Auth 实例**

不要搞共享配置，每个应用自己配自己的 Auth。

`apps/timemark/src/lib/auth.ts`:
```typescript
import { betterAuth } from "better-auth";
import { db } from "./db"; // 指向 timemark 的 prisma client

export const auth = betterAuth({
  database: db, // 使用自己的数据库连接
  emailAndPassword: {
    enabled: true
  },
  // 简单的 Cookie 配置，不需要跨域共享
  session: {
    cookieCache: {
      enabled: true,
      maxAge: 5 * 60,
    },
  }
});
```

---

## 3. 部署架构

虽然在同一个 Monorepo，但在部署看作完全不同的项目：

- **Web**: `example.com` (连接 Public Schema)
- **Time Tracker**: `tracker.example.com` (连接 Time Tracker Schema)

**优势：**
1.  **极致解耦**：代码、数据、用户完全物理隔离。
2.  **灵活重构**：如果 Time Tracker 火了，你可以直接把 `apps/timemark` 文件夹移出去变成一个新仓库，改一下 DATABASE_URL 就行，没有任何历史包袱。
3.  **安全性**：一个应用被攻破，不会影响其他应用的数据。

---

## 总结
对于独立开发者，**“过早优化是万恶之源”**。
一开始就搞 SSO 和共享用户表会增加极大的复杂度。
**默认分离**是最务实的选择。等你真的有 10 个应用，且用户强烈要求互通时，再做数据迁移合并也不迟。
