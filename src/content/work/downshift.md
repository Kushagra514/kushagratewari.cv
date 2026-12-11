---
title: Downshift
order: 2
kicker: A small model answers. A calibrated test decides when to ask a large one.
summary: A 22M-parameter MiniLM answers Banking77 support queries, and Conformal Risk Control sets the threshold for handing the rest to a LoRA-tuned Qwen2.5-1.5B. At a 2–3% error target the cascade reaches 93.8% accuracy, within the teacher's own interval, while sending only 11–19% of queries to it.
otherWay: Distillation from the teacher never beat a matched control, and the guarantee broke under label shift until the threshold was recalibrated.
home: "A 22M-parameter model handles most queries and passes the hard ones to an LLM. **Teacher-level accuracy (93.8%)** while escalating only **11–19%** of queries."
homeOther: "Distillation never beat a matched control."
caveat: "One dataset, one language, short queries."
repo: https://github.com/Kushagra514/downshift
stack: [PyTorch, Hugging Face, LoRA, sentence-transformers, conformal risk control, FastAPI]
plot:
  title: Accuracy on Banking77 test, 3,080 queries
  note: Bars are 95% bootstrap intervals, or ± 1 sd over 5 seeds for the student. The cascade and the oracle are single numbers.
  min: 90
  max: 96.5
  digits: 1
  rows:
    - { label: "TF-IDF + logistic regression", v: 91.4, lo: 90.4, hi: 92.3 }
    - { label: "MiniLM student alone", v: 92.1, lo: 91.6, hi: 92.6 }
    - { label: "Qwen2.5-1.5B teacher alone", v: 93.6, lo: 92.7, hi: 94.5 }
    - { label: "Cascade at ε = 2%, 19% escalated", v: 93.8, mark: true }
    - { label: "Oracle router, 8% escalated", v: 95.9 }
---

## The idea

Serving a large model on every request is expensive, but most requests are easy. A **cascade** lets a cheap student answer first and escalates to an expensive teacher only when the student might be wrong. The hard part is the escalation rule. A raw confidence cutoff, “escalate if softmax < 0.9”, has no guarantee: networks are often over-confident, so the error on the queries the student keeps can be far above what you meant.

Downshift chooses the cutoff with distribution-free risk control on a held-out calibration set. **Conformal Risk Control** bounds the expected error the student adds at ε; **Learn-then-Test** bounds it with probability 1 − δ and escalates more. Then it measures what the guarantee costs.

## Results

| Target ε | Mean realised error | Escalated | Cascade accuracy | Teacher FLOPs used |
|---:|---:|---:|---:|---:|
| 1% | 0.94% | 32% | 93.9% | 33% |
| 2% | 1.91% | 19% | 93.8% | 20% |
| 3% | 2.93% | 11% | 93.8% | 12% |
| 5% | 4.94% | 5% | 93.3% | 6% |
| teacher alone | – | 100% | 93.6% | 100% |

- **The guarantee held**, up to simulation noise, across every student, target and error definition, over 100 calibration/test re-splits.
- **A fixed softmax ≥ 0.9 cutoff is uncontrolled.** Its realised error was 0.03% for TF-IDF, which then escalated 46% of queries for nothing, and 2.3% for another student.
- **Ranking matters more than calibration.** The best-calibrated student escalated more, because its confidence ranked its own mistakes worse.
- **Served**, with the teacher loaded on first escalation: p50 latency 7.1 ms with 9.2% of queries escalated.

## What went the other way

- **Distillation never beat a matched control.** In-sample soft labels: −0.9 points (95% CI −1.2 to −0.6). Cross-fitted labels: −0.8. An unlabelled transfer set from CLINC150: +0.06 (−0.30 to +0.43). It did improve calibration each time.
- **What helped was more in-domain text.** LLM paraphrases of the training queries raised the student by 0.4–0.7 points and cut escalation from 19% to 14%. The teacher's labels on them were not clearly better than the source labels, so this is a win for augmentation, not for distillation.
- **The guarantee is an average, and the average hides a lot.** At ε = 5%, 36 of 77 intents run above 5%. Per-intent guarantees escalated half of all traffic.
- **Under label shift the guarantee breaks.** A once-calibrated threshold reached 4.23% and 5.54% error against a 3% target. Recalibrating on the last 300 live queries, labelled by the teacher, restores it at the cost of more escalation.

