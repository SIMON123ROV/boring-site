#!/bin/sh
# Makes the jsDelivr bundle as a commit on the cdn-a branch, holding only the part of v2/ that is live
# (jsDelivr refuses a GitHub commit whose whole tree is over 50 MB). Prints the commit hash to pin in Webflow.
# Everything is taken from HEAD, not from the working folders, so a scene someone is still editing ships as last committed.
# Usage: publish_cdn.sh
set -e
cd "$(dirname "$0")/../.."
mk() { # branch, paths...
  br=$1; shift
  idx=$(mktemp); rm -f "$idx"
  GIT_INDEX_FILE=$idx git read-tree --empty
  git ls-tree -r HEAD -- "$@" | GIT_INDEX_FILE=$idx git update-index --index-info
  t=$(GIT_INDEX_FILE=$idx git write-tree); rm -f "$idx"
  p=$(git rev-parse -q --verify "refs/heads/$br" || true)
  c=$(git commit-tree "$t" ${p:+-p $p} -m "$br bundle from $(git rev-parse --short HEAD)")
  git update-ref "refs/heads/$br" "$c"; echo "$br $c"
}
S=v2/scenes
# nothing uncleared ships: check exactly what is in HEAD
T=$(mktemp -d); git archive HEAD v2/scenes | tar -x -C "$T"; python3 v2/tools/unreleased.py --check "$T/v2/scenes"; rm -rf "$T"
# One bundle: the film, the jump, the index, the project page, the pieces and what the pieces share (_piece). (scenes/brand is kept for its rebuild and does not ship.)
mk cdn-a v2/shell/boring.js v2/shell/jump.js v2/vendor/three/three.module.min.js $S/title $S/index $S/project $S/_piece $S/_type $S/cryologo $S/rovnerweb $S/alphabet $S/logo
