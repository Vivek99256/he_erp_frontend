/** Students and users: legacy menu link -> operation id, and the API paths the browser proxy lets through. */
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

export const allowed: RegExp[] = [
  /^people\/students$/,
  /^people\/(vaccinations|height-weight|training)(\/\d+)?$/,
  /^people\/discipline(\/roster)?$/,
  /^people\/placement-status(\/roster)?$/,
  /^people\/student-cards(\/lookups)?$/,
  /^people\/staff-cards(\/profiles)?$/,
  /^people\/teacher-transfer(\/(teachers|preview))?$/,
  /^people\/migration(\/(lookups|students))?$/,
  /^people\/users(\/lookups|\/\d+(\/(photo|password)|\/records\/[a-z]+(\/\d+)?|\/documents(\/\d+)?)?)?$/,
];
