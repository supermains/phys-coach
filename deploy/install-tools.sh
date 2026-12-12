#!/usr/bin/env bash
# 免 Homebrew 安装部署工具：coscli（可选 tccli）
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p .tools/bin

if [ -x .tools/bin/coscli ]; then
  echo "✓ coscli 已存在：$(.tools/bin/coscli --version 2>/dev/null | head -1)"
else
  case "$(uname -s)-$(uname -m)" in
    Darwin-arm64)  URL="https://github.com/tencentyun/coscli/releases/download/v1.0.9/coscli-v1.0.9-darwin-arm64" ;;
    Darwin-x86_64) URL="https://github.com/tencentyun/coscli/releases/download/v1.0.9/coscli-v1.0.9-darwin-amd64" ;;
    Linux-x86_64)  URL="https://github.com/tencentyun/coscli/releases/download/v1.0.9/coscli-v1.0.9-linux-amd64" ;;
    *) echo "✗ 未识别的平台，请手动下载 coscli" >&2; exit 1 ;;
  esac
  echo "▶ 下载 coscli ..."
  curl -L -f -o .tools/bin/coscli "$URL"
  chmod +x .tools/bin/coscli
  echo "✓ 安装完成：$(.tools/bin/coscli --version 2>/dev/null | head -1)"
fi

if command -v tccli >/dev/null 2>&1; then
  echo "✓ tccli 已存在"
else
  echo "✓ 刷新 CDN 无需 tccli：用 deploy/refresh-cdn.py（仅标准库）"
fi
