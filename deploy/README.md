# 部署到腾讯云 COS + CDN

## 当前部署

| 项 | 值 |
|---|---|
| 线上地址 | **https://phy-coach.supermains.site/** |
| COS 桶 | `phy-coach-1310673772`（ap-guangzhou） |
| 协议 | **HTTPS**（Let's Encrypt；HTTP 自动 301 到 HTTPS） |
| 发布命令 | `bash deploy/publish.sh --test` |
| 证书 | Let's Encrypt `phy-coach.supermains.site`，到期 2027-03-27；续期见 `deploy/TLS.md` |
| CDN | HTTPS 开关 on / HTTP2 on / HttpsBilling on / ForceRedirect https 301 |

> 现状（2026-12-27 起）：HTTPS 可访问、资源全部 200 且与本地一致；HTTP 会 301 到 HTTPS。
> ⚠️ 切到 HTTPS 后，旧 `http://` 下的 localStorage 存档属于不同 origin，**不会自动带到 https**（浏览器/旧档都在 http origin）。需要保留旧档时，按 `deploy/TLS.md` 的「旧 HTTP 存档」一节手动导出；新存档都在 https。
> 日常备份：游戏内菜单「存档备份」/ 标题页「导入/导出存档」→ 导出 .json（或复制 JSON）；换设备/清站点数据前先导出一份。导入支持新版导出包、旧版原始存档、从旧 http 页面复制的 JSON。
> 腾讯云 CDN 的 HTTPS 是收费项：本次已开 `HttpsBilling`（按 HTTPS 请求数小额计费），关掉会直接返回 514。

项目是纯静态站，只需要上传 `index.html`、`js/`、`css/`、`assets/` 四个部分。
`tests/`、`tools/`、`design/`、`backup/`、`.git/` 都不需要上传。

---

## 方案 A：控制台拖拽（最快，2 分钟，无需装工具）

1. 打开 COS 控制台 → 你的桶 → **文件列表**
2. 点 **上传文件**，选 `index.html`（放在桶根目录）
3. 点 **上传文件夹**，依次上传 `js`、`css`、`assets`
   - 控制台上传文件夹会保留目录名，正好对应页面里的相对路径
4. 文件列表里点 `index.html` → **详情 → 自定义头部**，添加：

```
Cache-Control: no-cache
```

5. CDN 控制台 → **刷新预热** → 刷新 URL：`http://game.你的域名.com/index.html`
   再刷新目录：`http://game.你的域名.com/js/`、`http://game.你的域名.com/css/`
   （若已启用 HTTPS，则用 `https://` 地址刷新）

---

## 方案 B：coscli 一条命令（推荐，可重复发版）

### 首次安装

**国内网络**（GitHub 可能无法访问，用 cnb.cool 镜像）：

```bash
curl -fL -o ~/.local/bin/coscli \
  "https://cnb.cool/dailybo/coscli/-/releases/download/v1.0.9/coscli-v1.0.9-darwin-arm64"
chmod +x ~/.local/bin/coscli
coscli --version   # v1.0.9
```

其他方式：`brew install tencentyun/coscli/coscli`，或从 GitHub Releases 下载。

配置（密钥只存在本地 `~/.cos.yaml`）：

```bash
coscli config init
# 填 SecretId / SecretKey / bucket / region
```

> 备用方案：`python3 -m pip install --user -i https://mirrors.cloud.tencent.com/pypi/simple coscmd`，
> `deploy-cos.sh` 在没有 coscli 时会自动用 coscmd。

### 发版

```bash
export COS_BUCKET=phys-coach-1250000000
export COS_REGION=ap-guangzhou
export SITE_DOMAIN=game.example.com
bash deploy/deploy-cos.sh
```

脚本会：

1. 上传 `index.html`（带 `Cache-Control: no-cache`）；
2. 递归上传 `js/`、`css/`、`assets/`；
3. 如果装了 `tccli`，自动刷新 CDN 的首页与 js/css 目录。

---

## 上线验收清单

```bash
curl -I https://phy-coach.supermains.site/              # 200 text/html
curl -I https://phy-coach.supermains.site/js/engine.js   # 200 application/javascript
curl -I https://phy-coach.supermains.site/css/style.css  # 200 text/css
curl -I https://phy-coach.supermains.site/assets/fonts/Cubic_11.woff2  # 200 font/woff2
```

浏览器：

1. F12 → Network：字体、脚本全部 200，无 MIME 警告；
2. 玩一周、刷新页面，`localStorage` 存档还在；
3. 发版后强制刷新能看到新内容。

---

## CDN 缓存规则（确认已配）

> ⚠️ **浏览器缓存/发版**：`index.html` 是 no-cache，但 `js/`、`css/` 会被浏览器缓存 1 小时。**每次改 js/css 发版时必须递增 `index.html` 里 `css/js` 引用的 `?v=` 版本号**（当前 `v=13.3`），否则用户会拿到「新按钮 + 旧逻辑」/旧样式。v13.3 就是为此修复。

| 路径 | TTL |
|---|---|
| `.html` | 0 秒（不缓存） |
| `.js` / `.css` | 1 小时 |
| `/assets/*` | 30 天 |

每次发版后刷新：`/index.html`、`/js/`、`/css/`。

---

## 注意

- **存档绑定 origin**：`localStorage` 按「协议+域名」隔离，http→https 或换域名会丢旧档；2026-12-27 已切 https，旧 http 档按 `deploy/TLS.md` 手动导出。
- 私有桶 + CDN 回源鉴权已配置时，直接上传即可，无需改 COS 权限（coscli 用密钥上传不受 ACL 影响）。
- 如果 Web 字体不加载，检查响应头 `Content-Type` 是否为 `font/woff2`。

---

## 本地一键发布（推荐）

```bash
bash deploy/publish.sh            # git push → 上传 COS → 刷新 CDN
bash deploy/publish.sh --test     # 先跑 72 个测试，再推送发布
```

脚本做了四件事：

1. 检查工作区是否干净（有未提交改动会拒绝发布）；
2. （可选）跑 `tests/run-all.mjs`；
3. `git push origin main`；
4. 上传 `index.html` + `js/` + `css/` + `assets/`，并刷新 CDN 的 `/index.html`、`/js/`、`/css/`。

内置了本项目的默认值，可用环境变量覆盖：

```bash
COS_BUCKET=xxx COS_REGION=ap-guangzhou SITE_DOMAIN=xxx bash deploy/publish.sh
```

### 发布前检查

```bash
curl -sI http://phy-coach.supermains.site/ | head -3
```

---

## 需要单独上传时

```bash
export COS_BUCKET=phy-coach-1310673772
export COS_REGION=ap-guangzhou
export SITE_DOMAIN=phy-coach.supermains.site
bash deploy/deploy-cos.sh
```
