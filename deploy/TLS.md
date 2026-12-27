# HTTPS / 证书 / 旧 HTTP 存档

（2026-12-27 首次启用 HTTPS 后记录；证书、acme.sh、私钥都在 `deploy/.tls/`，已 gitignore，**绝不提交**。）

## 当前状态
| 项 | 值 |
|---|---|
| 域名 | `phy-coach.supermains.site` |
| 证书 | Let's Encrypt（EC-384，fullchain），签发 2026-12-27 11:31 UTC，**到期 2027-03-27 03:31 UTC** |
| 腾讯云 SSL CertificateId | `dSqRljDo` |
| CDN | `Https.Switch=on`、`Http2=on`、`HttpsBilling.Switch=on`、`ForceRedirect=https/301` |
| 控制台 | CDN → 域名管理 → HTTPS 配置；SSL 证书管理 → `phy-coach.supermains.site LE 2026-12` |
| 续期材料 | `deploy/.tls/acme-home/`（acme.sh 账户/证书/私钥）、`deploy/.tls/acme.sh/`（acme.sh 源码） |

## 为什么之前像“挂了”
1. 站点原先只有 HTTP；Chrome/Edge 的 HTTPS-First 会自动把 HTTP 升级成 HTTPS。
2. CDN 的 HTTPS 开关是 off，443 上是腾讯默认证书 `*.cdn.myqcloud.com` → 浏览器报「连接不是专用连接」。
3. 只开 SSL 还不够：腾讯云 CDN 的 `HttpsBilling.Switch` 必须为 `on`，否则边缘直接返回 **514**（不是源站/COS 挂了；HTTP 一直 200，资源与本地一致）。
4. 打开 SSL + HttpsBilling 后，HTTPS 200；再把 ForceRedirect 设为 `https/301`，HTTP 自动跳 HTTPS。

## 续期（证书 90 天；建议 2027-02 中旬前处理）
> acme.sh 的证书到期前 30 天左右可 renew；`deploy/.tls/acme-home` 已保存账户与 DNSPod 自动验证配置。
> `Tencent_SecretId/Key` 会从 `~/.tccli/default.credential` 读取，不写进仓库。

```bash
cd /Users/mac/Documents/deepseek-harness/default-workspace
export HOME="$PWD/deploy/.tls/acme-home"
# 1) 续期（DNS-01 通过腾讯云 DNSPod API 自动加 TXT）
bash deploy/.tls/acme.sh/acme.sh --home "$HOME" --renew -d phy-coach.supermains.site --ecc
# 2) 上传新证书到腾讯云 SSL（tccli 需要能写日志；若报 ~/.tccli/log 权限错，见下面的临时 HOME 做法）
eval "$(python3 - <<'PY'
import json,os
c=json.load(open(os.path.expanduser('~/.tccli/default.credential')))
print("export Tencent_SecretId=%s Tencent_SecretKey=%s" % (c['secretId'], c['secretKey']))
PY
)"
python3 - <<'PY'
import json,os
d=os.path.expanduser('~/deploy/.tls/acme-home/phy-coach.supermains.site_ecc')
# 注意：上面 HOME 被改过，用绝对路径：
d='/Users/mac/Documents/deepseek-harness/default-workspace/deploy/.tls/acme-home/phy-coach.supermains.site_ecc'
json.dump({'CertificatePublicKey':open(d+'/fullchain.cer').read(),'CertificatePrivateKey':open(d+'/phy-coach.supermains.site.key').read(),'CertificateType':'SVR','Alias':'phy-coach.supermains.site LE renew','CertificateUse':'cdn'},open('/tmp/ssl-renew.json','w'))
PY
tccli ssl UploadCertificate --region ap-guangzhou --cli-input-json file:///tmp/ssl-renew.json
# 3) 用返回的 CertificateId 更新 CDN Https（保留 HttpsBilling=on）：
#    先 DescribeDomainsConfig，把 Https.CertInfo.CertId 换成新 Id，Switch=on、Http2=on，再 UpdateDomainConfig（见 NOTES 0.5）
```
> 更快的手动路径：腾讯云控制台 → SSL 证书 → 上传新 fullchain/key → CDN → HTTPS 配置选新证书 → 保存；`HttpsBilling` 保持开启。

### tccli 临时 HOME（本机 sandbox 只允许写工作区时）
```bash
rm -rf /tmp/tc-home; mkdir -p /tmp/tc-home; cp -R ~/.tccli /tmp/tc-home/.tccli; cp ~/.cos.yaml /tmp/tc-home/.cos.yaml
export HOME=/tmp/tc-home PYTHONPATH="/Users/mac/Library/Python/3.9/lib/python/site-packages" PATH="/Users/mac/.local/bin:$PATH"
tccli cdn DescribeDomainsConfig --region ap-guangzhou --Limit 10
```

## 旧 HTTP 存档（重要）
- HTTPS 与 HTTP 是不同 origin，`localStorage` 不共享；**旧 http 档不会自动出现在 https 页面**。
- 目前 CDN 已开 301，`http://phy-coach.supermains.site` 会直接跳到 https。若确有旧档要救：
  1. 临时把 CDN 的 ForceRedirect 关掉（`Switch=off`），保留 HTTPS；
  2. 用允许走 HTTP 的浏览器/关闭 HTTPS-First 的 Chrome（或 Firefox）打开 `http://phy-coach.supermains.site/`；
  3. F12 → Console：
     ```js
     copy(localStorage.getItem('phys-coach-sim-v1'))
     ```
     或把 JSON 存成文件；旧档很大时注意别截断。
  4. 打开 `https://phy-coach.supermains.site/` → 标题页底部「导入/导出存档」或菜单「存档备份」→ 粘到「粘贴存档 JSON」→「读取粘贴的存档」→ 看摘要 →「确认导入并刷新」。
     （v13.2 起支持预览/确认/自动瘦身/坏档回滚；最近 3 场保留逐题/回放，旧场只留汇总。若导入前页面已有进度，会先把旧主档留作 `.bak`。）
  5. 改回 ForceRedirect=`on`。
- 新版（v13.1+）存档：最近 3 场保留逐题复盘/回看直播，更早的赛事保留总分/名次/奖项/晋级名单；`contests` 与 `lastContest` 读档时由 `contestHistory` 重建。v13.2 新增「存档备份」：菜单/标题页 → 导出 .json 或复制 JSON；导入可粘贴旧档或选文件，先预览再确认。

## 常用验证
```bash
curl -sS -o /dev/null -w 'https=%{http_code}\n' https://phy-coach.supermains.site/
curl -sS -o /dev/null -w 'http=%{http_code} redirect=%{redirect_url}\n' http://phy-coach.supermains.site/
curl -sS https://phy-coach.supermains.site/js/engine.js | shasum -a 256   # 对本地 js/engine.js
```
