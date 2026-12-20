#!/bin/zsh
# Every picture of the cursed look from nothing: an iceberg and a penguin, ray marched, then spoiled. Needs clang and uv; a few minutes.
set -e
cd "$(dirname "$0")"
clang++ -std=c++17 -O3 -ffast-math -march=native berg.cpp -o berg
clang++ -std=c++17 -O3 -ffast-math -march=native peng.cpp -o peng
./berg 3000 1500 0 11 tip.raw -2.1 2.1 1.9 -0.2 8
./berg 2700 3780 1 11 ice.raw -2.1 2.1 0 -5.88 8 1.4
./berg 2400 5280 1 11 long.raw -2.1 2.1 0 -9.24 8 2.2
for s in 0 1 2 3 4 5 6 7; do ./peng $s 640 640 p$s.raw; done
uv run react.py   # r0..r7.png, one reaction per depth
uv run photo.py   # layers
uv run export.py  # ../../public/cursed/*.webp
uv run chart.py   # ../../public/cursed/*.jpg
