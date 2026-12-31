/** Career Counseling: menu link -> operation id, and the API paths the browser proxy lets through. */
import { type AllowedRoute } from './allowed';

export const links: Record<string, string> = {
  'career_certainty.index': 'careercounsel.certainty',
  'career_ambition.index': 'careercounsel.ambition',
  'career_alignment.index': 'careercounsel.alignment',
  'career_originality.index': 'careercounsel.originality',
  'career_interest_profile.index': 'careercounsel.interestProfile',
  'career_knowing_yourself.index': 'careercounsel.knowingYourself',
  'career_explore_occupation.index': 'careercounsel.findOccupation',
  'career_explore_college.index': 'careercounsel.colleges',
  'career_explore_course.index': 'careercounsel.courses',
  'career_explore_employer.index': 'careercounsel.employers',
  'career_intelligence.index': 'careercounsel.intelligence',
};
export const allowed: AllowedRoute[] = [
  { pattern: /^career\/explore\/(filters|results|clusters|occupations|institutes|courses|employers|sectors|advice)$/, methods: ['GET'] },
  { pattern: /^career\/explore\/occupations\/[0-9A-Za-z.-]+$/, methods: ['GET'] },
  { pattern: /^career\/counselling\/(courses|interest\/(questions|results))$/, methods: ['GET'] },
  { pattern: /^career\/students(\/\d+)?$/, methods: ['GET'] },
  { pattern: /^career\/students\/\d+\/aspiration$/, methods: ['POST'] },
];
