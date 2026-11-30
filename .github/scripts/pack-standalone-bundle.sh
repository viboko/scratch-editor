#!/usr/bin/env bash
# Packs scratch-gui's standalone bundle, already built in packages/scratch-gui/dist, into two tarballs in OUT_DIR:
#
# - scratch-editor-hooks-bundle-VERSION.tgz, an npm-style package an embedding app can depend on by URL. It holds
#   the bundle, the workers, chunks and media it loads from the root of the site, and its type declarations. React
#   and Redux are inside the bundle, so it lists no dependencies.
# - scratch-editor-hooks-bundle-VERSION-source-maps.tgz, the bundle's source maps, kept out of the package so that
#   an app serving the whole package doesn't serve them too.
#
# Usage: pack-standalone-bundle.sh VERSION OUT_DIR
set -euo pipefail

version="$1"
out_dir="$(mkdir -p "$2" && cd "$2" && pwd)"
name=scratch-editor-hooks-bundle
gui=packages/scratch-gui
dist="$gui/dist"

test -f "$dist/scratch-gui-standalone.js" || { echo "No standalone bundle in $dist: build it first" >&2; exit 1; }

staging="$(mktemp -d)"
trap 'rm -rf "$staging"' EXIT

mkdir "$staging/package"
rsync -a --exclude='*.map' "$dist/" "$staging/package/"
cp "$gui/LICENSE" "$gui/TRADEMARK" "$staging/package/"

NAME="$name" VERSION="$version" node -e '
const fs = require("fs");
const pkg = {
    name: process.env.NAME,
    version: process.env.VERSION,
    description: "scratch-gui standalone bundle from the hooks branch of viboko/scratch-editor, a fork of the Scratch editor",
    license: "AGPL-3.0-only",
    private: true,
    repository: {type: "git", url: "git+https://github.com/viboko/scratch-editor.git"},
    exports: {
        "./standalone": {
            types: "./types/index-standalone.d.ts",
            default: "./scratch-gui-standalone.js"
        }
    }
};
fs.writeFileSync(process.argv[1], JSON.stringify(pkg, null, 2) + "\n");
' "$staging/package/package.json"

tar -czf "$out_dir/$name-$version.tgz" -C "$staging" package
(cd "$dist" && find . -name '*.map' -print0 | tar -czf "$out_dir/$name-$version-source-maps.tgz" --null -T -)

ls -l "$out_dir"
