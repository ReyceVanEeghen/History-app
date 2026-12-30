#!/bin/sh
# Everything that has to be made again after the stories change. Run from anywhere: sh tools/build.sh
set -e; cd "$(dirname "$0")/.."
node tools/build-related.mjs | tail -1; node tools/build-sections.mjs | wc -l; node tools/build-pages.mjs; node tools/build-lib.mjs; node native/scripts/copy.mjs; node tools/check.mjs | tail -1
