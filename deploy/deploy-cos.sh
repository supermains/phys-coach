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
  if command -v tccli >/dev/null 2>&1; then
    echo "== 刷新 CDN 缓存：$SITE_DOMAIN"
    tccli cdn PurgeUrlsCache --Urls "[\"http://$SITE_DOMAIN/index.html\"]" >/dev/null
    tccli cdn PurgePathCache --Paths "[\"http://$SITE_DOMAIN/js/\",\"http://$SITE_DOMAIN/css/\"]" --FlushType flush >/dev/null
    echo "   CDN 刷新已提交（站点为 HTTP，刷新用 http:// 地址；生效通常 1~5 分钟）"
  else
    echo "! 未装 tccli，跳过 CDN 刷新。请到 CDN 控制台手动刷新 /index.html、/js/、/css/"
  fi
  echo "== 打开 http://$SITE_DOMAIN/"
fi

echo "== 完成"
