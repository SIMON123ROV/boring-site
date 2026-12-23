#!/bin/sh
# Makes the jsDelivr bundles as commits on the cdn-a, cdn-b and cdn-c branches, each holding only part of v2/
# (jsDelivr refuses a GitHub commit whose whole tree is over 50 MB). Prints the commit hashes to pin in Webflow.
# Everything is taken from HEAD, not from the working folders, so a scene someone is still editing ships as last committed.
# Usage: publish_cdn.sh [a] [b] [c]   (no argument: all three)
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
W=${*:-a b c}
case " $W " in *" a "*) mk cdn-a v2/shell v2/vendor $S/title $S/seat $S/home $S/cryologo $S/intro $S/warroom $S/monument $S/brand $S/alphabet $S/logo $S/soon ;; esac
case " $W " in *" b "*) mk cdn-b v2/vendor $S/arrival ;; esac
case " $W " in *" c "*) mk cdn-c v2/vendor $S/canopy $S/landing ;; esac
