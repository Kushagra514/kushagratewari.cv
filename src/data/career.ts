// The cork board above the desk: where the work so far has come from, pinned in order and joined by thread.
// Roles and dates come from Kushagra's LinkedIn.
// Only education and roles are pinned here; projects and hackathons live on the monitor.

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
  { kind: 'work', title: 'Spaceborn', note: 'ROS and simulation intern, part-time', when: 'Oct 2026 to now' },
  { kind: 'work', title: 'Vyavahaar', note: 'Founding team member, part-time', when: 'Oct 2026 to now' },
  { kind: 'next', title: 'Next', note: 'AI/ML roles in Bengaluru, remote or hybrid' },
];
