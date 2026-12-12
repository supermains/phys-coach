# 部署到腾讯云 COS + CDN

纯静态站：`index.html + js/ + css/ + assets/`，无构建步骤。

```
玩家 → https://<你的域名>/（CDN）
          ↓ 回源
       COS 桶（静态网站）
```

## 0. 前置条件

- 域名已完成 **ICP 备案**（子域名即可，如 `game.example.com`）
- 腾讯云账号已实名
- 拿到 **SecretId / SecretKey**（控制台 → 访问管理 CAM → API 密钥）

## 1. 创建 COS 桶

控制台 → 对象存储 COS → 存储桶列表 → 创建：

| 项 | 值 |
|---|---|
| 名称 | `phys-coach-<APPID>` |
| 地域 | `ap-guangzhou`（或离玩家近的） |
| 访问权限 | 公有读私有写（更安全可稍后改私有 + CDN 回源鉴权） |

进入桶 → **基础配置 → 静态网站**：

- 开启；索引文档 `index.html`；错误文档 `index.html`
- 记下静态网站域名（`xxx.cos-website.ap-guangzhou.myqcloud.com`）

## 2. 安装工具（无需 Homebrew）

```bash
./deploy/install-tools.sh     # 下载 coscli 到 .tools/bin/
```

> 刷新 CDN 有两种方式，二选一：
> - **内置脚本（推荐，无需额外依赖）**：填好 `COS_SECRET_ID` / `COS_SECRET_KEY` 后，`deploy.sh --purge` 会自动调用 `deploy/refresh-cdn.py`；
> - `tccli`：`python3 -m pip install --user tccli && tccli configure`。

## 3. 填写配置

```bash
cp deploy/config.example.env deploy/config.env
# 编辑 deploy/config.env：COS_BUCKET / COS_REGION / CDN_DOMAIN
```

`config.env` 已在 `.gitignore` 中，不会提交。

**首次使用 coscli 需要认证**（二选一）：

```bash
# A. 交互式配置（写入 ~/.cos.yaml）
.tools/bin/coscli config init

# B. 在 deploy/config.env 里填 COS_SECRET_ID / COS_SECRET_KEY
```

## 4. 上传

```bash
./deploy/deploy.sh            # 只上传
./deploy/deploy.sh --purge    # 上传并刷新 CDN 缓存
```

刷新缓存也可以单独执行：

```bash
# 用内置 Python 脚本（仅标准库，无需 tccli）
TENCENT_SECRET_ID=xxx TENCENT_SECRET_KEY=yyy \
  python3 deploy/refresh-cdn.py "https://game.example.com/"

# 刷新目录
TENCENT_SECRET_ID=xxx TENCENT_SECRET_KEY=yyy \
  python3 deploy/refresh-cdn.py --dir "https://game.example.com/js/"
```

脚本只上传 `index.html`、`js/`、`css/`、`assets/`，不会传 tests/tools/backup。

## 5. 创建 CDN 域名

控制台 → CDN → 域名管理 → 添加域名：

| 项 | 值 |
|---|---|
| 加速域名 | `game.example.com` |
| 源站类型 | COS 源 → 选上面的桶 |
| 回源协议 | HTTPS |

### HTTPS

SSL 证书 → 申请免费 DV 证书 → 部署到 CDN；CDN 里开启 **强制跳转 HTTPS**、HTTP/2。

### 缓存规则

CDN → 缓存配置：

| 规则 | 缓存时间 |
|---|---|
| `.html` | 0 秒 |
| `.js` / `.css` | 1 小时 |
| `/assets/*` | 30 天 |

> `index.html` 不缓存是硬要求，否则发版后玩家看到的还是旧版本。

### 安全

- 防盗链：Referer 白名单 `*.example.com`
- 开启用量/流量告警

## 6. DNS

```
CNAME  game → <CDN 分配的 CNAME>
```

验证：

```bash
dig game.example.com CNAME +short
curl -I https://game.example.com/
```

## 7. 发版流程

```bash
git push                     # 代码进仓库
./deploy/deploy.sh --purge   # 上传 + 刷新 CDN
```

浏览器强刷（Ctrl/Cmd+Shift+R）确认新版本。

## 8. 验证清单

```bash
curl -I https://game.example.com/                        # 200 text/html
curl -I https://game.example.com/js/engine.js            # 200 application/javascript
curl -I https://game.example.com/assets/fonts/Cubic_11.woff2  # 200 font/woff2
```

浏览器：字体加载正常、无 MIME 报错、刷新后存档仍在。

## 9. 成本

- COS 存储：约 ¥0.1/GB/月（本项目 ~2MB）
- CDN 流量：约 ¥0.2/GB
- 免费 DV 证书：0

小规模访问每月**几块钱**。

## 10. 常见坑

1. **index.html 被缓存** → 更新不生效；必须 0 秒缓存 + 发版刷新。
2. **存档绑定域名**：localStorage 按域名隔离，换域名/换 http→https 存档会丢；上线后尽量别换域名。
3. **woff2 MIME 错误** → 字体不加载；必要时 `coscli cp ... --meta "Content-Type:font/woff2"`。
4. **备案问题** → CDN 添加域名失败时先查备案状态。
5. **公安联网备案**：国内运营网站建议补办。
