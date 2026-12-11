// The cork board above the desk: where the work so far has come from, pinned in order and joined by thread.
// Only facts already on the site are here. `when` is left empty until Kushagra confirms the dates;
// a card shows its date only once one is filled in.

export interface Pin {
  title: string;
  note: string;
  kind: 'study' | 'hackathon' | 'project' | 'next';
  when?: string;
  /** The project's file on the monitor, if it has one. */
  file?: string;
}

export const career: Pin[] = [
  { kind: 'study', title: 'B.E. Robotics and AI', note: 'Bengaluru' },
  { kind: 'hackathon', title: 'ASHA Voice Copilot', note: 'Visit records for health workers, by voice, in five languages' },
  { kind: 'hackathon', title: 'MECH-AI', note: 'A part described in English becomes a 3D model and a stress test' },
  { kind: 'hackathon', title: 'Dadi', note: 'A practice scam call with a grandmother decoy' },
  { kind: 'hackathon', title: 'TraceProof', note: 'Names the broken service in a Kubernetes outage', file: 'traceproof' },
  { kind: 'project', title: 'RingBreaker', note: 'Money-laundering rings in a live payment stream', file: 'ringbreaker' },
  { kind: 'project', title: 'Downshift', note: 'A small model that knows when to ask a large one', file: 'downshift' },
  { kind: 'project', title: 'ClaimSight', note: 'Health-claim payouts traced to policy clauses', file: 'claimsight' },
  { kind: 'project', title: 'FreshCast', note: 'Grocery orders from the demand stockouts hide', file: 'freshcast' },
  { kind: 'project', title: 'Encore', note: 'Next-track recommendation on 46.5M listens', file: 'encore' },
  { kind: 'next', title: 'Next', note: 'An AI/ML or software internship' },
];
