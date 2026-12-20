# Reads the pinned Stone release and clones and builds a tag with the Go toolchain its go.mod names; sourced by the build scripts.

pinned() {
  node -e 'process.stdout.write(String(require(process.argv[1])[process.argv[2]]))' "$root/src/engine/pin.json" "$1"
}

bench_nodes() {
  awk '/ nodes / { n = $1 } END { print n }'
}

clone_stone() {
  git init --quiet "$3"
  git -C "$3" fetch --quiet --no-tags --depth 1 "$1" "refs/tags/$2:refs/tags/$2"
  git -C "$3" -c advice.detachedHead=false checkout --quiet "$2"
  GOTOOLCHAIN=$(awk '$1 == "toolchain" { print $2 }' "$3/go.mod")
  export GOTOOLCHAIN
}

build_native() {
  (cd "$1" && go build -trimpath -o "$2" ./cmd/stone)
}
