<p align="center"><img src="docs/figures/cover.png" alt="Mind Picture logo and name. Four real brain recordings, read as the letters O, P, E and N." width="100%"></p>

<p align="center">
  <a href="https://github.com/mubarakar95/mind-picture/actions/workflows/ci.yml"><img src="https://github.com/mubarakar95/mind-picture/actions/workflows/ci.yml/badge.svg" alt="Checks"></a>
</p>

## Summary

When you look at something that flickers, your brain signals flicker along with it. If every key on a screen flickers at its own speed, a computer can work out which key you are looking at.

This project reads that from **real recordings of five people**, with a decoder that was **never trained on them** and runs entirely in the browser. After two seconds of looking, it finds the right key out of 40 in **86%** of recordings. Word help then raises correct letters from **84% to 98%** on a small set of everyday sentences. A second experiment picks which of 200 photos one person saw: right first time **29.5%** of the time, against 0.5% by luck.

It is a replay of lab recordings, not a live headset. [Limits](#limits) says what that means.

<p align="center"><img src="docs/figures/preview.gif" alt="The demo typing a sentence. Keys rise as the signal matches them, two are misread, and word help repairs both." width="100%"></p>

**Try it:** `node tools/serve.mjs`, then open <http://localhost:8095>. There is nothing to install apart from [Node.js](https://nodejs.org).

| Part | What happens |
|---|---|
| **Type** | Press a key. A recording of someone looking at that spot plays, and the decoder works out the key from the signal alone. |
| **Computer** | Open mail and answer a message with eight commands. If the decoder is less than 70% sure, it asks for another look instead of acting. |
| **Pictures** | Choose one of 200 objects and see the guess sharpen as more viewings are averaged. |

## Results

### Typing by looking

<img src="docs/figures/typing.png" alt="Two line charts. Right key: 54, 86 and 95 percent at 1, 2 and 3 seconds. Right letters rise from 56, 84 and 95 percent to 83, 98 and 99 percent with word help." width="100%">

| Time per key | Right key, of 40 | Weakest to strongest person | Right command, of 8 | Wrong command | Asked to look again |
|---|---|---|---|---|---|
| 1 s | 54.4% | 38% to 93% | 63% | 7% | 30% |
| **2 s** | **85.5%** | 73% to 99% | **88%** | **2.5%** | 10% |
| 3 s | 94.9% | 90% to 100% | 96% | 0.4% | 3% |

Based on 240 recordings per person for keys and 48 for commands. Luck gives 2.5% for keys.

**Where it goes wrong.** At two seconds, 174 of 1,200 recordings were misread. In 32% of those, the guess was a key only 0.2 flickers a second away; random mistakes would land there about 5% of the time. So a real keyboard should never give two risky actions neighbouring speeds.

### Guessing the picture

<img src="docs/figures/pictures.png" alt="First guess rises from 5 to 30 percent and top five from 15 to 64 percent as viewings go from 1 to 80. Both checks drop to 0.5 percent." width="100%">

| Viewings averaged | Right first time | In the top five |
|---|---|---|
| 1 | 5.3% | 14.8% |
| 5 | 11.2% | 31.3% |
| 20 | 24.6% | 54.5% |
| **80** | **29.5%** (95% interval: 24% to 36%) | **63.5%** |

- **It is one person**, and none of the 200 objects were in the training pictures.
- **This is the second method.** The first scored 21.0%, and I improved the method after seeing that score. Settings were chosen on separate practice pictures, but the test set had already been seen once. I had set a pass mark of 30%, and this just misses it.
- **There is an easier way to score it.** Comparing all 200 answers with each other gives 41.0%. A live system has only one answer at a time, so 29.5% is the figure to use.
- **Better systems exist.** Published work on the same recordings reports up to [87.5%](https://arxiv.org/abs/2612.28299). This one is a single table of numbers, small enough to run in a web page.

## How it works

<img src="docs/figures/method.png" alt="One recording of the letter M: nine brain signals, a grid showing M as the best match among 40 keys, and a sentence with two misread keys repaired." width="100%">

1. **Signals.** Nine sensors at the back of the head, 250 samples a second. The first 0.14 s is skipped, because the eye's signal takes that long to arrive.
2. **Matching.** The signal is split into five bands and compared with each key's flicker speed (8 to 15.8 times a second) and its multiples. This is filter-bank canonical correlation analysis [1], with its published settings. The decoder uses only the signal received so far.
3. **Word help.** A beam search weighs the chance of every key against a list of 577 common words, so an unsure letter can be repaired by the letters around it. One setting per looking time turns scores into chances; it was set on person 1 and tested on the other four.
4. **Pictures.** A linear model maps 17 sensors over 0.8 s to image features (CLIP ViT-H/14), trained to pull each signal towards its own picture and away from the others.

**Chosen before any typing result was seen:** the five people (every seventh of 35) and the decoder settings. The 70% rule for commands was added afterwards, for safety, and its result was not tuned.

## Limits

- **It does not read thoughts.** It works out what someone is looking at, from a fixed set of keys or pictures.
- **It has not been tested live.** The recordings come from a full lab cap. A cheaper headset would do worse.
- **You choose the key.** The page then finds a recording of a person looking at that spot. The letters and commands were assigned to the study's 40 targets for this demo.
- **The word help score is flattering.** I wrote both the word list and the 12 test sentences. Six of the words in them were not in the list.
- **The samples are small:** five people for typing, one for pictures.
- **It is not a medical device**, and it has not been tried by people who cannot move or speak.

> [!WARNING]
> Flickering screens can trigger seizures in some people. Nothing flickers in this demo. Anyone building a live version needs a clear warning before it starts and a quick way to stop.

## Run it again

The recordings the demo needs are included, so the typing results can be repeated in about a minute with Node.js alone:

```bash
for p in 1 8 15 22 29; do node tools/measure.mjs $p & done; wait
node tools/words_test.mjs
node tools/results.mjs
node tools/check.mjs      # uses the page as a visitor would; needs Google Chrome
```

GitHub runs the same steps on every change, and fails if any published typing number no longer matches.

<details>
<summary><b>From the original recordings</b> (about 1.2 GB, Python 3.12)</summary>

```bash
tools/download.sh
pip install -r requirements.txt
python research/typing_test.py 1 8 15 22 29     # the same method in Python, as a cross-check
python research/picture_test.py                 # first try, 21.0%
python research/picture_second.py               # second try
python research/picture_checks.py               # the two checks
python tools/prepare_typing.py 1 8 15 22 29     # pack the data for the page
python tools/prepare_pictures.py
```

The Python version scores 86.0% at two seconds and the browser version 85.5%. The Python filter also sees the signal after the two seconds; the browser version does not, as in live use.

</details>

```text
app/         the demo: decoder.js (keys), words.js (word help), strip.js (paper trace), computer.js, main.js
research/    the original experiments, in Python
results/     their scores, including the first try that fell short
tools/       measuring, checking, figures and data preparation
docs/        figures
```

## Data and references

Code: [MIT](LICENSE). Data: CC BY 4.0, see [DATA_LICENSE.md](DATA_LICENSE.md). The photos people saw are not included, because their terms allow academic use only.

1. X. Chen, Y. Wang, S. Gao, T.-P. Jung, X. Gao. *Filter bank canonical correlation analysis for implementing a high-speed SSVEP-based brain-computer interface.* Journal of Neural Engineering, 2015.
2. Y. Wang, X. Chen, X. Gao, S. Gao. *A benchmark dataset for SSVEP-based brain-computer interfaces.* IEEE Transactions on Neural Systems and Rehabilitation Engineering, 2017. [Data](https://zenodo.org/records/14865172)
3. A. T. Gifford, K. Dwivedi, G. Roig, R. M. Cichy. *A large and rich EEG dataset for modeling human visual object recognition.* NeuroImage, 2022. [Paper](https://doi.org/10.1016/j.neuroimage.2022.119754)
4. M. N. Hebart and others. *THINGS: a database of 1,854 object concepts and more than 26,000 naturalistic object images.* PLOS ONE, 2019. [Paper](https://doi.org/10.1371/journal.pone.0223792)

To cite this project, use [CITATION.cff](CITATION.cff) or GitHub's "Cite this repository" button.
