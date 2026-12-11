// Everything the site says about Kushagra that is not a case study.
// Figures come from his GitHub READMEs and roles from his LinkedIn; nothing is rounded up or invented.

export const person = {
  name: 'Kushagra Tewari',
  line: 'I build ML systems end to end and measure them honestly.',
  about:
    'B.E. Robotics and AI at Dayananda Sagar College of Engineering, Bengaluru (2024 to 2028). ROS and simulation intern at Spaceborn and on the founding team at Vyavahaar; before that, AI/ML intern at LettrBlack. Open to AI/ML roles.',
  email: 'kushagratewari.eng@gmail.com',
  url: 'https://kushagratewari.cv',
};

/** The one-page CV: Kushagra's own PDF. Replace public/kushagra-tewari-cv.pdf to update it. */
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
  { area: 'Robotics', items: 'ROS, Gazebo' },
  { area: 'Data and MLOps', items: 'SQL, Dagster, MLflow, Prometheus' },
  { area: 'Code', items: 'Python, C++, Java, TypeScript; data structures and algorithms' },
  { area: 'Speaks', items: 'Hindi (native), English (professional), French and German (elementary)' },
];

export interface Build { name: string; short: string; href?: string; /** Shorter name for the file tree. */ file?: string }

export const hackathons: Build[] = [
  { name: 'ASHA Voice Copilot', short: 'Voice-first visit records for community health workers, in five languages.', href: 'https://github.com/Kaushik142006/ASHA-Voice-Copilot' },
  { name: 'MECH-AI', short: 'Describe a part in plain English; get a 3D model and a stress simulation.', href: 'https://github.com/Kushagra514/Mech-v3' },
  { name: 'Health Misinformation Detection', file: 'health-misinfo', short: 'Brute Force Hackathon, Oct 2025: flags false health claims with NLP and a human check. Python, Flask, TensorFlow.' },
  { name: 'Dadi', short: 'A scam-awareness practice call with a multilingual grandmother decoy.', href: 'https://huggingface.co/spaces/kushagra123423/dadi-vs-digital-arrest' },
];

export const education = [
  { what: 'B.E. Robotics and Artificial Intelligence', where: 'Dayananda Sagar College of Engineering, Bengaluru', when: '2024 – 2028' },
  { what: 'Senior secondary (CBSE)', where: '', when: '2022 – 2024' },
  { what: 'Schooling', where: 'Stella Maris Inter College', when: '2012 – 2022' },
];

export const certifications = [
  { what: 'Prompt Design in Vertex AI skill badge', who: 'Google', when: 'Sep 2026' },
  { what: '100 Days of Code: The Complete Python Pro Bootcamp', who: 'Udemy', when: '' },
];
