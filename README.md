# 组队运动宠 · 游戏化运动激励 MVP

四人组队、每日运动打卡图、全员完成才发饲料、共养宠物（28 成长点 / 四阶段）、排行榜与 22:00 全队提醒。

---

## 一、部署到 Vercel（得到可提交的 https 链接）

### 1. 把代码放到 GitHub

1. 在 [GitHub](https://github.com) 新建一个空仓库（不要勾选自动添加 README，避免推送冲突）。
2. 在本项目根目录执行（把 `你的用户名/仓库名` 换成自己的）：

```bash
git init
git add .
git commit -m "Initial commit"
git branch -M main
git remote add origin https://github.com/你的用户名/仓库名.git
git push -u origin main
```

若本地尚未配置 Git 用户名 / 邮箱，需先 `git config --global user.name` / `user.email`。

### 2. 在 Vercel 导入并构建

1. 打开 [vercel.com](https://vercel.com)，用 GitHub 登录。
2. **Add New… → Project**，选中上述仓库，点 **Import**。
3. **Framework Preset** 选 **Vite**（若未自动识别，手动选 Vite）。
4. 确认构建设置：
   - **Build Command**：`npm run build`
   - **Output Directory**：`dist`
   - **Install Command**：`npm install`（默认即可）
5. 若已准备好 Supabase（见下文第二节），在 **Environment Variables** 中先添加：
   - `VITE_SUPABASE_URL` = 你的 Supabase 项目 URL  
   - `VITE_SUPABASE_ANON_KEY` = 你的 Supabase **anon public** 密钥  
   （变量名必须完全一致，且以 `VITE_` 开头，前端才能读取。）
6. 点击 **Deploy**。完成后首页会给出形如 `https://xxx.vercel.app` 的链接，即可用于提交或分享。

### 3. 后续改代码

每次 `git push` 到 GitHub 后，Vercel 会自动重新部署。若在 Vercel 里**新增或修改了环境变量**，需要在该部署的 **Deployments** 里对最新一条点 **Redeploy**（或推一个空 commit），否则线上仍用旧变量。

---

## 二、配置 Supabase（云端四人组队 + 存图）

未配置这两项时，站点会以**浏览器本地演示模式**运行（数据在 `localStorage`）。配置完成后，同一 Vercel 链接可被多名队员打开，匿名加入队伍、上传打卡图。

### 1. 创建项目并打开匿名登录

1. 打开 [supabase.com](https://supabase.com) 登录，**New project**（选区域、设置数据库密码并等待就绪）。
2. 左侧 **Authentication → Providers**，找到 **Anonymous**，**启用（Enable）** 并保存。  
   （本应用使用匿名登录，不启用则无法创建/加入队伍。）

### 2. 执行数据库与存储脚本

1. 左侧 **SQL Editor → New query**。
2. 打开本仓库文件 [`supabase/migrations/001_init.sql`](supabase/migrations/001_init.sql)，**全选复制**到编辑器中，一次执行（Run）。
3. 若执行报错「对象已存在」，说明曾跑过脚本：需在新空项目执行，或自行在库里删除同名表/策略后重试（课程演示建议新建空项目最省事）。

脚本会创建表 `teams`、`team_members`、`check_ins`、触发器与 RLS，并配置 Storage 桶 **`workouts`**（用于打卡图片）。

### 3. 取得环境变量（给 Vercel 用）

1. 左侧 **Project Settings（齿轮）→ API**。
2. 复制：
   - **Project URL** → 对应环境变量 `VITE_SUPABASE_URL`
   - **Project API keys** 里的 **anon public** → 对应 `VITE_SUPABASE_ANON_KEY`  
   （勿把 `service_role` 填进前端或 Vercel 公开环境变量。）

### 4. 接到 Vercel

把上述两个变量填入 Vercel 项目的 **Settings → Environment Variables**（可对 **Production** / **Preview** 都勾选），保存后 **Redeploy** 一次。

### 5. 自测

1. 用浏览器打开 Vercel 链接，**创建队伍**，记下邀请码。  
2. 换无痕窗口 / 另一浏览器，同一链接下 **加入队伍**，上传打卡图。  
3. 四人各打卡一次后，队伍页应出现饲料增加（由数据库触发器写入）。

---

## 三、本地开发

```bash
npm install
npm run dev
```

本地联调 Supabase：复制 `.env.example` 为 `.env`，填入 `VITE_SUPABASE_URL` 与 `VITE_SUPABASE_ANON_KEY` 后重启 `npm run dev`。

若仅想强制本地演示、忽略 `.env`，可在 `.env` 中设置 `VITE_USE_DEMO=true`。

---

## 四、常见问题

| 现象 | 处理 |
|------|------|
| 线上仍是单机演示、不连库 | 检查 Vercel 是否配置了 `VITE_*` 两项并已 Redeploy；浏览器强刷缓存。 |
| 无法匿名登录 | Supabase 中确认 **Anonymous** 已开启。 |
| 加入队伍 / 上传失败 | SQL 是否完整执行成功；浏览器控制台 Network 里看 Supabase 返回的错误信息。 |
| PowerShell 里 `npm` 报错 | 使用 `npm.cmd`，或执行 `Set-ExecutionPolicy RemoteSigned -Scope CurrentUser`；或换 CMD 终端。 |
