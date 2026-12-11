---
title: ClaimSight
order: 3
kicker: Cashless health-claim decisions, with every deducted rupee traced to a policy clause.
summary: Models read scanned hospital bills and map diagnoses to ICD-10; a deterministic engine applies the policy wording, so arithmetic never goes through an LLM. End to end, 90% of clean bills and 56% of scanned ones pay within 1% of the true amount.
otherWay: Line-item F1 hid payout risk. Fixing three extraction bugs moved clean bills paid within 1% from 55% to 78.8%, with almost no change in F1.
home: "Reads scanned hospital bills and applies the policy wording as code. **90% of clean and 56% of scanned bills** pay within 1% of the right amount."
homeOther: "Line-item F1 hid payout risk, so payout became the metric."
caveat: "All claims and bills are synthetic, made by ClaimForge."
private: true
stack: [PyTorch, RapidOCR, SapBERT, Qwen2.5-7B via Ollama, gradient boosting, HiGHS]
plot:
  title: Bills paid within 1% of the true payout
  note: The same 80 evaluation bills and the same OCR; baseline layout rules against the learned layout model. Single runs, no interval reported.
  min: 0
  max: 100
  digits: 1
  rows:
    - { label: "Scanned, baseline rules", v: 45.5 }
    - { label: "Scanned, layout model", v: 59.1, mark: true }
    - { label: "Clean, baseline rules", v: 80.0 }
    - { label: "Clean, layout model", v: 93.8, mark: true }
---

## The problem

IRDAI requires insurers to decide a cashless pre-authorisation within 1 hour and a final discharge within 3. A medical officer reads scanned bills by hand and applies room-rent caps, proportionate deductions, waiting periods and IRDAI's non-payable lists.

ClaimSight splits that work in two. **Models read and map**: a scanned bill becomes structured line items, free text becomes ICD-10 codes. **A deterministic engine computes**: policy wording compiled to code, where every deduction carries a reason code and the clause it comes from.

*The repository is private; the numbers below are from its README.*

## What I built

- **A policy-as-code engine** for the Arogya Sanjeevani wording, clause by clause, including IRDAI's 68 non-payable items parsed from the policy PDF.
- **ClaimForge**, a generator of labelled synthetic claims, because there is no public Indian claims dataset and there shouldn't be. Claims are rendered as hospital bills, half of them scan-degraded.
- **A layout transformer over OCR words** (6.5M parameters, trained on CPU) with labels made by rendering each bill twice, the second time with every cell painted a unique colour. No hand annotation.
- **An ICD-10 linker** with SapBERT over every surface form CMS publishes: 81.6% category accuracy at rank 1 and 93.6% policy-equivalent on clinician-style diagnosis strings it was never tuned on.
- **A policy compiler**: a local 7B model drafts the rules from an insurer's wording, and deterministic checks send every error they find to a reviewer. On Go Digit's wording the compiled file pays all 5,000 test claims exactly as the hand-encoded one.
- **Fraud, waste and abuse checks** that never use fraud labels: reviewing 2% of claims catches 86% of the abusive excess payable.

## What went the other way

- **Line-item F1 hid payout risk.** A misread “8” in a room rate moves a whole claim through proportionate deduction. Fixing three bugs moved payout-within-1% on clean bills from 55% to 78.8% with almost no change in F1, so payout became the metric.
- **The model copies text well and classifies it badly.** It copied an insurer's exceptions word for word, then mapped them to the wrong categories, and repeated the mistake when told. Moving that mapping into a lookup table took wrong payouts from 1,911 to 0.
- **The learned fraud ranker missed the costliest scheme.** It caught 9% of duplicate claims; the rules caught all of them. Trained without a scheme, its recall on that scheme fell to 31–44% for four of eight.
- **The self-consistency gate is weaker than hoped.** 8 of the 27 scans that passed it were still wrong: the money added up while a description was garbled.

