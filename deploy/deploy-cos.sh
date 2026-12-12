#!/usr/bin/env bash
# 一键发布到腾讯云 COS（+ 可选刷新 CDN）
#
# 用法：
#   export COS_BUCKET=phys-coach-1250000000
#   export COS_REGION=ap-guangzhou
#   export SITE_DOMAIN=game.example.com      # 可选，用于刷新 CDN
#   bash deploy/deploy-cos.sh
#
# 前置：已装 coscli 并完成 coscli config init；
#      若要自动刷新 CDN，还需 tccli 已配置。
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

: "${COS_BUCKET:?请先 export COS_BUCKET（例如 phys-coach-1250000000）}"
: "${COS_REGION:?请先 export COS_REGION（例如 ap-guangzhou）}"
SITE_DOMAIN="${SITE_DOMAIN:-}"

# 只上传运行所需的文件（不传 .git / backup / tools / tests / design / deploy）
if command -v coscli >/dev/null 2>&1; then
  echo "== coscli：同步到 cos://$COS_BUCKET/"
  coscli sync index.html "cos://$COS_BUCKET/index.html" --meta "Cache-Control:no-cache"
  coscli sync js/      "cos://$COS_BUCKET/js/"      -r
  coscli sync css/     "cos://$COS_BUCKET/css/"     -r
  coscli sync assets/  "cos://$COS_BUCKET/assets/"  -r
  coscli ls "cos://$COS_BUCKET/index.html" || true
elif command -v coscmd >/dev/null 2>&1; then
  echo "== coscmd（备用）：上传到 /"
  coscmd upload index.html /index.html -H '{"Cache-Control":"no-cache"}' -y
  coscmd upload -r -s js/     /js/     -y
  coscmd upload -r -s css/    /css/    -y
  coscmd upload -r -s assets/ /assets/ -y
else
  cat >&2 <<'EOF'
找不到 coscli 或 coscmd。安装方式：
  1) 国内网络（cnb.cool 镜像）：
     curl -fL -o ~/.local/bin/coscli "https://cnb.cool/dailybo/coscli/-/releases/download/v1.0.9/coscli-v1.0.9-darwin-arm64"
     chmod +x ~/.local/bin/coscli
  2) 或 pip 安装 coscmd（备用）：
     python3 -m pip install --user -i https://mirrors.cloud.tencent.com/pypi/simple coscmd
EOF
  exit 1
fi

if [ -n "$SITE_DOMAIN" ]; then
  # CDN 刷新是“尽力而为”：失败不影响 COS 已上传的事实，只提示稍后重试
  REFRESH_OK=0
  if command -v tccli >/dev/null 2>&1; then
    echo "== 刷新 CDN 缓存（tccli）：$SITE_DOMAIN"
    if tccli cdn PurgeUrlsCache --Urls "[\"http://$SITE_DOMAIN/index.html\"]" >/dev/null 2>&1 \
       && tccli cdn PurgePathCache --Paths "[\"http://$SITE_DOMAIN/js/\",\"http://$SITE_DOMAIN/css/\"]" --FlushType flush >/dev/null 2>&1; then
      REFRESH_OK=1
      echo "   CDN 刷新已提交（HTTP 站点用 http:// 地址；生效通常 1~5 分钟）"
    fi
  fi
  if [ "$REFRESH_OK" = 0 ] && command -v python3 >/dev/null 2>&1; then
    # 从 coscli 配置读取密钥（~/.cos.yaml：cos.base.secretid/secretkey），仅用于内存中签名
    KEYS="$(python3 - <<'PYK'
import os, re, sys
p = os.path.expanduser("~/.cos.yaml")
try:
    t = open(p, encoding="utf-8").read()
except Exception:
    sys.exit(1)
sid = re.search(r"secretid:\s*(\S+)", t)
sk = re.search(r"secretkey:\s*(\S+)", t)
if not sid or not sk:
    sys.exit(1)
print(sid.group(1) + "|" + sk.group(1))
PYK
)" || true
    KEY_ID="${KEYS%%|*}"
    KEY_SK="${KEYS#*|}"
    if [ -n "$KEY_ID" ] && [ -n "$KEY_SK" ]; then
      echo "== 刷新 CDN 缓存（内置 python 脚本）：$SITE_DOMAIN"
      if TENCENT_SECRET_ID="$KEY_ID" TENCENT_SECRET_KEY="$KEY_SK" \
         python3 deploy/refresh-cdn.py "http://$SITE_DOMAIN/index.html" "http://$SITE_DOMAIN/js/" "http://$SITE_DOMAIN/css/" >/dev/null; then
        REFRESH_OK=1
        echo "   CDN 刷新已提交"
      fi
    fi
  fi
  if [ "$REFRESH_OK" = 0 ]; then
    echo "! CDN 缓存未刷新（tccli 不可用且未提供密钥）。可稍后重跑本脚本，或到控制台手动刷新 /index.html、/js/、/css/"
  fi
  echo "== 打开 http://$SITE_DOMAIN/"
fi

echo "== 完成"
