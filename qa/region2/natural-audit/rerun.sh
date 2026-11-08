#!/bin/zsh
set -e
DIR="${AUDIT_DIR:-${0:A:h}}"
export AUDIT_DIR="$DIR"
export CAP_MODE=ui-linked
SKILLS=reactive LABEL=capture-upgrades node "$DIR/audit.mjs" upgrades > "$DIR/capture-upgrades.stdout"
OPS='[["invest",{"level":4}],["interact","north-event-supply"],["attack","north-relay-west"],["invest",{"level":5}],["interact","north-event-cache"],["invest",{"level":6}],["attack","north-pass"],["interact","north-relay-east","repair"],["invest",{"level":8}],["attack","north-event-ambush"],["invest",{"level":9}],["attack","north-patrol-watch"],["invest",{"level":10}],["attack","north-watch"],["interact","north-relay-ridge","repair"],["invest",{"level":12}],["attack","north-patrol-citadel"],["invest",{"level":14}],["attack","north-citadel"]]' SKILLS=reactive LABEL=capture-mixed-repair node "$DIR/audit.mjs" custom > "$DIR/capture-mixed-repair.stdout"
SKILLS=reactive LABEL=capture-exit node "$DIR/audit.mjs" exit > "$DIR/capture-exit.stdout"
LABEL=natural-loss-recovery node "$DIR/audit.mjs" recovery > "$DIR/natural-loss-recovery.stdout"
RATIO=.75 SKILLS=reactive LABEL=default-reactive node "$DIR/audit.mjs" upgrades > "$DIR/default-reactive.stdout"
