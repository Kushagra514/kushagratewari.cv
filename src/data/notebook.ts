// The notebook on the desk: one spread per project.
// Left page: how it fits together, drawn as boxes and arrows, and three numbers.
// Right page: what went the other way, and the caveat.
// Every label and number here comes from that project's write-up in src/content/work/.
//
// Diagram coordinates are fractions: x across the page's writing area, y down the diagram's area.
// A label may span lines with \n. An edge can carry a short label and be dashed (a check, not a flow).

export interface Node { id: string; label: string; x: number; y: number; ink?: 'red' }
export interface Edge { from: string; to: string; label?: string; dashed?: boolean; bend?: number }
export interface Spread {
  flow: string; // the diagram in one sentence, for screen readers
  nodes: Node[];
  edges: Edge[];
  aside?: { text: string; x: number; y: number };
  numbers: string[];
  other: string[];
  caveat: string;
}

export const NOTEBOOK: Record<string, Spread> = {
  ringbreaker: {
    flow: 'Payments arrive on Kafka; Redis builds 47 point-in-time features with one Lua script per transaction; LightGBM scores each payment; suspicious payments are mined into rings; an investigator console explains each one. An offline pipeline computes the same 47 numbers, checked bit for bit.',
    nodes: [
      { id: 'pay', label: 'payments\n(Kafka)', x: 0.16, y: 0.08 },
      { id: 'feat', label: 'Redis features\n47, one Lua call', x: 0.82, y: 0.08 },
      { id: 'off', label: 'offline pipeline\nprefix sums', x: 0.16, y: 0.42 },
      { id: 'gbm', label: 'LightGBM\nscore', x: 0.82, y: 0.42 },
      { id: 'ring', label: 'ring mining\nin time order', x: 0.82, y: 0.78 },
      { id: 'con', label: 'investigator\nconsole', x: 0.16, y: 0.78 },
    ],
    edges: [
      { from: 'pay', to: 'feat' },
      { from: 'off', to: 'feat', label: 'same 47 numbers', dashed: true },
      { from: 'feat', to: 'gbm', label: '1.4 ms' },
      { from: 'gbm', to: 'ring', label: '1,137 alerts' },
      { from: 'ring', to: 'con', label: '151 rings' },
    ],
    aside: { text: 'a GNN was tried here, and lost', x: 0.2, y: 0.61 },
    numbers: ['about 10K payments a second per worker', 'live = offline, bit for bit, 100K payments', 'F1 0.672, and 0.723 with rings'],
    other: [
      'The causal GNN lost to hand-built graph features: 0.613 against 0.672 F1. The 0.642 I first reported was its best seed.',
      'The test window flatters every model: 36% of test positives sit in 1,108 rows.',
      'The score alone is a poor drift alarm. Tripling amounts cut F1 to 0.14 while its PSI stayed low.',
    ],
    caveat: 'AMLworld is synthetic; five seeds, one split.',
  },
  downshift: {
    flow: 'A 22M-parameter MiniLM student answers each query. A threshold set by Conformal Risk Control on a calibration set decides whether to keep its answer or escalate to a LoRA-tuned Qwen2.5-1.5B teacher.',
    nodes: [
      { id: 'q', label: 'a support\nquery', x: 0.16, y: 0.08 },
      { id: 's', label: 'MiniLM student\n22M params', x: 0.82, y: 0.08 },
      { id: 'cal', label: 'calibration\nset', x: 0.16, y: 0.42 },
      { id: 'g', label: 'sure enough?\nCRC cutoff', x: 0.82, y: 0.42, ink: 'red' },
      { id: 't', label: 'Qwen2.5-1.5B\nLoRA teacher', x: 0.16, y: 0.8 },
      { id: 'a', label: 'answer', x: 0.82, y: 0.8 },
    ],
    edges: [
      { from: 'q', to: 's' },
      { from: 's', to: 'g' },
      { from: 'cal', to: 'g', label: 'sets ε', dashed: true },
      { from: 'g', to: 'a', label: 'yes' },
      { from: 'g', to: 't', label: 'no: 11–19%' },
      { from: 't', to: 'a' },
    ],
    numbers: ['93.8% at a 2–3% error target', 'teacher alone: 93.6%', 'served: p50 7.1 ms'],
    other: [
      'Distillation never beat a matched control. LLM paraphrases of the training queries helped instead.',
      'The guarantee is an average: at ε = 5%, 36 of 77 intents run above 5%.',
      'Under label shift it breaks until the threshold is recalibrated on recent queries.',
    ],
    caveat: 'One dataset, one language, short queries.',
  },
  claimsight: {
    flow: 'A scanned hospital bill goes through OCR and a layout model to become line items, and diagnoses are mapped to ICD-10 with SapBERT. A local 7B model drafts the policy rules, which are checked and reviewed. A deterministic policy engine computes the payout, with the clause behind every deduction.',
    nodes: [
      { id: 'bill', label: 'scanned\nhospital bill', x: 0.16, y: 0.08 },
      { id: 'ocr', label: 'OCR + layout\nmodel (6.5M)', x: 0.82, y: 0.08 },
      { id: 'pw', label: 'policy wording\n7B drafts rules', x: 0.16, y: 0.44 },
      { id: 'li', label: 'line items +\nICD-10 (SapBERT)', x: 0.82, y: 0.44 },
      { id: 'pay', label: 'payout, a clause\nper deduction', x: 0.16, y: 0.8 },
      { id: 'eng', label: 'policy engine\nplain code', x: 0.82, y: 0.8, ink: 'red' },
    ],
    edges: [
      { from: 'bill', to: 'ocr' },
      { from: 'ocr', to: 'li' },
      { from: 'li', to: 'eng' },
      { from: 'pw', to: 'eng', label: 'checked, reviewed', dashed: true },
      { from: 'eng', to: 'pay' },
    ],
    aside: { text: 'no LLM does arithmetic', x: 0.45, y: 0.98 },
    numbers: ['paid within 1%: 90% clean, 56% scanned', 'ICD-10 category at rank 1: 81.6%', 'review 2%, catch 86% of abusive excess'],
    other: [
      'Line-item F1 hid payout risk. Fixing three bugs moved clean bills paid within 1% from 55% to 78.8%.',
      'The model copied text well and classified it badly. A lookup table took wrong payouts from 1,911 to 0.',
      'The self-consistency gate is weaker than hoped: 8 of 27 scans that passed were still wrong.',
    ],
    caveat: 'All claims and bills are synthetic, made by ClaimForge.',
  },
  freshcast: {
    flow: 'Hourly sales and in-stock flags for 50,000 store-product series go in. FreshCast recovers the demand hidden by stockouts, forecasts it with calibrated quantiles, and an optimiser turns the forecast into orders that respect shelf life and capacity, scored in profit.',
    nodes: [
      { id: 'd', label: 'hourly sales +\nin-stock flags', x: 0.16, y: 0.08 },
      { id: 'r', label: 'recover hidden\ndemand', x: 0.82, y: 0.08, ink: 'red' },
      { id: 'o', label: 'order optimiser\nshelf life, capacity', x: 0.16, y: 0.46 },
      { id: 'f', label: 'forecast\nquantiles', x: 0.82, y: 0.46 },
      { id: 'ord', label: 'orders for\neach dark store', x: 0.16, y: 0.82 },
      { id: 'p', label: 'scored\nin profit', x: 0.82, y: 0.82 },
    ],
    edges: [
      { from: 'd', to: 'r', label: '21% out of stock' },
      { from: 'r', to: 'f' },
      { from: 'f', to: 'o' },
      { from: 'o', to: 'ord', label: 'MIP' },
      { from: 'ord', to: 'p', dashed: true },
    ],
    numbers: ['WAPE 28.4% against 39.0% naive', '+57% profit over the store heuristic', 'beats it in 35 of 35 cost scenarios'],
    other: [
      'A +11% gain from decision-focused learning was an evaluation bug. Fixed, the gap disappears.',
      'Recovered demand is a wash over five weekly refits: 30.7% against 30.8%.',
      'With no capacity limit the MIP is slightly worse.',
    ],
    caveat: "One retailer's data, from China's front-warehouse model.",
  },
  encore: {
    flow: '46.5 million Yandex Music listens are split by time: train on everything before the last day, test on the last day with a 30-minute gap. Five recommenders are compared on NDCG@10 with bootstrap intervals; replaying each listener\'s favourites scores highest.',
    nodes: [
      { id: 'l', label: '46.5M listens\n10,000 listeners', x: 0.16, y: 0.08 },
      { id: 's', label: 'last-day split\n30-min gap', x: 0.82, y: 0.08 },
      { id: 'm', label: 'popularity  0.025\nALS  0.044\nEASE  0.098\nSASRec  0.137\nreplay  0.211', x: 0.8, y: 0.6 },
      { id: 'n', label: 'NDCG@10 +\nbootstrap CIs', x: 0.16, y: 0.6 },
    ],
    edges: [
      { from: 'l', to: 's' },
      { from: 's', to: 'm', label: 'test: the last day' },
      { from: 'm', to: 'n' },
    ],
    aside: { text: '68% of listens are replays', x: 0.16, y: 0.98 },
    numbers: ['SASRec: 1.8× the paper’s figure', 'replay your favourites: 0.211', 'replay + EASE: +0.0049'],
    other: [
      'Replay beats the transformer on listens. Profile the data before choosing the baseline.',
      'On likes, plain popularity beats every model: almost every liked track is new to the listener.',
    ],
    caveat: 'One test day, one dataset.',
  },
  traceproof: {
    flow: 'Collect cluster state read-only with kubectl, narrow thousands of log lines to a brief, redact secrets, let Gemini propose causes from a fixed list of checks, run each check in plain code, then explain with cited evidence and fix only after a human approves.',
    nodes: [
      { id: 'c', label: 'collect\nkubectl, read-only', x: 0.16, y: 0.08 },
      { id: 'n', label: 'narrow\nto a brief', x: 0.82, y: 0.08 },
      { id: 'p', label: 'Gemini\nproposes', x: 0.16, y: 0.44 },
      { id: 'r', label: 'redact\nemails, IPs, keys', x: 0.82, y: 0.44 },
      { id: 'k', label: 'code checks\nconfirm or rule out', x: 0.16, y: 0.8, ink: 'red' },
      { id: 'e', label: 'explain + fix\nhuman approves', x: 0.82, y: 0.8 },
    ],
    edges: [
      { from: 'c', to: 'n' },
      { from: 'n', to: 'r' },
      { from: 'r', to: 'p' },
      { from: 'p', to: 'k', label: 'a check', bend: 40 },
      { from: 'k', to: 'p', label: 'label', bend: 40, dashed: true },
      { from: 'k', to: 'e', label: 'cited evidence' },
    ],
    numbers: ['0 wrong services in 96 blind faults', 'one false alarm, no decoys followed', 'baseline: 1–5 of 24 per round'],
    other: [
      'It found 44 of 72 real faults, about 60%.',
      'The design trades recall for never pointing an on-call engineer at the wrong service: when evidence is thin, it says “not sure”.',
    ],
    caveat: 'Tested on one demo shop, Online Boutique.',
  },
};
