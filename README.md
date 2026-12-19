# 梦三国2 · 约战与普通匹配

[打开约战大厅](https://msg2.hym.cc.cd/) · [查看示例房间](https://msg2.hym.cc.cd/?demo=1)

一个面向 PC 和 iPhone 的非官方约战工具。前端使用 React、TypeScript 和 esbuild，静态资源与接口由一个 Cloudflare Worker 提供，房间存入 D1。无需单独的常驻服务器。

## 使用方式

- **约战房间**　填写约战码，可选填 YY 频道。初始 1/10 人，包含房主。
- **普通匹配**　填写游戏中的 4 位数字房间号，例如 `0368`，可选填 YY 频道。初始 1/5 人，包含房主。两种房间独立查重，同一类型不能有两个相同号码的有效房间。
- **找房**　默认按热度从高到低排列，也可以按人数或发布时间排序，支持搜索和只看有 YY 的房间。点房间或“加入房间”会复制号码、增加一次热度，不占位置。请回到游戏中加入，可以继续复制其他号码。复制 YY 不计热度。普通匹配满员后仍可复制房号。
- **我的房间**　统一管理两种房间。房主可以手动调整人数，补填、修改或删除 YY 频道。这些操作不会续期。点击重置等待时间会从当下重新计时 5 分钟，也可提前结束房间。
- **近期失效**　只有房主能看到最近 2 小时内到期或手动结束的房间。恢复时保留类型和原号码，人数和 YY 默认沿用并可修改。恢复后热度从零开始，重新计时 5 分钟。若原号码已被同类型的有效房间占用，需要等它结束。
- **iPhone**　在 Safari 打开在线版，使用“共享”中的“添加到主屏幕”，如有“作为网页 App 打开”选项请打开它。建议先添加到主屏幕，再从图标进入并发布。
- **示例**　没有真实房间时，可在空大厅打开示例看排序。示例只在本机展示，不写入 D1。

发布内容会在公开大厅展示，请勿填写隐私信息。无账号系统，房主权限由当前浏览器的 HttpOnly Cookie 识别。清除网站数据、切换浏览器或设备后可能无法管理原房间。最近复制的 20 条记录保存在本机，可以手动清空。

大厅在前台约每 10 秒同步一次，回到前台会立即同步。倒计时按服务器时间校准，接口也会校验有效期。超过恢复期限即不可见且无法恢复，数据库中的过期记录在后续建房时清理。

## 本地开发

建议使用 Node.js 24 和 npm。在项目根目录执行以下命令，开发服务默认监听 `http://127.0.0.1:5187`。

```sh
npm ci
npm run db:local
npm run dev
```

`npm run dev` 会先生成前端资源。打开 [普通匹配示例](http://127.0.0.1:5187/?mode=match&demo=1) 或 [约战示例](http://127.0.0.1:5187/?mode=duel&demo=1) 进行测试。改动前端后重新运行 `npm run build` 并刷新页面。房间集成测试只面向本地开发服务，需在另一个终端执行。

```sh
npm run check
npm test
node tests/rooms.mjs http://127.0.0.1:5187 --expiry
```

最后一条命令实际等待 5 分钟，检查自然失效与恢复。运行 `npm run offline` 可在 `outputs/` 下生成单文件演示，所有房间都保存在本机，不与线上同步。

## 部署到 Cloudflare

`wrangler.jsonc` 将 `msg2.hym.cc.cd` 绑定到 `msg2duel`，同时保留 `workers.dev` 入口。两个地址共用 D1，但房主身份和最近复制记录按网站分别保存。请用发布时的地址管理已有房间。首次使用时，建议从自定义域名打开并添加到主屏幕。

直接访问 `http://msg2.hym.cc.cd` 时，大厅会自动跳转到 HTTPS 并保留查询参数。如部署到其他域名，请同时更新 `routes` 中的 `pattern`、`zone_name` 和 `worker/index.ts` 中的跳转条件。若仅使用 `workers.dev`，可删除 `routes`。

先使用 Wrangler 登录并确认目标账号。

```sh
npx wrangler login --device
npx wrangler whoami
npx wrangler d1 list
```

仅在账号内没有同名数据库时创建一次。

```sh
npx wrangler d1 create msg2duel-rooms --location apac --update-config=false
```

应用远程迁移后部署 Worker 和静态文件。`0002_room_kind.sql` 为旧房间保留约战类型，旧数据中恰好为 4 位数字的约战码也不会被转为普通匹配。旧版读取接口默认只返回约战记录，新版通过 `GET /api/rooms?kind=all` 同步两种房间。

```sh
npm run db:remote
npm run deploy
```

`scripts/target.mjs` 在当前账号按名称查找 D1，把绑定写入已被 Git 忽略的 `wrangler.local.json`。修改项目或数据库名称请编辑 `wrangler.jsonc`。登录凭据由 Wrangler 管理，请勿提交凭据、本地数据库或生成的部署配置。后续代码推送与发布是独立操作，有新迁移时先运行远程迁移。

## 代码与素材

- `app/` 包含大厅、弹窗和响应式布局，`lib/` 包含排序、有效期和请求逻辑。
- `worker/` 提供 `/api/rooms`，`db/` 和 `migrations/` 定义表结构。
- [设计素材](./设计素材.md) 记录了原创插画的生成说明。页面使用的字体许可见 [OFL](./public/mashan-OFL.txt)。
