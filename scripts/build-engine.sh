#!/bin/sh
# Builds the pinned Stone release for the browser with the Go that built its assets, into public/engine/<tag>/, checking the release's SHA256SUMS, bench counts and asset hashes.
set -eu

root=$(cd "$(dirname "$0")/.." && pwd)
. "$root/scripts/stone-release.sh"

repository=$(pinned repository)
tag=$(pinned tag)
expected=$(pinned benchNodes)
out="$root/public/engine/$tag"
work=$(mktemp -d)
trap 'cd "$root" && rm -rf "$work"' EXIT

sums="$work/SHA256SUMS"
curl -fsSL "$repository/releases/download/$tag/SHA256SUMS" -o "$sums"
released() {
  awk -v name="$1" '$2 == name || $2 == "*" name { print $1 }' "$sums"
}
if [ "$(released "stone-wasm-$tag-js-wasm.wasm")" != "$(pinned wasmSha256)" ] ||
  [ "$(released "stone-wasm-$tag-wasm_exec.js")" != "$(pinned wasmExecSha256)" ]; then
  echo "build-engine: pin.json's hashes differ from the release's SHA256SUMS" >&2
  exit 1
fi

clone_stone "$repository" "$tag" "$work/stone"
GOTOOLCHAIN=$(pinned goToolchain)
GOEXPERIMENT=$(pinned goExperiment)
export GOEXPERIMENT
cd "$work/stone"
goroot=$(go env GOROOT)
native="$work/stone-native$(go env GOEXE)"

build_native "$work/stone" "$native"
native_nodes=$("$native" bench | bench_nodes)
GOOS=js GOARCH=wasm go build -trimpath -o "$work/stone-bench.wasm" ./cmd/stone
wasm_nodes=$(node "$goroot/lib/wasm/wasm_exec_node.js" "$work/stone-bench.wasm" bench | bench_nodes)

echo "$tag with $GOTOOLCHAIN: bench nodes pinned $expected, native $native_nodes, wasm $wasm_nodes"
if [ "$native_nodes" != "$expected" ] || [ "$wasm_nodes" != "$expected" ]; then
  echo "build-engine: the bench node counts differ" >&2
  exit 1
fi

rm -rf "$out"
mkdir -p "$out"
GOOS=js GOARCH=wasm go build -trimpath -o "$out/stone.wasm" ./cmd/stone-wasm
cp "$goroot/lib/wasm/wasm_exec.js" "$out/wasm_exec.js"
cp "$goroot/LICENSE" "$out/LICENSE-go"
cp LICENSE "$out/LICENSE-stone"

wasm_hash=$(sha256sum "$out/stone.wasm" | cut -d ' ' -f 1)
wasm_exec_hash=$(sha256sum "$out/wasm_exec.js" | cut -d ' ' -f 1)
echo "stone.wasm $wasm_hash, wasm_exec.js $wasm_exec_hash"
if [ "$wasm_hash" != "$(pinned wasmSha256)" ] || [ "$wasm_exec_hash" != "$(pinned wasmExecSha256)" ]; then
  echo "build-engine: the build differs from the release's stone-wasm assets" >&2
  rm -rf "$out"
  exit 1
fi
(cd "$out" && sha256sum --binary stone.wasm wasm_exec.js > SHA256SUMS)
