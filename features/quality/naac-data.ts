/** NAAC criteria for affiliated colleges (1000 point scale) and their key indicators. Legacy: sqaa/ sqaa_master (levels), sqaa_marks, sqaa_documents. */
export interface Criterion { no: number; title: string; weight: number; indicators: [code: string, title: string, kind: 'Quantitative' | 'Qualitative' | 'Mixed'][] }
export const CRITERIA: Criterion[] = [
  { no: 1, title: 'Curricular aspects', weight: 100, indicators: [['1.1', 'Curriculum design and development', 'Mixed'], ['1.2', 'Academic flexibility', 'Quantitative'], ['1.3', 'Curriculum enrichment', 'Mixed'], ['1.4', 'Feedback system', 'Qualitative']] },
  { no: 2, title: 'Teaching-learning and evaluation', weight: 350, indicators: [['2.1', 'Student enrolment and profile', 'Quantitative'], ['2.2', 'Catering to student diversity', 'Mixed'], ['2.3', 'Teaching-learning process', 'Qualitative'], ['2.4', 'Teacher profile and quality', 'Quantitative'], ['2.5', 'Evaluation process and reforms', 'Mixed'], ['2.6', 'Student performance and learning outcomes', 'Mixed'], ['2.7', 'Student satisfaction survey', 'Quantitative']] },
  { no: 3, title: 'Research, innovations and extension', weight: 110, indicators: [['3.1', 'Promotion of research and facilities', 'Mixed'], ['3.2', 'Resource mobilisation for research', 'Quantitative'], ['3.3', 'Innovation ecosystem', 'Mixed'], ['3.4', 'Research publications and awards', 'Quantitative'], ['3.5', 'Consultancy', 'Quantitative'], ['3.6', 'Extension activities', 'Mixed'], ['3.7', 'Collaboration', 'Quantitative']] },
  { no: 4, title: 'Infrastructure and learning resources', weight: 100, indicators: [['4.1', 'Physical facilities', 'Mixed'], ['4.2', 'Library as a learning resource', 'Mixed'], ['4.3', 'IT infrastructure', 'Mixed'], ['4.4', 'Maintenance of campus infrastructure', 'Mixed']] },
  { no: 5, title: 'Student support and progression', weight: 130, indicators: [['5.1', 'Student support', 'Mixed'], ['5.2', 'Student progression', 'Quantitative'], ['5.3', 'Student participation and activities', 'Quantitative'], ['5.4', 'Alumni engagement', 'Mixed']] },
  { no: 6, title: 'Governance, leadership and management', weight: 100, indicators: [['6.1', 'Institutional vision and leadership', 'Qualitative'], ['6.2', 'Strategy development and deployment', 'Qualitative'], ['6.3', 'Faculty empowerment strategies', 'Mixed'], ['6.4', 'Financial management and resource mobilisation', 'Mixed'], ['6.5', 'Internal quality assurance system', 'Mixed']] },
  { no: 7, title: 'Institutional values and best practices', weight: 110, indicators: [['7.1', 'Institutional values and social responsibilities', 'Mixed'], ['7.2', 'Best practices', 'Qualitative'], ['7.3', 'Institutional distinctiveness', 'Qualitative']] },
];

/** Seeded status of each criterion: share of metrics with evidence, and provisional self-score. */
export const CRITERIA_PROGRESS = [
  { done: 18, total: 22, score: 71 },
  { done: 39, total: 48, score: 262 },
  { done: 22, total: 37, score: 64 },
  { done: 14, total: 17, score: 79 },
  { done: 20, total: 24, score: 104 },
  { done: 15, total: 19, score: 74 },
  { done: 6, total: 12, score: 58 },
];
