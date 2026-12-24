#!/bin/sh
# Get the original recordings (about 1.2 GB). Only needed to redo the research; the demo already has what it needs.
set -eu
cd "$(dirname "$0")/.."; mkdir -p data/typing data/pictures
get() { [ -f "$2.done" ] && return; n=0; until curl -fL --progress-bar -C - -o "$2" "$1"; do n=$((n + 1)); [ $n -ge 30 ] && { echo "Could not finish $2"; exit 1; }; sleep 2; done; touch "$2.done"; }   # Zenodo often drops long downloads, so continue where it stopped
for s in 1 8 15 22 29; do get "https://zenodo.org/api/records/14865172/files/S$s.mat/content" "data/typing/S$s.mat"; done
H=https://huggingface.co/datasets
for f in things-eeg2_sub-01_preprocessed_eeg_test.npy things-eeg2_sub-01_preprocessed_eeg_training.npy image_metadata.npy; do get "$H/shakkak13/things-eeg2-preprocessed/resolve/main/$f" "data/pictures/$f"; done
for f in ViT-H-14_features_train.pt ViT-H-14_features_test.pt; do get "$H/LidongYang/EEG_Image_decode/resolve/main/$f" "data/pictures/$f"; done
echo "Checking the files"; if command -v shasum >/dev/null; then shasum -a 256 -c tools/checksums.txt; else sha256sum -c tools/checksums.txt; fi
