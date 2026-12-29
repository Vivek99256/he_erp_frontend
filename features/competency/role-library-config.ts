import type { LibraryKind } from '@/services/role-library';

/** The fields of the eight tabs, as in the source project (G2G libraries/library-config). */
export interface LibraryField {
  key: string; label: string;
  /** text is the default. `suggest` accepts new values; `role` and `roleDepartment` choose from the job roles. */
  type?: 'textarea' | 'select' | 'suggest' | 'role' | 'roleDepartment';
  options?: string[];
  suggest?: 'category' | 'sub_category' | 'departments' | 'sub_departments' | 'micro_categories' | 'work_functions';
  required?: boolean; column?: boolean; more?: boolean; help?: string; placeholder?: string;
}
export interface LibraryTab { id: LibraryKind; label: string; singular: string; description: string; titleKey: string; sorts: [string, string][]; fields: LibraryField[] }

const SORT_TITLE: [string, string][] = [['title', 'Title'], ['category', 'Category'], ['created_at', 'Created'], ['updated_at', 'Last updated']];
const long = (key: string, label: string): LibraryField => ({ key, label, type: 'textarea', more: true });
const tags = (key: string): LibraryField => ({ key, label: 'Tags', help: 'Comma separated.', more: true });
const kasa = (extra: LibraryField[]): LibraryField[] => [
  { key: 'title', label: 'Title', required: true, column: true },
  { key: 'category', label: 'Category', type: 'suggest', suggest: 'category', column: true },
  { key: 'sub_category', label: 'Sub category', type: 'suggest', suggest: 'sub_category', column: true },
  { key: 'description', label: 'Description', type: 'textarea', column: true },
  { key: 'assessment_method', label: 'Assessment method', placeholder: 'e.g. MCQ, Case study', more: true },
  { key: 'business_link', label: 'Reference link', placeholder: 'https://…', more: true },
  ...extra,
];
const LEVELS = ['Low', 'Medium', 'High', 'Critical'];
const STATUS: LibraryField = { key: 'status', label: 'Status', type: 'select', options: ['Active', 'Inactive'], column: true };

export const LIBRARY_TABS: LibraryTab[] = [
  { id: 'jobrole', label: 'Job Role', singular: 'job role', titleKey: 'jobrole',
    description: 'The role catalogue: what each role does, which department owns it and how it is expected to perform. A job role is also a designation in HRMS.',
    sorts: [['jobrole', 'Job role'], ['department', 'Department'], ['jobrole_category', 'Role category'], ['created_at', 'Created']],
    fields: [
      { key: 'jobrole', label: 'Job role', required: true, column: true },
      { key: 'department', label: 'Department', type: 'suggest', suggest: 'departments', column: true },
      { key: 'sub_department', label: 'Sub department', type: 'suggest', suggest: 'sub_departments' },
      { key: 'jobrole_category', label: 'Role category', type: 'suggest', suggest: 'category', column: true },
      { key: 'description', label: 'Description', type: 'textarea', column: true },
      STATUS,
      long('performance_expectation', 'Performance expectation'),
      { key: 'job_level', label: 'Job level', placeholder: 'e.g. Senior', more: true },
      long('responsibilities', 'Responsibilities'),
      { key: 'education', label: 'Education', more: true },
      { key: 'experience', label: 'Experience', more: true },
      { key: 'training', label: 'Training', more: true },
      { key: 'related_jobrole', label: 'Related roles', help: 'Comma separated.', more: true },
      tags('keyword_tags'),
      { key: 'sequence_order', label: 'Sequence order', help: 'Where this role sits in the department listing.', more: true },
    ] },
  { id: 'task', label: 'Job Role Task', singular: 'task', titleKey: 'task',
    description: 'Tasks grouped by critical work function, so every role has an explicit list of what it actually does.',
    sorts: [['task', 'Task'], ['jobrole', 'Job role'], ['critical_work_function', 'Work function'], ['created_at', 'Created']],
    fields: [
      { key: 'task', label: 'Task', type: 'textarea', required: true, column: true, placeholder: 'What the role has to do' },
      { key: 'department', label: 'Department', type: 'roleDepartment', help: 'Narrows the job roles below.' },
      { key: 'jobrole_id', label: 'Job role', type: 'role', required: true, column: true, help: 'Create the role in the Job Role tab first if it is missing.' },
      { key: 'critical_work_function', label: 'Critical work function', type: 'suggest', suggest: 'work_functions', column: true },
      { key: 'task_category', label: 'Task category', type: 'suggest', suggest: 'category', column: true },
      { key: 'task_type', label: 'Task type', type: 'select', options: LEVELS, column: true },
      { key: 'track', label: 'Track', more: true },
      { key: 'sector', label: 'Sector', more: true },
    ] },
  { id: 'skill', label: 'Skill', singular: 'skill', titleKey: 'title', description: 'Every skill this organisation tracks.', sorts: SORT_TITLE,
    fields: [
      { key: 'title', label: 'Title', required: true, column: true },
      { key: 'category', label: 'Category', type: 'suggest', suggest: 'category', column: true },
      { key: 'sub_category', label: 'Sub category', type: 'suggest', suggest: 'sub_category', column: true },
      { key: 'micro_category', label: 'Micro category', type: 'suggest', suggest: 'micro_categories', help: 'The third level below sub category.' },
      { key: 'description', label: 'Description', type: 'textarea', column: true },
      STATUS,
    ] },
  { id: 'knowledge', label: 'Knowledge', singular: 'knowledge item', titleKey: 'title', description: 'What people need to know: concepts, theory and the references behind them.', sorts: SORT_TITLE,
    fields: kasa([
      long('key_concepts', 'Key concepts'), long('theoretical_foundation', 'Theoretical foundation'),
      { key: 'complexity_level', label: 'Complexity level', type: 'select', options: ['Basic', 'Intermediate', 'Advanced', 'Expert'], more: true },
      { key: 'proficiency_expectation', label: 'Proficiency expectation', more: true },
      long('references', 'References'), long('certification_options', 'Certification options'), long('compliance_relevance', 'Compliance relevance'), tags('knowledge_tags'),
    ]) },
  { id: 'ability', label: 'Ability', singular: 'ability', titleKey: 'title', description: 'The cognitive and physical capacities a role draws on, and how each one is measured.', sorts: SORT_TITLE,
    fields: kasa([
      long('cognitive_elements', 'Cognitive elements'), long('psychomotor_elements', 'Psychomotor elements'), long('measurement_metrics', 'Measurement metrics'),
      { key: 'importance_level', label: 'Importance level', type: 'select', options: LEVELS, more: true },
      long('common_challenges', 'Common challenges'), long('improvement_tips', 'Improvement tips'), tags('ability_tags'),
    ]) },
  { id: 'attitude', label: 'Attitude', singular: 'attitude', titleKey: 'title', description: 'The mindsets the organisation expects, how they are developed and what their absence looks like.', sorts: SORT_TITLE,
    fields: kasa([
      long('development_methods', 'Development methods'), long('negative_indicators', 'Negative indicators'), long('improvement_strategies', 'Improvement strategies'),
      long('cultural_alignment', 'Cultural alignment'), tags('attitude_tags'),
    ]) },
  { id: 'behaviour', label: 'Behaviour', singular: 'behaviour', titleKey: 'title', description: 'Observable behaviours with the indicators, metrics and coaching notes that make them assessable.', sorts: SORT_TITLE,
    fields: kasa([
      long('measurable_indicators', 'Measurable indicators'), long('behaviour_alternatives', 'Alternative behaviours'), long('performance_metrics', 'Performance metrics'),
      long('risk_implications', 'Risk implications'), long('coaching_guidelines', 'Coaching guidelines'), tags('behaviour_tags'),
    ]) },
  { id: 'thinking', label: 'Thinking tools', singular: 'thinking tool', titleKey: 'title', description: 'Mental models, frameworks and matrices: the thinking tools behind the work rather than the work itself.',
    sorts: [['title', 'Title'], ['category', 'Type']],
    fields: [
      { key: 'title', label: 'Title', required: true, column: true, placeholder: 'e.g. Second-Order Thinking' },
      { key: 'category', label: 'Type', type: 'select', options: ['mental models', 'frameworks', 'matrices'], required: true, column: true },
      { key: 'description', label: 'Description', type: 'textarea', column: true },
      { key: 'difficulty_level', label: 'Difficulty', type: 'select', options: ['beginner', 'intermediate', 'advanced'], column: true },
      long('purpose', 'Purpose'), long('when_to_use', 'When to use'), long('benefits', 'Benefits'), long('limitations', 'Limitations'), long('example_use_case', 'Example use case'), tags('tags'),
    ] },
];
