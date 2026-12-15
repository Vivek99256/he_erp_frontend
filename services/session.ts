import type { RoleId, Session } from '@/types';

/** Replace the URL with the real identity API. The role query param exists only for the mock demo role-switcher. */
export async function fetchSession(role: RoleId): Promise<Session> {
  const res = await fetch(`/api/session?role=${role}`, { cache: 'no-store' });
  if (!res.ok) throw new Error('Failed to load session');
  return res.json();
}
