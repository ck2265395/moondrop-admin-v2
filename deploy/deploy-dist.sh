#!/usr/bin/env bash
# 前端静态资源部署：解压新包 -> 备份旧 dist -> 原子切换 -> 可选 HTTP 校验 -> 失败自动回滚
# 用法：APP_DIR=/home/test-env/moondrop-admin-new HEALTH_URL=http://127.0.0.1:9000/new/ bash deploy-dist.sh /tmp/dist-1.tar.gz
# 说明：nginx 直接从磁盘读静态文件，切换目录即生效，不需要重启任何进程
set -euo pipefail

APP_DIR="${APP_DIR:?必须指定 APP_DIR（如 /home/test-env/moondrop-admin-new）}"
TARGET="$APP_DIR/dist"
BACKUP_DIR="$APP_DIR/backups/dist"
KEEP="${KEEP:-5}"
HEALTH_URL="${HEALTH_URL:-}"
HEALTH_FALLBACK_URL="${HEALTH_FALLBACK_URL:-}"
TARBALL="${1:?用法: bash deploy-dist.sh <dist.tar.gz>}"

[ -f "$TARBALL" ] || { echo "找不到包：$TARBALL"; exit 1; }
[ -d "$APP_DIR" ] || { echo "找不到部署目录：$APP_DIR"; exit 1; }
cd "$APP_DIR"

TS="$(date +%Y%m%d-%H%M%S)"
mkdir -p "$BACKUP_DIR"

echo "==> [1/5] 解压到 dist.next"
rm -rf dist.next
mkdir -p dist.next
tar -xzf "$TARBALL" -C dist.next
[ -f dist.next/index.html ] || { echo "包内缺少 index.html，请检查打包目录是否正确"; exit 1; }

if [ -d "$TARGET" ]; then
  echo "==> [2/5] 备份当前 dist -> backups/dist/dist-$TS.tar.gz"
  tar -czf "$BACKUP_DIR/dist-$TS.tar.gz" dist
else
  echo "==> [2/5] 首次部署，跳过备份"
fi

echo "==> [3/5] 原子切换 dist"
rm -rf dist.prev
[ -d dist ] && mv dist dist.prev
mv dist.next dist
chmod -R a+rX dist

if [ -n "$HEALTH_URL" ]; then
  echo "==> [4/5] 校验 $HEALTH_URL"
  OK=0
  for i in $(seq 1 10); do
    if curl -fsS "$HEALTH_URL" >/dev/null 2>&1; then OK=1; break; fi
    sleep 1
  done
  if [ "$OK" != "1" ] && [ -n "$HEALTH_FALLBACK_URL" ]; then
    echo "外网地址暂不可达，改用本机地址复检：$HEALTH_FALLBACK_URL"
    for i in $(seq 1 3); do
      if curl -fsS "$HEALTH_FALLBACK_URL" >/dev/null 2>&1; then OK=2; break; fi
      sleep 1
    done
  fi
  if [ "$OK" = "2" ]; then
    echo "警告：$HEALTH_URL 不可达（服务器可能无法回环访问自己的公网域名），本机校验通过，继续"
  elif [ "$OK" != "1" ]; then
    echo "校验失败，回滚"
    mv dist dist.broken
    [ -d dist.prev ] && mv dist.prev dist || true
    exit 1
  fi
else
  echo "==> [4/5] 未配置 HEALTH_URL，跳过校验"
fi

echo "==> [5/5] 清理旧备份（保留最近 $KEEP 份）"
rm -rf dist.prev
ls -1t "$BACKUP_DIR"/dist-*.tar.gz 2>/dev/null | tail -n +$((KEEP + 1)) | xargs -r rm -f
echo "部署完成：$TARGET（$TS）"
