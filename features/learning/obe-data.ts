import { rngFor } from '@/lib/mock/gen';

export const POS = [
  { code: 'PO1', title: 'Engineering knowledge', text: 'Apply knowledge of mathematics, science and engineering fundamentals to solve complex engineering problems.' },
  { code: 'PO2', title: 'Problem analysis', text: 'Identify, formulate and analyse complex engineering problems to reach substantiated conclusions.' },
  { code: 'PO3', title: 'Design and development of solutions', text: 'Design solutions for complex problems that meet specified needs with attention to public health, safety and environment.' },
  { code: 'PO4', title: 'Investigation of complex problems', text: 'Use research-based knowledge and methods, including design of experiments and analysis of data, to reach valid conclusions.' },
  { code: 'PO5', title: 'Modern tool usage', text: 'Create, select and apply appropriate techniques, resources and modern engineering and IT tools with an understanding of their limits.' },
  { code: 'PO6', title: 'The engineer and society', text: 'Apply reasoning informed by contextual knowledge to assess societal, health, safety, legal and cultural issues.' },
  { code: 'PO7', title: 'Environment and sustainability', text: 'Understand the impact of engineering solutions in societal and environmental contexts and demonstrate the need for sustainable development.' },
  { code: 'PO8', title: 'Ethics', text: 'Apply ethical principles and commit to professional ethics, responsibilities and norms of engineering practice.' },
  { code: 'PO9', title: 'Individual and team work', text: 'Function effectively as an individual, and as a member or leader in diverse teams and multidisciplinary settings.' },
  { code: 'PO10', title: 'Communication', text: 'Communicate effectively on complex engineering activities with the engineering community and society at large.' },
  { code: 'PO11', title: 'Project management and finance', text: 'Demonstrate knowledge of engineering and management principles and apply them to manage projects in multidisciplinary environments.' },
  { code: 'PO12', title: 'Life-long learning', text: 'Recognise the need for, and have the ability to engage in, independent and life-long learning in the broadest context of technological change.' },
  { code: 'PSO1', title: 'Software development', text: 'Design and build reliable software systems using sound engineering practices.' },
  { code: 'PSO2', title: 'Data and intelligent systems', text: 'Apply data analysis and machine learning techniques to real world problems.' },
  { code: 'PSO3', title: 'Systems and networks', text: 'Configure, secure and manage computing systems and networks.' },
] as const;

export interface ObeCourse { code: string; name: string; cos: string[] }
export const OBE_COURSES: ObeCourse[] = [
  { code: 'CS501', name: 'Operating Systems', cos: ['Explain process, thread and scheduling concepts', 'Apply synchronisation techniques to classic problems', 'Analyse memory management and paging schemes', 'Compare file system and disk scheduling designs', 'Evaluate system performance using standard tools'] },
  { code: 'CS502', name: 'Database Systems', cos: ['Model data with entity relationship diagrams', 'Write SQL queries for complex requirements', 'Normalise relations up to BCNF', 'Explain transaction and concurrency control', 'Design a small database application'] },
  { code: 'CS503', name: 'Machine Learning', cos: ['Describe supervised and unsupervised learning', 'Implement regression and classification models', 'Evaluate models with suitable metrics', 'Apply clustering and dimensionality reduction', 'Build an end to end learning pipeline'] },
];

export type Level = 0 | 1 | 2 | 3;
/** Seeded CO x PO correlation matrix (0 none, 1 low, 2 medium, 3 high). Shared by mapping and attainment screens. */
export function seedMapping(course: string): Level[][] {
  const r = rngFor(`copo|${course}`);
  const n = OBE_COURSES.find((c) => c.code === course)?.cos.length ?? 5;
  return Array.from({ length: n }, () => POS.map((_, pi) => {
    const strong = pi < 5 || pi >= 12;
    return (r.chance(strong ? 0.62 : 0.28) ? r.weighted([1, 2, 3] as Level[], [2, 4, 3]) : 0) as Level;
  }));
}
