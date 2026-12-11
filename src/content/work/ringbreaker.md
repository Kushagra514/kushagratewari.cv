---
title: RingBreaker
order: 1
kicker: Real-time money-laundering ring detection.
summary: A stream of payments runs through Kafka, Redis and LightGBM at about 10,000 transactions a second, 1.4 ms median per score, and the live scores match the offline model bit for bit on 100,000 real transactions. Suspicious payments are then grouped into rings, so 1,137 alerts become 151 cases to review.
otherWay: A causal graph neural network did not beat hand-built graph features, 0.613 against 0.672 F1. The 0.642 I first reported was its best seed.
home: "Scores a payment stream at **10,000 transactions a second**, 1.4 ms median, and groups **1,137 alerts into 151 rings** an investigator can actually review."
homeOther: "A graph neural network lost to hand-built graph features."
caveat: "AMLworld is synthetic; five seeds, one split."
repo: https://github.com/Kushagra514/ringbreaker
stack: [Python, PyTorch, LightGBM, Redpanda (Kafka API), Redis + Lua, FastAPI, Docker Compose, Prometheus, Grafana]
plot:
  title: Minority-class F1 on IBM AMLworld HI-Small
  note: Strict temporal test split, mean of 5 seeds; bars are ± 1 sd across seeds. Rings and rules have no spread reported.
  min: 0
  max: 0.8
  digits: 3
  rows:
    - { label: "Rules engine", v: 0.018 }
    - { label: "LightGBM, velocity features", v: 0.499, lo: 0.492, hi: 0.506 }
    - { label: "Causal temporal GNN", v: 0.613, lo: 0.585, hi: 0.641 }
    - { label: "LightGBM + graph features", v: 0.672, lo: 0.664, hi: 0.680 }
    - { label: "Hybrid, LightGBM + GNN", v: 0.682, lo: 0.666, hi: 0.698 }
    - { label: "Graph features + ring mining", v: 0.723, mark: true }
---

## The problem

UPI-linked fraud reached about 28 lakh cases in 2025, and regulators are pushing banks toward ML detection of *mule accounts*: accounts that receive scam money and pass it on within minutes. A rule that looks at one transaction cannot see this. The signal is relational: many unrelated payers in, almost everything out again, through chains, fan-outs and cycles. And the decision has to be made in tens of milliseconds, on a stream, using only what has already happened.

RingBreaker answers three questions about each payment: is it part of a laundering operation, what does the whole operation look like, and why did the model think so?

## What I built

- **Point-in-time features on 5 million rows in 4.7 GB.** Every feature (1-hour, 24-hour and 7-day counts, sums, distinct counterparties, pass-through ratio, pair history, account age) uses only strictly earlier events. Rolling windows ran out of memory, so features use prefix sums and as-of joins in exact integer cents, on a 14 GB laptop.
- **Train/serve parity as a tested invariant.** The online engine, the Redis store and the offline pipeline must produce the same 47 numbers. The test found two real skew bugs, float32 rounding order and prefix-sum drift, both fixed with integer cents.
- **Redis state as timestamped events, not counters.** Features are queries over “events strictly before *t*”, so a redelivered Kafka message changes nothing. One Lua script per transaction doubled worker throughput from 5.4K to about 10K transactions a second.
- **A causal temporal GNN**, not the transductive one from the paper: it only ever sees earlier neighbours, and a unit test asserts the sampler never returns a later edge.
- **Ring mining that respects time.** Suspicious transactions link only when they share an account within a time gap, and a bounded search finds cycles. Rings are labelled cycle, scatter-gather, fan-in, fan-out or chain, and each transaction gets a TreeSHAP reason in words in an investigator console.

## Results

| Question | Answer |
|---|---|
| Do relational features matter? | Rules → velocity → graph features: F1 0.02 → 0.50 → 0.67. Graph features add +0.173 (95% CI +0.130 to +0.213). |
| Does a GNN beat hand-built graph features? | No: 0.613 ± 0.028 against 0.672 ± 0.008, a paired gap of −0.057 (−0.089 to −0.015). |
| Does stacking help? | Marginally: +0.010 F1 (+0.002 to +0.019), smaller than the hybrid's own seed spread. |
| Is the live service faithful? | Bit-exact on 100,000 real transactions through Kafka → Redis → LightGBM. |
| How fast? | About 10K transactions/s per worker; `/score` p50 1.4 ms, p99 3.0 ms. |
| Do rings help an investigator? | 1,137 alerts collapse into 151 rings; ring-flagged F1 0.672 → 0.723. |

## What went the other way

- **The GNN lost to features.** It needs no feature engineering and could run live, but it does not replace the features. I first reported 0.642 from one seed; that was its best seed.
- **The test window flatters every model.** After 11 September 2022 normal traffic almost stops while laundering carries on, so 36% of test positives sit in 1,108 rows. On the busy period, the realistic part, graph features reach 0.54 and 0.59 with rings.
- **Ring mining's gain is not stable.** Tuned on validation, the same rule moved F1 only 0.599 → 0.605. The defensible claim is “no worse, and about 7× fewer items to review”.
- **On LI-Small, with fewer laundering cases, F1 roughly halves.** The ordering of models holds; the level does not.
- **The score alone is a poor drift alarm.** Tripling every amount cut F1 from 0.56 to 0.14 while the score's PSI stayed under the alarm line. Input monitors caught it.

