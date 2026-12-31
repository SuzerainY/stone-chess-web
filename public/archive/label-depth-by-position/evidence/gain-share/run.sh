#!/bin/sh
# The label-depth paper's gain shares: the six chosen types' union, the swing at its coverage and the swing's top fifth, on the 2026-12-30 depth-gain positions. Runs once.
cd "$(dirname "$0")" || exit 1
L=../../../data/labelling/2026-12-25-v1.0.0
[ -e report.txt ] && { echo "report.txt exists"; exit 1; }
echo "$(date '+%F %T') start" >> events.txt
GOMAXPROCS=2 ./training.exe gain-share -shallow $L/relabel-20k/train.bin -deep $L/relabel-20k/train-relabelled.bin -chosen ../2026-12-30-depth-gain/chosen.txt $L/games-50m > report.txt 2> errors.txt
echo "$(date '+%F %T') exit $?" >> events.txt
