/** Form Builder: legacy menu link -> operation id, and the API paths the browser proxy lets through. */
import { crud, type AllowedRoute } from './allowed';

export const links: Record<string, string> = {
  'formbuild.list': 'formbuilder.forms',
};
export const allowed: AllowedRoute[] = [
  ...crud('formbuilder\\/forms', ['GET', 'PUT', 'DELETE']),
];
