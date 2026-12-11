---
title: Encore
order: 5
kicker: Next-track recommendation on 46.5 million Yandex Music listens.
summary: On a strict last-day split, a SASRec transformer reaches NDCG@10 of 0.137, 1.8 times the figure in the dataset's own paper. But 68% of tomorrow's listens are replays, and simply replaying each listener's favourites still wins, at 0.211.
otherWay: On likes, where almost every target is new to the listener, plain popularity beats every model.
home: "Trained and compared five recommenders on a full day of held-out listens. **SASRec scores 1.8× the paper's number**, and a plain replay-your-favourites baseline still beats it."
homeOther: "On likes, plain popularity beats every model."
caveat: "One test day, one dataset."
repo: https://github.com/Kushagra514/encore
stack: [PyTorch, SASRec, EASE, ALS, Polars]
plot:
  title: NDCG@10 on the test day, listen+ task, 4,599 listeners
  note: Bars are 95% bootstrap intervals, or ± 1 sd over seeds for ALS and SASRec.
  min: 0
  max: 0.24
  digits: 3
  rows:
    - { label: "Popularity", v: 0.025, lo: 0.0227, hi: 0.0273 }
    - { label: "ALS", v: 0.0437, lo: 0.0435, hi: 0.0439 }
    - { label: "EASE", v: 0.0975, lo: 0.0922, hi: 0.1024 }
    - { label: "SASRec", v: 0.1373, lo: 0.137, hi: 0.1376, mark: true }
    - { label: "Replay the listener's favourites", v: 0.2108, lo: 0.2022, hi: 0.219 }
---

## The question

On real streaming logs, how much does each step up in model complexity buy over “just recommend what is popular right now”, and how sure can we be about the gap?

## Data and protocol

Yambda-50M, Yandex Music's public dataset: 10,000 listeners, 934,057 tracks, 46.5M listens over about 300 days. Evaluation matches the dataset's own benchmark: one global temporal split, train on everything before the last day, test on the last day, with a 30-minute gap so a session can't straddle the boundary. Hyperparameters are picked on the day before, then each model is refit and scored once.

## Results

- **Each step up buys a lot:** popularity 0.025, ALS 0.044, EASE 0.098, SASRec 0.137.
- **SASRec reaches 1.8× the paper's figure** on the same split.
- **But the real bar is replay.** 68% of test-day listens are tracks the listener already had. Replaying their own favourites scores 0.211, above every learned model.
- **Blending replay with EASE adds a little:** +0.0049 (95% CI +0.0038 to +0.0059).

## What went the other way

- **Replay beats the transformer** on listens. The useful lesson: profile the data before choosing the baseline. Global popularity was the wrong bar.
- **On likes, popularity wins.** Almost every liked track is new to the listener, only 3% were already in their history, and the like test day has 1,301 listeners, so the intervals are wide.

