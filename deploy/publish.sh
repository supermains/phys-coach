#!/usr/bin/env bash
# 本地一键发布：git push → 上传 COS → 刷新 CDN
#
# 用法：
#   bash deploy/publish.sh            # 推送并部署
#   bash deploy/publish.sh --test     # 先跑 72 个测试，再推送部署
#
# 可在环境变量里覆盖：BRANCH / COS_BUCKET / COS_REGION / SITE_DOMAIN
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

BRANCH="${BRANCH:-main}"
COS_BUCKET="${COS_BUCKET:-phy-coach-1310673772}"
COS_REGION="${COS_REGION:-ap-guangzhou}"
SITE_DOMAIN="${SITE_DOMAIN:-phy-coach.supermains.site}"

RUN_TESTS=0
for a in "$@"; do
  case "$a" in
    --test) RUN_TESTS=1 ;;
    -h|--help)
      sed -n '2,10p' "$0" | sed 's/^# \{0,1\}//'
      exit 0 ;;
    *) echo "未知参数：$a" >&2; exit 2 ;;
  esac
done

if ! command -v coscli >/dev/null 2>&1; then
  echo "找不到 coscli，请先安装并 coscli config init" >&2
  exit 1
fi

# 1) 工作区必须干净（避免发布的不是已提交的代码）
if ! git diff --quiet || ! git diff --cached --quiet; then
  echo "工作区有未提交的改动，请先 commit：" >&2
  git status --short >&2
  exit 1
fi

# 2) 可选：跑测试
if [ "$RUN_TESTS" = 1 ]; then
  NODE_BIN="${NODE_BIN:-node}"
  if ! command -v "$NODE_BIN" >/dev/null 2>&1; then
    echo "找不到 node（可用 NODE_BIN 指定路径），或去掉 --test。" >&2
    exit 1
  fi
  echo "== 运行测试"
  "$NODE_BIN" tests/run-all.mjs
fi

# 3) 推送 GitHub
echo "== git push origin $BRANCH"
git push origin "$BRANCH"

# 4) 上传 + 刷新 CDN（发布纪律：推送远端后必须同步 COS）
export COS_BUCKET COS_REGION SITE_DOMAIN
echo "== 同步 COS（push 后必须执行，保持远端与 COS 一致）"
if ! bash deploy/deploy-cos.sh; then
  echo "✗ COS 上传失败：远端已推送，但 COS 仍是旧版本。请重跑：bash deploy/deploy-cos.sh" >&2
  exit 1
fi

echo
echo "== 发布完成（GitHub + COS 均已更新）：https://$SITE_DOMAIN/"
