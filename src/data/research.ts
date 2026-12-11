// The reading room: papers Kushagra has rebuilt or studied closely. Every figure is copied from the
// README of the repository named; where a number belongs to the paper rather than to his own run, it says so.

export interface Study {
  id: string;
  title: string;
  paper: string;
  kind: string;
  question: string;
  did: string;
  found: string[];
  open: string;
  href?: string;
}

export const studies: Study[] = [
  {
    id: 'resnet',
    title: 'Why deeper networks stop training well',
    paper: 'He, Zhang, Ren and Sun, “Deep Residual Learning for Image Recognition”, CVPR 2016',
    kind: 'Rebuilt from scratch, on CIFAR-10',
    question:
      'Adding layers should make a network more capable. The paper found that past a point, plain networks get worse even on their own training data. I wanted to see that happen before trusting the fix.',
    did:
      'Built CIFAR-style plain networks at 20 and 32 layers (16, 32, then 64 channels), trained both for 50 epochs under the same settings, and wrote the residual blocks with identity and projection shortcuts.',
    found: [
      'Plain-20 reached about 85.1% training accuracy, at a training loss near 0.431.',
      'Plain-32, with twelve more layers, reached only about 80.3%, at a training loss near 0.580.',
      'The deeper network fit its own training set worse: the degradation the paper describes, not overfitting.',
    ],
    open:
      'One setup is not proof; initialisation and optimiser settings can do the same thing. Next is the matched comparison: Plain-20, 32 and 44 against ResNet-20, 32 and 44, without assuming the residual networks win.',
    href: 'https://github.com/Kushagra514/Resnet-from-scratch-He-et-al.-2016-CVPR-',
  },
  {
    id: 'backprop',
    title: 'Backpropagation, by hand',
    paper: 'Rumelhart, Hinton and Williams, “Learning representations by back-propagating errors”, 1986',
    kind: 'Re-derived and coded without autograd',
    question:
      'Every framework hides the chain rule behind one call. I wanted to write each gradient myself, from one neuron upward, and know exactly where every term comes from.',
    did:
      'Five steps: a single sigmoid neuron, a layer of two, a 2-2-1 network with a hidden layer, the same network over four examples, and finally the same forward and backward pass run beside PyTorch.',
    found: [
      'Every weight and bias passed a numerical gradient check, nudged one at a time by 1e-6.',
      'The hand-written gradients matched PyTorch’s autograd to within 1e-6 on all four parameter tensors.',
    ],
    open:
      'This is a re-derivation, not a reproduction of the paper’s experiments, and it stays with sigmoid activations; ReLU and softmax are not covered yet.',
    href: 'https://github.com/Kushagra514/Backpropagation-from-scratch-Rumelhart-Hinton-Williams-1986-',
  },
  {
    id: 'suspension',
    title: 'A rover that learns to lift its own wheels',
    paper: 'Active five-bar suspension with Soft Actor-Critic, arXiv 2406.18899',
    kind: 'Paper study, towards a reimplementation in Gazebo and ROS',
    question:
      'Rocker-bogie suspensions only react to the ground. This paper lets a learned policy reshape the suspension before an obstacle, so the chassis stays level while the rover climbs.',
    did:
      'Worked through the system end to end: the five-bar linkage, the four numbers the policy sees (pitch, roll, distance to the obstacle, its height), the four control-link angles it chooses, and the PID loops that turn those angles into motor motion.',
    found: [
      'The paper reports peak chassis pitch falling from 21.31° with a passive suspension to 10.73° with the active one.',
      'It reports about 0.7 m/s held over a 32 cm obstacle, and SAC converging in fewer steps than DDPG, TD3 and PPO.',
    ],
    open:
      'These are the paper’s numbers, from simulation only; the authors say real hardware still needs to confirm them. My own Gazebo run is the next step.',
    href: 'https://github.com/Kushagra514/Autonomous-Five-Bar-Suspension-SAC',
  },
];

export const reading = [
  { topic: 'Indirect prompt injection', source: 'Greshake et al., and the llm-security repository' },
  { topic: 'Pickle files as an attack surface', source: 'Trail of Bits’ fickling, read towards contributing' },
  { topic: 'Prompt injection for engineers', source: 'the PIPE primer, kept as quick-revision notes' },
];
