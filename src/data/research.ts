// The reading room: papers Kushagra has read and understood. Figures come from the repository named.

export interface Study {
  id: string;
  title: string;
  paper: string;
  note: string;
  href?: string;
}

export const studies: Study[] = [
  {
    id: 'resnet',
    title: 'Deep residual learning',
    paper: 'He, Zhang, Ren and Sun, CVPR 2016',
    note: 'Studied closely and rebuilt from first principles. Reproduced the degradation problem on CIFAR-10: Plain-32 trained to 80.3% against 85.1% for Plain-20.',
    href: 'https://github.com/Kushagra514/Resnet-from-scratch-He-et-al.-2016-CVPR-',
  },
  {
    id: 'backprop',
    title: 'Backpropagation',
    paper: 'Rumelhart, Hinton and Williams, 1986',
    note: 'Internalised by deriving every gradient by hand, matching PyTorch to within 1e-6.',
    href: 'https://github.com/Kushagra514/Backpropagation-from-scratch-Rumelhart-Hinton-Williams-1986-',
  },
  {
    id: 'ipi',
    title: 'Indirect prompt injection',
    paper: 'Greshake et al.',
    note: 'Read and understood: how instructions concealed in retrieved content can subvert a language model.',
  },
  {
    id: 'pipe',
    title: 'The PIPE primer',
    paper: 'Prompt injection for engineers',
    note: 'Read and assimilated: a working command of prompt-injection fundamentals and defences.',
  },
];

/** Not read yet: queued for later. */
export const queue: { title: string; href?: string }[] = [
  { title: 'RSI-Exam 1.0: Benchmarking Recursive Self-Improvement through Executable Research', href: 'https://arxiv.org/abs/2612.12838' },
  { title: 'SpatialRT: Over 200x Acceleration for Photorealistic Embodied Simulation', href: 'https://arxiv.org/abs/2612.14607' },
  { title: 'Pickle files as an attack surface, through Trail of Bits’ fickling' },
];
