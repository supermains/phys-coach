# 部署到腾讯云 COS + CDN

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

5. CDN 控制台 → **刷新预热** → 刷新 URL：`https://game.你的域名.com/index.html`
   再刷新目录：`https://game.你的域名.com/js/`、`https://game.你的域名.com/css/`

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
curl -I https://game.你的域名.com/                     # 200 text/html
curl -I https://game.你的域名.com/js/engine.js          # 200 application/javascript
curl -I https://game.你的域名.com/css/style.css         # 200 text/css
curl -I https://game.你的域名.com/assets/fonts/Cubic_11.woff2  # 200 font/woff2
```

浏览器：

1. F12 → Network：字体、脚本全部 200，无 MIME 警告；
2. 玩一周、刷新页面，`localStorage` 存档还在；
3. 发版后强制刷新能看到新内容。

---

## CDN 缓存规则（确认已配）

| 路径 | TTL |
|---|---|
| `.html` | 0 秒（不缓存） |
| `.js` / `.css` | 1 小时 |
| `/assets/*` | 30 天 |

每次发版后刷新：`/index.html`、`/js/`、`/css/`。

---

## 注意

- **存档绑定域名**：`localStorage` 按域名隔离，http→https 或换域名会丢存档；上线前定好最终域名。
- 私有桶 + CDN 回源鉴权已配置时，直接上传即可，无需改 COS 权限（coscli 用密钥上传不受 ACL 影响）。
- 如果 Web 字体不加载，检查响应头 `Content-Type` 是否为 `font/woff2`。

---

## 自动部署（GitHub Actions）

推送到 `main` 后自动执行：

```
测试（70 个） → 上传 COS（index.html + js + css + assets） → 刷新 CDN 缓存
```

工作流文件：[`.github/workflows/deploy-cos.yml`](../.github/workflows/deploy-cos.yml)

### 一次性配置（只做一次）

1. 打开仓库 **Settings → Secrets and variables → Actions → New repository secret**；
2. 添加两个 secret：

| Name | Value |
|---|---|
| `COS_SECRET_ID` | 腾讯云 SecretId |
| `COS_SECRET_KEY` | 腾讯云 SecretKey |

3. 建议用**子账号**密钥，只给最小权限：
   - COS：该桶的 `PutObject`、`GetObject`、`HeadObject`、`ListMultipartUploads`、`GetBucket`
   - CDN：`PurgeUrlsCache`、`PurgePathCache`

### 之后

```bash
git push origin main
```

Actions 会自动部署；也可以在仓库 **Actions → deploy-cos → Run workflow** 手动触发。

**没配 secret 时**：工作流不会失败，只打印警告并跳过部署。

### 注意

- 工作流里固定写死了桶名 / 地域 / 域名（在 yml 的 `env` 中），换资源时记得改；
- CDN 刷新用的是 `http://` 地址（本站未启用 HTTPS）；
- 如果 Actions 里 coscli 下载失败（GitHub 网络问题），可把 `Install coscli` 步骤换成 cnb.cool 镜像地址：
  `https://cnb.cool/dailybo/coscli/-/releases/download/v1.0.9/coscli-linux-amd64`
