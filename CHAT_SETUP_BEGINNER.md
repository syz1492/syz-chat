# SYZ Chat 开放注册版：完整搭建教程

这个版本是**开放注册**：

- 任何人打开网址都能自己注册
- 注册后可以进入公共大厅
- 管理员仍然可以冻结账号、删除消息
- 有每分钟 10 条、每 3 小时 200 条的限流

如果你以后想改回邀请制，教程最后有切换方法。

最终地址类似：

```text
https://syz-chat.netlify.app/
https://syz-chat.netlify.app/admin.html
```

---

## 开始前

准备：

- 一个邮箱
- 一个 Netlify 账号
- 本地的 `chat_site` 文件夹
- 已经建好的 Supabase 项目 `syz-chat`

如果你已经执行过旧的 `schema.sql`，里面可能把新用户默认设成冻结。  
那就要额外执行一次：

```text
chat_site/supabase/open_signup.sql
```

如果还没执行过任何 SQL，直接执行 `schema.sql` 就行。

---

## 第 1 步：确认 Supabase 项目

打开：

```text
https://supabase.com/dashboard
```

项目名应该是：

```text
syz-chat
```

没有就新建一个 Free 项目。

Region 选 Auto，或者 Singapore / Tokyo。

数据库密码生成后保存到记事本。

---

## 第 2 步：运行数据库脚本

进入项目，左侧点 **SQL Editor**。

如果这是第一次配置：

1. 打开 `chat_site/supabase/schema.sql`
2. 全选复制
3. 粘进 SQL Editor
4. 点 **Run**
5. 再运行一次 `chat_site/supabase/update_2026-12.sql`

如果之前已经跑过旧版 schema：

1. 打开 `chat_site/supabase/open_signup.sql`
2. 复制、粘贴、Run
3. 再打开 `chat_site/supabase/upgrade_v2.sql`
4. 复制、粘贴、Run
5. 最后打开 `chat_site/supabase/update_2026-12.sql`
6. 复制、粘贴、Run

`upgrade_v2.sql` 包含私密房间、兑换码、邀请链接和最新修正；`update_2026-12.sql` 包含定时冻结、永久且人数不限的管理员群、公共大厅人数调整，以及消息删除样式所需的最新数据库变更。**旧项目不跑这些，相关功能会用不了。**

公告系统可以在最后单独运行 `chat_site/supabase/announcements.sql`；最新版 `update_2026-12.sql` 已经包含公告表，所以重跑 update 也可以。

图片消息可以单独运行 `chat_site/supabase/images.sql`；最新版 `update_2026-12.sql` 也已包含图片字段和 Storage 策略。

如果只想把普通用户限流从 200 条 / 24 小时改成 200 条 / 3 小时，可以运行 `chat_site/supabase/rate_limit_3h.sql`。

VIP - Viewer 历史消息权限可以运行 `chat_site/supabase/vip_viewer.sql`；最新版 `update_2026-12.sql` 也已包含。

60 天强制删除旧消息可以运行 `chat_site/supabase/retention_60d.sql`；它需要在 `vip_viewer.sql` 之后运行，或者直接重跑最新版 `update_2026-12.sql`。

这个脚本会：

- 建表
- 建 RLS
- 建限流
- 建公共大厅
- 让新注册用户默认是 `active`
- 加私密房间、成员、申请、兑换码
- 加临时房/30天房/永久房
- 加到期自动清理

看到 `Success. No rows returned` 就成功了。

---

## 第 3 步：配置登录网址

左侧点 **Authentication**。

点 **URL Configuration**。

Site URL 填：

```text
https://syz-chat.netlify.app/
```

Redirect URLs 添加：

```text
https://syz-chat.netlify.app/
https://syz-chat.netlify.app/**
http://localhost:8766/
```

点 Save。

如果你最后的 Netlify 域名不是 `syz-chat.netlify.app`，把这里换成实际域名。

---

## 第 4 步：打开注册

左侧：

```text
Authentication → Sign In / Providers → Email
```

确认：

- **Email** 已启用
- **Allow new users to sign up** 打开
- **Confirm email** 建议打开

Confirm email 打开后，用户注册完要先点邮件里的确认链接，才能登录。

Supabase 自带邮件有频率限制，十来个人够用。收不到就检查垃圾箱。

---

## 第 5 步：拿 API Key

左侧最下面点 **Project Settings**（齿轮）。

点 **API Keys**。

复制：

```text
Project URL
Publishable key
```

旧项目显示为：

```text
Project URL
anon public key
```

注意：

- Publishable / anon key 可以放网页
- secret / service_role key 绝对不能放网页

---

## 第 6 步：填 config.js

打开：

```text
chat_site/assets/config.js
```

改成：

```js
window.CHAT_CONFIG = {
  supabaseUrl: "https://你的项目.supabase.co",
  supabaseKey: "你的 publishable key",
  publicRoomId: "00000000-0000-0000-0000-000000000001",
  allowSignup: true,
  usernameDomain: "syz-chat.local"
};
```

`allowSignup: true` 就是开放注册。

`usernameDomain` 用来给没有邮箱的同学做“用户名账号”：登录时输入 `xiaoming`，前端会自动拼成 `xiaoming@syz-chat.local`。

保存。

---

## 第 7 步：部署新的 Netlify 站点

打开：

```text
https://app.netlify.com/drop
```

拖入整个文件夹：

```text
C:\Users\SYZ\Desktop\coder_tool\chat_site
```

注意：

- 这是**新建一个站点**，不要拖进旧的 `syz-game-console`
- 如果你已经有 `syz-chat` 站点，不要用 `/drop` 新建；进现有 `syz-chat` 项目，点 **Drop new files**，再拖 `chat_site`

部署完成后：

1. 项目名改成 `syz-chat`
2. 可见性改成 **Public**
3. 打开：

```text
https://syz-chat.netlify.app/
```

如果名字被占用，换成 `syz-chat-cn` 之类，然后同步修改第 3 步的网址。

---

## 第 8 步：注册自己，设置管理员

### 8.1 注册

打开：

```text
https://syz-chat.netlify.app/
```

点 **注册**，填邮箱和密码。

如果开启了 Confirm email，去邮箱点确认链接，然后回来登录。

### 8.2 设成管理员

回 Supabase → SQL Editor，运行：

```sql
update public.profiles
set role = 'admin', status = 'active'
where id = (
  select id from auth.users
  where email = '你的邮箱'
);
```

把邮箱换成你自己的。

刷新聊天页，右上角会出现“管理”。

---

## 第 9 步：让朋友自己加

把网址发给他们：

```text
https://syz-chat.netlify.app/
```

他们自己点注册，设置密码，确认邮箱，就能进。

不需要你一个个邀请。

### 没有邮箱的同学

在 Supabase 后台手动建一个“用户名账号”：

1. Authentication → Users → **Add user**
2. Email 填：

```text
xiaoming@syz-chat.local
```

3. Password 填一个临时密码
4. 勾选 **Auto Confirm User**
5. 告诉同学：
   - 用户名：`xiaoming`
   - 密码：临时密码

同学打开聊天页，在“用户名或邮箱”里直接输入：

```text
xiaoming
```

密码填临时密码即可登录。前端会自动补成 `xiaoming@syz-chat.local`。

如果 Supabase 不接受 `.local` 域名，把 `config.js` 里的 `usernameDomain` 改成：

```js
usernameDomain: "example.com"
```

然后建账号时用 `xiaoming@example.com`。

> 有邮箱的同学直接用邮箱注册、邮箱登录；没有邮箱的才用这种用户名账号。

---

## 第 10 步：管理

打开：

```text
https://syz-chat.netlify.app/admin.html
```

可以：

- 冻结账号
- 解冻
- 删除消息
- 查看操作记录

冻结后：

- 还能看历史消息
- 不能发新消息
- 不能自己解冻

如果以后要禁止登录，需要服务端 Admin API，目前只做到禁言。

---

## 第 11 步：测试

用两个浏览器或无痕窗口：

1. 管理员发消息
2. 朋友注册并登录
3. 确认能实时收到
4. 管理员在后台冻结朋友
5. 朋友输入框禁用
6. 解冻恢复
7. 删除一条消息，确认显示“已删除”

---

## 以后想改回邀请制

1. Supabase → Authentication → Sign In / Providers → Email
2. 关闭 **Allow new users to sign up**
3. 把 `config.js` 改成：

```js
allowSignup: false
```

4. 重新部署
5. 用 Supabase → Authentication → Users → Invite user 邀请人

数据库里新用户默认还是 `active`，但公开注册已经关闭，陌生人无法自己创建账号。

---

## 开放注册的风险

开放注册意味着：

- 任何拿到网址的人都能注册
- 可能有人发广告、刷屏
- 可能有机器人注册

现在有：

- 邮箱确认（建议开启）
- 每分钟 10 条 / 每 3 小时 200 条
- 管理员冻结
- 管理员删消息
- 审计日志

如果以后被刷，建议：

- 开启 Supabase CAPTCHA
- 改回邀请制
- 配置自定义 SMTP

---

## 常见问题

### 页面显示“聊天室未连接”

`config.js` 没填，或者部署时没上传新的 `config.js`。

### 注册后登录提示“邮箱未验证”

去邮箱点确认链接，再登录；检查垃圾箱。

### 注册后能登录但不能发消息

检查是否执行了 `open_signup.sql`。  
Supabase → Table Editor → profiles → 你的账号 → status 应该是 `active`。

### 管理员页面没有权限

运行第 8.2 步的 SQL，然后刷新。

### 朋友注册提示“当前没有开放注册”

Supabase 里 `Allow new users to sign up` 还是关闭的。

### 朋友注册提示“邮箱已注册”

让他直接登录，或者用忘记密码。

### 收不到确认邮件

- 检查垃圾箱
- Supabase 默认邮件有频率限制
- 等几分钟再试
- 人多了配置自己的 SMTP

### 发消息提示“每分钟最多 10 条”

正常限流，等一分钟。

### 发消息提示“账号已被冻结”

管理员去 `/admin.html` 解冻。

---

## 安全提醒

- 不要把 service_role key 放进 `config.js`
- 管理员账号单独设置强密码
- 开放注册时一定要开邮箱确认
- 不要开放文件上传
- 定期看 `audit_log`
- 被刷时及时改回邀请制
