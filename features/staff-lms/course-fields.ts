import type { Named } from '@/services/staff-lms';
import type { FormField } from '@/features/talent/record-form';
import { byId } from './shared';

const yesNo = [{ value: '1', label: 'Yes' }, { value: '0', label: 'No' }];

export const courseFields = (departments: Named[]): FormField[] => [
  { key: 'title', label: 'Course name', required: true },
  { key: 'department_id', label: 'Department', type: 'select', options: byId(departments) },
  { key: 'status', label: 'Status', type: 'select', options: [{ value: 'active', label: 'Active' }, { value: 'inactive', label: 'Inactive' }] },
  { key: 'category', label: 'Category' }, { key: 'course_type', label: 'Type' }, { key: 'code', label: 'Course code' }, { key: 'language', label: 'Language' },
  { key: 'duration_minutes', label: 'Duration (minutes)', type: 'number' },
  { key: 'enrollment_rule', label: 'Enrolment', type: 'select', options: [{ value: 'open', label: 'Open' }, { value: 'approval', label: 'Approval required' }] },
  { key: 'is_mandatory', label: 'Required training', type: 'select', options: yesNo },
  { key: 'passing_score', label: 'Passing score (%)', type: 'number' }, { key: 'max_attempts', label: 'Maximum attempts (blank = no limit)', type: 'number' },
  { key: 'certificate_enabled', label: 'Issue certificate', type: 'select', options: yesNo },
  { key: 'certificate_validity_months', label: 'Certificate valid for (months)', type: 'number' },
  { key: 'sessions_count', label: 'Sessions count toward completion', type: 'select', options: yesNo },
  { key: 'short_description', label: 'Short description', type: 'area' }, { key: 'description', label: 'Description', type: 'area' },
];
