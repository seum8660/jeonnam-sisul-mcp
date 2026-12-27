#!/bin/bash
# 원래 서버와 답이 같은지, 규약에 맞는지 봅니다: bash test/all.sh <pumsem 폴더>
set -euo pipefail
P=$(cd "$1" && pwd); cd "$(dirname "$0")/.."
node --import ./test/loader.mjs test/jeonnam.mjs ..
node --import ./test/loader.mjs test/pumsem.mjs "$P"
node --import ./test/loader.mjs test/worker.mjs
