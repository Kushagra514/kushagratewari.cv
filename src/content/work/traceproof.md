---
title: TraceProof
order: 6
kind: hackathon
kicker: AI incident investigation for Kubernetes.
summary: When a microservice shop breaks, TraceProof names the service that broke and shows the trace, log line, event or config change that proves it. Gemini proposes causes, plain code checks them, and a human approves any fix. Across 96 blind faults it never named the wrong service.
otherWay: It found about 60% of the real faults; when unsure, it says so instead of guessing.
home: "Names the broken service in a Kubernetes outage and shows the proof. **Zero wrong services across 96 blind faults.**"
homeOther: "It finds about 60% of real faults, and says “not sure” rather than guess."
caveat: "Tested on one demo shop, Online Boutique."
private: true
credit: Hackathon build with Bharath M; incident research by Kaushik Sathyanaryana.
stack: [Python, Gemini, kubectl, kind, Jaeger, Online Boutique]
plot:
  title: Faults diagnosed correctly, of 24 per blind round
  note: Four rounds; before each, the code was frozen and an author who could not see it wrote 24 new faults. The baseline picks the service with the highest error rate.
  min: 0
  max: 24
  digits: 0
  rows:
    - { label: "Round 1, baseline", v: 2 }
    - { label: "Round 1, TraceProof", v: 15, mark: true }
    - { label: "Round 2, baseline", v: 1 }
    - { label: "Round 2, TraceProof", v: 16, mark: true }
    - { label: "Round 3, baseline", v: 5 }
    - { label: "Round 3, TraceProof", v: 17, mark: true }
    - { label: "Round 4, baseline", v: 4 }
    - { label: "Round 4, TraceProof", v: 15, mark: true }
---

## How it works

1. **Collect.** Read the cluster with `kubectl`, read-only. Every command is saved so it can be re-run.
2. **Narrow.** Shrink thousands of log lines to a brief: which services error, when it began, what changed.
3. **Redact.** Strip emails, IPs and keys before anything reaches the model.
4. **Propose.** Gemini suggests “maybe X broke, run check Y”, choosing only from a fixed list of checks.
5. **Check.** Deterministic code runs the check and labels it confirmed, ruled out or inconclusive. The model never sets a label.
6. **Explain and fix.** Every sentence of the summary must cite evidence or it is dropped. A fix runs as a dry run first, and only after a human clicks Approve.

A change made *after* errors began is ruled out, which is the decoy test. Without Gemini, the checks alone still name the cause.

*The repository is private; the numbers below are from its README.*

## Results: a blind test

| | Round 1 | Round 2 | Round 3 | Round 4 |
|---|---|---|---|---|
| Right overall | 15 / 24 | 16 / 24 | 17 / 24 | 15 / 24 |
| Real faults found | 9 / 18 | 12 / 19 | 13 / 18 | 10 / 17 |
| Named the wrong service | 0 | 0 | 0 | 0 |
| False alarms | 0 / 6 | 1 / 5 | 0 / 6 | 0 / 7 |
| Baseline right | 2 / 24 | 1 / 24 | 5 / 24 | 4 / 24 |

Across all 96 blind faults: no wrong services, one false alarm, no decoys followed.

## What went the other way

It found 44 of 72 real faults. The design trades recall for never pointing an on-call engineer at the wrong service: when the evidence is thin, it answers “not sure”.
