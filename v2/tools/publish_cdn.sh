#!/bin/sh
# Makes the two jsDelivr bundles as commits on the cdn-a and cdn-b branches, each holding only part of v2/
# (jsDelivr refuses a GitHub commit whose whole tree is over 50 MB). Prints the two commit hashes to pin in Webflow.
set -e
cd "$(dirname "$0")/../.."
mk() { # branch, paths...
  br=$1; shift
  idx=$(mktemp); rm -f "$idx"
  GIT_INDEX_FILE=$idx git read-tree --empty
  GIT_INDEX_FILE=$idx git add -f "$@"
  t=$(GIT_INDEX_FILE=$idx git write-tree); rm -f "$idx"
  p=$(git rev-parse -q --verify "refs/heads/$br" || true)
  c=$(git commit-tree "$t" ${p:+-p $p} -m "$br bundle from $(git rev-parse --short HEAD)")
  git update-ref "refs/heads/$br" "$c"; echo "$br $c"
}
S=v2/scenes
mk cdn-a v2/shell v2/vendor $S/title $S/seat $S/home $S/cryologo $S/intro $S/warroom $S/monument $S/brand $S/alphabet $S/logo $S/soon
mk cdn-b v2/vendor $S/arrival
mk cdn-c v2/vendor $S/canopy $S/landing
