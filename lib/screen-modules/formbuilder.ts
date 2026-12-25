/** Form Builder: legacy menu link -> operation id, and the API paths the browser proxy lets through. */
export const links: Record<string, string> = {
  'formbuild.list': 'formbuilder.forms',
};
export const allowed: RegExp[] = [
  /^formbuilder\/forms(\/\d+)?$/,
];
