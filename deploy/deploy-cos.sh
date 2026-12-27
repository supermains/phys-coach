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
  coscli sync favicon.ico "cos://$COS_BUCKET/favicon.ico" --meta "Cache-Control:no-cache"
  coscli sync js/      "cos://$COS_BUCKET/js/"      -r
  coscli sync css/     "cos://$COS_BUCKET/css/"     -r
  coscli sync assets/  "cos://$COS_BUCKET/assets/"  -r
  coscli ls "cos://$COS_BUCKET/index.html" || true
elif command -v coscmd >/dev/null 2>&1; then
  echo "== coscmd（备用）：上传到 /"
  coscmd upload index.html /index.html -H '{"Cache-Control":"no-cache"}' -y
  coscmd upload favicon.ico /favicon.ico -H '{"Cache-Control":"no-cache"}' -y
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
  # 逐文件刷新：目录刷新在 CDN 上偶发不生效，URL 刷新最可靠
  URLS=("https://$SITE_DOMAIN/index.html" "https://$SITE_DOMAIN/css/style.css" "https://$SITE_DOMAIN/favicon.ico")
  for f in js/*.js; do
    [ -f "$f" ] && URLS+=("https://$SITE_DOMAIN/$f")
  done
  REFRESH_OK=0
  if command -v tccli >/dev/null 2>&1; then
    echo "== 刷新 CDN 缓存（tccli，${#URLS[@]} 个 URL）：$SITE_DOMAIN"
    JSON=$(printf '%s\n' "${URLS[@]}" | python3 -c 'import sys,json;print(json.dumps([l.strip() for l in sys.stdin if l.strip()]))' 2>/dev/null || true)
    if [ -n "$JSON" ] && tccli cdn PurgeUrlsCache --Urls "$JSON" >/dev/null 2>&1; then
      REFRESH_OK=1
      echo "   CDN 刷新已提交（逐 URL）"
    fi
  fi
  if [ "$REFRESH_OK" = 0 ] && command -v python3 >/dev/null 2>&1 && command -v coscli >/dev/null 2>&1; then
    KEY_ID="$(coscli config show 2>/dev/null | sed -nE 's/.*Secret ID:[[:space:]]*([^[:space:]]+).*/\1/p' | head -1)"
    KEY_SK="$(coscli config show 2>/dev/null | sed -nE 's/.*Secret Key:[[:space:]]*([^[:space:]]+).*/\1/p' | head -1)"
    if [ -n "$KEY_ID" ] && [ -n "$KEY_SK" ]; then
      echo "== 刷新 CDN 缓存（内置脚本，${#URLS[@]} 个 URL）：$SITE_DOMAIN"
      if TENCENT_SECRET_ID="$KEY_ID" TENCENT_SECRET_KEY="$KEY_SK" \
         python3 deploy/refresh-cdn.py "${URLS[@]}" >/dev/null; then
        REFRESH_OK=1
        echo "   CDN 刷新已提交（逐 URL）"
      fi
    fi
  fi
  if [ "$REFRESH_OK" = 0 ]; then
    echo "! CDN 缓存未刷新（tccli 不可用且未取到密钥）。可稍后重跑本脚本，或到控制台手动刷新"
  fi
  echo "== 打开 https://$SITE_DOMAIN/"
fi

echo "== 完成"
