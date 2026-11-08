#!/bin/zsh
set -e
DIR="${AUDIT_DIR:-${0:A:h}}"
export AUDIT_DIR="$DIR"
export CAP_MODE=ui-linked
OPS='[["invest",{"level":3}],["interact","north-event-supply"],["attack","north-relay-west"],["invest",{"level":4,"skill":1}],["interact","north-event-cache"],["invest"],["attack","north-patrol-pass"],["invest",{"level":5,"skill":2}],["attack","north-pass"]]' RATIO=.75 SKILLS=reactive LABEL=default-one-adaptation node "$DIR/audit.mjs" custom > "$DIR/default-one-adaptation.stdout"
