// The cork board above the desk: where the work so far has come from, pinned in order and joined by thread.
// Roles and dates come from Kushagra's LinkedIn; projects without a date there carry none here.
// Hackathons are kept out of this map; they have their own folder on the monitor.

export interface Pin {
  title: string;
  note: string;
  kind: 'study' | 'work' | 'hackathon' | 'project' | 'next';
  when?: string;
  /** The project's file on the monitor, if it has one. */
  file?: string;
}

export const career: Pin[] = [
  { kind: 'study', title: 'B.E. Robotics and AI', note: 'Dayananda Sagar College of Engineering', when: '2024 to 2028' },
  { kind: 'work', title: 'LettrBlack', note: 'AI/ML intern, remote', when: 'Nov 2025 to Feb 2026' },
  { kind: 'project', title: 'TraceProof', note: 'Names the broken service in a Kubernetes outage', file: 'traceproof' },
  { kind: 'project', title: 'RingBreaker', note: 'Money-laundering rings in a live payment stream', file: 'ringbreaker' },
  { kind: 'project', title: 'Downshift', note: 'A small model that knows when to ask a large one', file: 'downshift' },
  { kind: 'project', title: 'ClaimSight', note: 'Health-claim payouts traced to policy clauses', file: 'claimsight' },
  { kind: 'project', title: 'FreshCast', note: 'Grocery orders from the demand stockouts hide', file: 'freshcast' },
  { kind: 'project', title: 'Encore', note: 'Next-track recommendation on 46.5M listens', file: 'encore' },
  { kind: 'work', title: 'Spaceborn', note: 'ROS and simulation intern, part-time', when: 'Oct 2026 to now' },
  { kind: 'work', title: 'Vyavahaar', note: 'Founding team member, part-time', when: 'Oct 2026 to now' },
  { kind: 'next', title: 'Next', note: 'AI/ML roles in Bengaluru, remote or hybrid' },
];
