# SYZ Chat

一个独立的、开放注册的朋友聊天室。

- 首页：登录 + 公共大厅
- 管理页：冻结账号、删除消息、审计日志
- 后端：Supabase Auth + Postgres + Realtime
- 注册：开放注册，注册后即可进入
- 房间：公共大厅、2 小时临时房、30 天房、管理员永久且人数不限
- 成员：普通房间最多 5 人，扩容码可到 10 人；管理员房不限；群主拉人，成员申请需群主同意
- 兑换码：30 天时长码、扩容码，线下 1 元，绑定用户名，一次性；右下角聊天工具里的“兑换”可查看自己的未使用码并一键使用
- 管理：管理员可查看所有房间，旁听不占名额，消息带“管理员”标签
- 体验：在线状态、未读提醒、桌面通知、提示音、草稿
- 历史消息：所有消息只保留最近 60 天，超期自动强制删除（管理员和 VIP 也一样）；普通用户每个房间只显示最近 100 条；VIP - Viewer（30 天）可查看 60 天内自己所在群聊的全部历史；管理员查看保留范围内的全部消息
- 扩展：深色模式、PWA、消息搜索、简单表情消息、图片消息、站点公告、邀请链接、群主转让
- 账号：用户名或邮箱登录、修改密码（需验证旧密码）、邮箱找回密码、退出所有设备
- 管理：定时冻结（分钟/小时/天）、管理员在线状态可隐藏、永久且人数不限的管理员群
- 休闲：8×8 扫雷、8×8 贪吃蛇、井字棋、8×8 2048
- 指令：`/dice`、`/coin`、`/rps`、`/开心`、`/伤心`、`/生气`、`/满足`、`/8ball`、`/help`，结果作为聊天消息保存

## 文件

```text
index.html              聊天室首页
admin.html              管理页
assets/app.js           聊天逻辑
assets/admin.js         管理逻辑
assets/config.js        Supabase 配置
assets/base.css         页面基础样式
assets/chat.css         聊天室样式
assets/admin.css        管理页样式
assets/theme.js         深色模式早期加载
assets/vendor/          Supabase JS
supabase/schema.sql     数据库、RLS、限流（新项目，已含私聊迁移）
supabase/private_rooms.sql 私密房间迁移
supabase/reactions.sql   旧版表情回应迁移（现在前端已不显示）
supabase/invites.sql     房间邀请链接迁移
supabase/upgrade_v2.sql  旧项目一次性升级（推荐）
supabase/update_2026-12.sql 定时冻结、永久群、无限人数等最新迁移
supabase/announcements.sql 公告系统迁移（可单独运行）
supabase/images.sql      图片消息迁移（Storage 私有桶 + 签名 URL）
supabase/rate_limit_3h.sql 普通用户限流改为 200 条 / 3 小时
supabase/vip_viewer.sql  VIP - Viewer 历史消息权限（30 天）
supabase/retention_60d.sql 60 天强制删除旧消息和旧图片
supabase/open_signup.sql 已建旧库时改成开放注册
CHAT_SETUP_BEGINNER.md  零基础搭建教程
UPDATE_2026-12.md       本次改动清单和测试步骤
```

## 部署

先按 [CHAT_SETUP_BEGINNER.md](CHAT_SETUP_BEGINNER.md) 配好 Supabase。已有项目还要在 SQL Editor 跑一次 `supabase/private_rooms.sql` 和最新的 `supabase/update_2026-12.sql`。

然后把整个 `chat_site` 文件夹拖到现有 `syz-chat` 项目的 **Drop new files**。没有站点时才去 Netlify Drop 新建。

不要把聊天站拖进旧的 `syz-game-console` 项目。
