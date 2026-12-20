#!/bin/sh
# Builds the Stone release pinned in src/engine/pin.json to WebAssembly in public/engine/<tag>/ and checks its bench count.
set -eu

root=$(cd "$(dirname "$0")/.." && pwd)
. "$root/scripts/stone-release.sh"

repository=$(pinned repository)
tag=$(pinned tag)
expected=$(pinned benchNodes)
out="$root/public/engine/$tag"
work=$(mktemp -d)
trap 'cd "$root" && rm -rf "$work"' EXIT

clone_stone "$repository" "$tag" "$work/stone"
cd "$work/stone"
goroot=$(go env GOROOT)
native="$work/stone-native$(go env GOEXE)"

build_native "$work/stone" "$native"
native_nodes=$("$native" bench | bench_nodes)

rm -rf "$out"
mkdir -p "$out"
GOOS=js GOARCH=wasm go build -trimpath -o "$out/stone.wasm" ./cmd/stone
cp "$goroot/lib/wasm/wasm_exec.js" "$out/wasm_exec.js"
cp "$goroot/LICENSE" "$out/LICENSE-go"
cp LICENSE "$out/LICENSE-stone"
wasm_nodes=$(node "$goroot/lib/wasm/wasm_exec_node.js" "$out/stone.wasm" bench | bench_nodes)

echo "$tag with $GOTOOLCHAIN: bench nodes pinned $expected, native $native_nodes, wasm $wasm_nodes"
if [ "$native_nodes" != "$expected" ] || [ "$wasm_nodes" != "$expected" ]; then
  echo "build-engine: the bench node counts differ" >&2
  rm -rf "$out"
  exit 1
fi
(cd "$out" && sha256sum --binary stone.wasm wasm_exec.js > SHA256SUMS)
