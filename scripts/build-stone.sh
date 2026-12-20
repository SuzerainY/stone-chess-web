#!/bin/sh
# Builds a Stone tag natively into <work-dir>, once per commit, checks its bench count on every use and prints its path. Usage: build-stone.sh <tag> <bench-nodes> <work-dir>
set -eu

if [ $# -ne 3 ]; then
  echo "usage: build-stone.sh <tag> <bench-nodes> <work-dir>" >&2
  exit 2
fi
tag=$1
expected=$2
work=$3
case $work in
  /* | [A-Za-z]:*) ;;
  *)
    echo "build-stone: the work folder must be an absolute path, not $work" >&2
    exit 2
    ;;
esac

root=$(cd "$(dirname "$0")/.." && pwd)
. "$root/scripts/stone-release.sh"

repository=$(pinned repository)
commit=$(git ls-remote "$repository" "refs/tags/$tag" "refs/tags/$tag^{}" | awk 'END { print $1 }')
if [ -z "$commit" ]; then
  echo "build-stone: no tag $tag in $repository" >&2
  exit 1
fi

build="$work/stone-$tag-$commit"
binary="$build/stone$(go env GOEXE)"
if [ ! -f "$binary" ]; then
  mkdir -p "$work"
  source=$(mktemp -d "$work/source.XXXXXX")
  trap 'rm -rf "$source"' EXIT
  clone_stone "$repository" "$tag" "$source/stone"
  cloned=$(git -C "$source/stone" rev-parse HEAD)
  if [ "$cloned" != "$commit" ]; then
    echo "build-stone: $tag moved from $commit to $cloned during the build" >&2
    exit 1
  fi
  build_native "$source/stone" "$source/stone$(go env GOEXE)"
  mkdir -p "$build"
  mv "$source/stone$(go env GOEXE)" "$binary"
fi

nodes=$("$binary" bench | bench_nodes)
if [ "$nodes" != "$expected" ]; then
  echo "build-stone: $binary gives bench nodes $nodes, not $expected" >&2
  exit 1
fi
echo "$binary"
