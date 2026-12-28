/** Students and users: legacy menu link -> operation id, and the API paths the browser proxy lets through. */
import { type AllowedRoute } from './allowed';

export const links: Record<string, string> = {
  'add_user.index': 'people.users',
  'student_transfer.index': 'people.migration',
  'dicipline.index': 'people.discipline',
  'teachertransfer.index': 'people.teacherTransfer',
  'training_placement.index': 'people.training',
  'student_request.index': 'people.placementStatus',
  'student_icard.index': 'people.studentCards',
  'teacher_icard.index': 'people.staffCards',
  'student_vaccination.index': 'people.vaccinations',
  'student_hw.index': 'people.heightWeight',
};

export const allowed: AllowedRoute[] = [
  { pattern: /^people\/students$/, methods: ['GET'] },
  { pattern: /^people\/(vaccinations|height-weight|training)$/, methods: ['GET', 'POST'] },
  { pattern: /^people\/(vaccinations|height-weight|training)\/\d+$/, methods: ['PUT', 'DELETE'] },
  { pattern: /^people\/discipline$/, methods: ['GET', 'POST'] },
  { pattern: /^people\/discipline\/roster$/, methods: ['GET'] },
  { pattern: /^people\/placement-status$/, methods: ['POST'] },
  { pattern: /^people\/placement-status\/roster$/, methods: ['GET'] },
  { pattern: /^people\/student-cards$/, methods: ['GET'] },
  { pattern: /^people\/student-cards\/lookups$/, methods: ['GET'] },
  { pattern: /^people\/staff-cards$/, methods: ['GET'] },
  { pattern: /^people\/staff-cards\/profiles$/, methods: ['GET'] },
  { pattern: /^people\/teacher-transfer\/(teachers|preview)$/, methods: ['GET'] },
  { pattern: /^people\/teacher-transfer$/, methods: ['POST'] },
  { pattern: /^people\/migration\/(lookups|students)$/, methods: ['GET'] },
  { pattern: /^people\/migration$/, methods: ['POST'] },
  { pattern: /^people\/users$/, methods: ['GET', 'POST'] },
  { pattern: /^people\/users\/lookups$/, methods: ['GET'] },
  { pattern: /^people\/users\/\d+$/, methods: ['GET', 'PUT', 'DELETE'] },
  { pattern: /^people\/users\/\d+\/photo$/, methods: ['GET'] },
  { pattern: /^people\/users\/\d+\/password$/, methods: ['POST'] },
  { pattern: /^people\/users\/\d+\/records\/[a-z]+$/, methods: ['POST'] },
  { pattern: /^people\/users\/\d+\/records\/[a-z]+\/\d+$/, methods: ['PUT', 'DELETE'] },
  { pattern: /^people\/users\/\d+\/documents$/, methods: ['POST'] },
  { pattern: /^people\/users\/\d+\/documents\/\d+$/, methods: ['DELETE'] },
];
