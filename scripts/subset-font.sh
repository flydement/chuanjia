#!/bin/sh
# 从 assets-src 的完整字体裁出游戏用到的字，生成 public/fonts/fusion-pixel-12.woff2。
# 需要：pip install fonttools brotli。加了新字后跑一次（tests/font.test.ts 会提醒）。
set -e
cd "$(dirname "$0")/.."
npx vite-node scripts/font-charset.ts > scripts/font-charset.txt
"${PYFTSUBSET:-pyftsubset}" assets-src/fusion-pixel-12.woff2 --text-file=scripts/font-charset.txt --flavor=woff2 --layout-features='*' --output-file=public/fonts/fusion-pixel-12.woff2
