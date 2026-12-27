#!/usr/bin/env python3
"""刷新腾讯云 CDN 缓存（无需 tccli）

用法：
  export TENCENT_SECRET_ID=... TENCENT_SECRET_KEY=...
  python3 deploy/refresh-cdn.py https://phy-coach.supermains.site/
  python3 deploy/refresh-cdn.py --dir https://phy-coach.supermains.site/js/

依赖：仅 Python 3 标准库。
"""
import hashlib
import hmac
import json
import os
import sys
import time
import urllib.request
from datetime import datetime, timezone

HOST = "cdn.tencentcloudapi.com"
SERVICE = "cdn"
VERSION = "2018-06-06"
CONTENT_TYPE = "application/json; charset=utf-8"


def _sha256(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def _hmac(key: bytes, msg: str) -> bytes:
    return hmac.new(key, msg.encode("utf-8"), hashlib.sha256).digest()


def call(action: str, payload: dict, secret_id: str, secret_key: str) -> dict:
    ts = int(time.time())
    date = datetime.fromtimestamp(ts, tz=timezone.utc).strftime("%Y-%m-%d")
    body = json.dumps(payload, ensure_ascii=False, separators=(",", ":"))

    canonical_headers = f"content-type:{CONTENT_TYPE}\nhost:{HOST}\n"
    signed_headers = "content-type;host"
    canonical_request = "\n".join([
        "POST", "/", "",
        canonical_headers,
        signed_headers,
        _sha256(body.encode("utf-8")),
    ])
    scope = f"{date}/{SERVICE}/tc3_request"
    string_to_sign = "\n".join([
        "TC3-HMAC-SHA256", str(ts), scope, _sha256(canonical_request.encode("utf-8")),
    ])
    secret_date = _hmac(("TC3" + secret_key).encode("utf-8"), date)
    secret_service = _hmac(secret_date, SERVICE)
    secret_signing = _hmac(secret_service, "tc3_request")
    signature = hmac.new(secret_signing, string_to_sign.encode("utf-8"), hashlib.sha256).hexdigest()

    authorization = (
        f"TC3-HMAC-SHA256 Credential={secret_id}/{scope}, "
        f"SignedHeaders={signed_headers}, Signature={signature}"
    )
    headers = {
        "Authorization": authorization,
        "Content-Type": CONTENT_TYPE,
        "Host": HOST,
        "X-TC-Action": action,
        "X-TC-Timestamp": str(ts),
        "X-TC-Version": VERSION,
    }
    req = urllib.request.Request(
        f"https://{HOST}/", data=body.encode("utf-8"), headers=headers, method="POST"
    )
    with urllib.request.urlopen(req, timeout=20) as resp:
        data = json.loads(resp.read().decode("utf-8"))
    err = data.get("Response", {}).get("Error")
    if err:
        raise SystemExit(f"✗ {action} 失败：{err.get('Code')} {err.get('Message')}")
    return data["Response"]


def main() -> int:
    args = sys.argv[1:]
    if not args:
        print(__doc__)
        return 1
    sid = os.environ.get("TENCENT_SECRET_ID", "").strip()
    skey = os.environ.get("TENCENT_SECRET_KEY", "").strip()
    if not sid or not skey:
        print("✗ 请先设置 TENCENT_SECRET_ID / TENCENT_SECRET_KEY", file=sys.stderr)
        return 1

    if args[0] == "--dir":
        paths = args[1:]
        resp = call("PurgePathCache", {"Paths": paths, "FlushType": "flush"}, sid, skey)
        print(f"✓ 已刷新目录 {len(paths)} 个（TaskId {resp.get('TaskId')}）")
    else:
        urls = args
        resp = call("PurgeUrlsCache", {"Urls": urls}, sid, skey)
        print(f"✓ 已刷新 URL {len(urls)} 个（TaskId {resp.get('TaskId')}）")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
