// Everything the site says about Kushagra that is not a case study.
// Figures come from his GitHub READMEs and roles from his LinkedIn; nothing is rounded up or invented.

export const person = {
  name: 'Kushagra Tewari',
  line: 'I build ML systems end to end and measure them honestly.',
  about:
    'B.E. Robotics and AI, Bengaluru. ROS and simulation intern at Spaceborn and on the founding team at Vyavahaar; before that, AI/ML intern at LettrBlack. Open to AI/ML roles.',
  email: 'kushagratewari.eng@gmail.com',
  url: 'https://kushagratewari.cv',
};

/** The one-page CV, built from cv/cv.html with `npm run cv`. */
export const cv = '/kushagra-tewari-cv.pdf';

export const links = [
  { label: 'Email', href: `mailto:${person.email}`, text: person.email },
  { label: 'GitHub', href: 'https://github.com/Kushagra514', text: 'github.com/Kushagra514' },
  { label: 'LinkedIn', href: 'https://www.linkedin.com/in/kushagra-tewari-536a92332', text: 'linkedin.com/in/kushagra-tewari' },
  { label: 'Codolio', href: 'https://codolio.com/profile/Kushu_12', text: 'codolio.com/profile/Kushu_12' },
];

export const practice = 'Outside projects: 1,200+ problems solved across 53 contests on Codolio.';

export const toolkit = [
  { area: 'Modelling', items: 'PyTorch, LightGBM, graph neural networks, scikit-learn, conformal prediction' },
  { area: 'Language models', items: 'Hugging Face, LoRA and QLoRA, distillation, retrieval with FAISS, Ollama' },
  { area: 'Systems', items: 'FastAPI, Kafka and Redpanda, Redis, Docker, Kubernetes' },
  { area: 'Data and MLOps', items: 'SQL, Dagster, MLflow, Prometheus' },
  { area: 'Also', items: 'C++, Java, TypeScript' },
];

export interface Build { name: string; short: string; href: string }

export const hackathons: Build[] = [
  { name: 'ASHA Voice Copilot', short: 'Voice-first visit records for community health workers, in five languages.', href: 'https://github.com/Kaushik142006/ASHA-Voice-Copilot' },
  { name: 'MECH-AI', short: 'Describe a part in plain English; get a 3D model and a stress simulation.', href: 'https://github.com/Kushagra514/Mech-v3' },
  { name: 'Dadi', short: 'A scam-awareness practice call with a multilingual grandmother decoy.', href: 'https://huggingface.co/spaces/kushagra123423/dadi-vs-digital-arrest' },
];
