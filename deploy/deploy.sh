#!/usr/bin/env bash
# 部署到腾讯云 COS + 可选刷新 CDN
# 用法：
#   cp deploy/config.example.env deploy/config.env  # 填 bucket/region/domain
#   ./deploy/deploy.sh          # 上传
#   ./deploy/deploy.sh --purge  # 上传并刷新 CDN 缓存
set -euo pipefail

cd "$(dirname "$0")/.."

CONFIG="deploy/config.env"
if [ -f "$CONFIG" ]; then
  # shellcheck disable=SC1090
  source "$CONFIG"
fi

COS_BUCKET="${COS_BUCKET:-}"
COS_REGION="${COS_REGION:-ap-guangzhou}"
CDN_DOMAIN="${CDN_DOMAIN:-}"

if [ -z "$COS_BUCKET" ]; then
  echo "✗ 缺少 COS_BUCKET：请先 cp deploy/config.example.env deploy/config.env 并填写" >&2
  exit 1
fi

# 找 coscli：优先环境变量，其次项目内 .tools/bin，其次 PATH
COSCLI="${COSCLI:-}"
if [ -z "$COSCLI" ]; then
  if [ -x ".tools/bin/coscli" ]; then COSCLI=".tools/bin/coscli"
  elif command -v coscli >/dev/null 2>&1; then COSCLI="coscli"
  else
    echo "✗ 找不到 coscli。可运行 ./deploy/install-tools.sh 安装到 .tools/bin" >&2
    exit 1
  fi
fi

# 临时为本次部署生成 coscli 配置（有密钥时），不影响本机全局配置
CONF_DIR="$(mktemp -d)"
trap 'rm -rf "$CONF_DIR"' EXIT
if [ -n "${COS_SECRET_ID:-}" ] && [ -n "${COS_SECRET_KEY:-}" ]; then
  printf '[default]\nsecret_id = %s\nsecret_key = %s\nsession_token = \nbucket = %s\nregion = %s\n' \
    "$COS_SECRET_ID" "$COS_SECRET_KEY" "$COS_BUCKET" "$COS_REGION" > "$CONF_DIR/config.yaml"
  export COSCLI_CONFIG_DIR="$CONF_DIR"
fi

DST="cos://$COS_BUCKET"

echo "▶ 同步静态文件到 $DST ..."
# 只上传游戏运行需要的文件（不传 tests/tools/backup/deploy/.git）
"$COSCLI" cp index.html "$DST/index.html" --meta "Cache-Control:no-cache"
"$COSCLI" sync js/ "$DST/js/" -r --force
"$COSCLI" sync css/ "$DST/css/" -r --force
"$COSCLI" sync assets/ "$DST/assets/" -r --force

echo "✓ 上传完成"

if [ "${1:-}" = "--purge" ]; then
  if [ -z "$CDN_DOMAIN" ]; then
    echo "！未配置 CDN_DOMAIN，跳过缓存刷新"
    exit 0
  fi
  if command -v tccli >/dev/null 2>&1; then
    echo "▶ 刷新 CDN 缓存（tccli）..."
    tccli cdn PurgeUrlsCache --Urls "[\"https://$CDN_DOMAIN/\",\"https://$CDN_DOMAIN/index.html\"]" >/dev/null
    tccli cdn PurgePathCache --Paths "[\"https://$CDN_DOMAIN/js/\",\"https://$CDN_DOMAIN/css/\"]" --FlushType flush >/dev/null
  elif [ -n "${COS_SECRET_ID:-}" ] && [ -n "${COS_SECRET_KEY:-}" ] && command -v python3 >/dev/null 2>&1; then
    echo "▶ 刷新 CDN 缓存（python 脚本）..."
    TENCENT_SECRET_ID="$COS_SECRET_ID" TENCENT_SECRET_KEY="$COS_SECRET_KEY" \
      python3 deploy/refresh-cdn.py "https://$CDN_DOMAIN/" "https://$CDN_DOMAIN/index.html"
    TENCENT_SECRET_ID="$COS_SECRET_ID" TENCENT_SECRET_KEY="$COS_SECRET_KEY" \
      python3 deploy/refresh-cdn.py --dir "https://$CDN_DOMAIN/js/" "https://$CDN_DOMAIN/css/"
  else
    echo "！未安装 tccli 且没有配置密钥，跳过缓存刷新（可到控制台手动刷新）"
    exit 0
  fi
  echo "✓ CDN 缓存已刷新"
fi

echo "🎮 https://${CDN_DOMAIN:-<CDN 域名>}/"
