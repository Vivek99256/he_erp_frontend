import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { backendFetch, backendLive, SESSION_COOKIE, TOKEN_COOKIE } from '@/lib/backend';
import { toYearLabel } from '@/lib/years';
import { arrangeMenus } from '@/lib/menu-layout';
import { mockRolePermissions, roleForProfile, roleLabels } from '@/config/permissions';
import type { RoleId, Session } from '@/types';

// MOCK API: stands in for GET /api/v1/me (user, flat permissions, institutions, academic years, group info).
// Laravel must authorise every protected operation independently. The ?role= param exists only for the demo role switcher.
export const dynamic = 'force-dynamic';

async function liveSession(): Promise<Response> {
  const token = (await cookies()).get(TOKEN_COOKIE)?.value;
  if (!token) return NextResponse.json({ error: 'Sign in required' }, { status: 401 });
  let r;
  try { r = await backendFetch('auth/me', { token }); } catch { return NextResponse.json({ error: 'Cannot reach the server' }, { status: 502 }); }
  if (!r.ok || !r.json?.data) {
    const res = NextResponse.json({ error: r.json?.error?.message ?? 'Failed to load session' }, { status: r.status >= 400 ? r.status : 502 });
    if (r.status === 401) for (const name of [SESSION_COOKIE, TOKEN_COOKIE]) res.cookies.set(name, '', { httpOnly: true, path: '/', maxAge: 0 });
    return res;
  }
  const d = r.json.data;
  const isGroupAdmin = !!d.user.is_group_admin;
  const role = roleForProfile(d.user.profile, isGroupAdmin);
  const { menus, rightMenus } = arrangeMenus(d.menus ?? [], d.right_menus && !Array.isArray(d.right_menus) ? d.right_menus : {});
  const body: Session = {
    live: true,
    user: { id: String(d.user.id), name: d.user.name, email: d.user.email, role, roleLabel: d.user.profile ?? roleLabels[role] },
    // The profile-name permission table is for the demo only. Live: what a user may see comes from menus and API answers.
    permissions: [],
    institutions: d.institutes.map((i: { id: number; name: string; short?: string; type?: string | null }) => ({ id: String(i.id), name: i.name, short: i.short ?? '', type: i.type ?? '' })),
    academicYears: d.years.map(toYearLabel),
    defaultYear: toYearLabel(d.syear),
    academicTerms: (d.terms ?? []).map((t: { id: number; title: string; short_name?: string; syear: number; institute_id: number }) => ({
      id: String(t.id),
      title: t.title,
      shortName: t.short_name ?? '',
      syear: t.syear,
      instituteId: String(t.institute_id),
    })),
    defaultTermId: d.term_id != null ? String(d.term_id) : undefined,
    menus,
    rightMenus,
    group: d.group ? { id: String(d.group.id), name: d.group.name ?? 'Institute group', isGroupAdmin } : undefined,
  };
  return NextResponse.json(body);
}

export async function GET(req: Request) {
  if (backendLive) return liveSession();
  const role = (new URL(req.url).searchParams.get('role') ?? 'super_admin') as RoleId;
  const safe: RoleId = role in mockRolePermissions ? role : 'student';
  const isGroupAdmin = safe === 'super_admin' || safe === 'college_admin' || safe === 'principal';
  const all = [
    { id: 'inst-1', name: 'Eduvanta Institute of Technology', short: 'EIT' },
    { id: 'inst-2', name: 'Eduvanta College of Management', short: 'ECM' },
    { id: 'inst-3', name: 'Eduvanta School of Sciences', short: 'ESS' },
    { id: 'inst-4', name: 'Eduvanta Polytechnic', short: 'EPT', termClosed: true },
  ];
  const body: Session = {
    user: { id: 'u-1', name: 'Dr. Ananya Rao', email: 'ananya.rao@eduvanta.edu', role: safe, roleLabel: roleLabels[safe] },
    permissions: isGroupAdmin ? Array.from(new Set([...mockRolePermissions[safe], 'group:view'])) : mockRolePermissions[safe],
    institutions: isGroupAdmin ? all : all.slice(0, 1),
    academicYears: ['2026-27', '2025-26', '2024-25', '2023-24'],
    academicTerms: [
      { id: '1', title: 'SEMESTER-1', shortName: 'T-1' },
      { id: '2', title: 'SEMESTER-2', shortName: 'T-2' },
    ],
    defaultTermId: '2',
    group: { id: 'grp-1', name: 'Eduvanta Education Trust', isGroupAdmin },
  };
  return NextResponse.json(body);
}
