/**
 * HE adapter for the session helpers the ported LMS-K12 document screens use.
 *
 * HE keeps the login token in an httpOnly cookie, so the browser never sees it: requests go to the Next proxy
 * (`/api/backend/...`), which adds it, and Laravel takes the institute and user from that token. The values here
 * come from the HE session (set by `DocumentsScreen`) and are only used to prefill forms and filters.
 */
export type SessionContext = {
  baseUrl: string;
  token: string;
  subInstituteId: string;
  syear: string;
  userId: string;
  termId: string;
  isAdmin: string;
};

let current: SessionContext = { baseUrl: '', token: '', subInstituteId: '', syear: '', userId: '', termId: '', isAdmin: '' };

export function setSessionContext(next: Partial<SessionContext>) {
  current = { ...current, ...next, baseUrl: '', token: '' };
}

export function buildSessionContext(): SessionContext {
  return current;
}

export function createAuthHeaders(_session: SessionContext, contentType?: string): HeadersInit {
  return { Accept: 'application/json', ...(contentType ? { 'Content-Type': contentType } : {}) };
}
