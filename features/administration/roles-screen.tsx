'use client';
import * as React from 'react';
import Link from 'next/link';
import { ArrowRight, ShieldCheck } from 'lucide-react';
import { PageHeader } from '@/components/layout/page-header';
import { MetricCard } from '@/components/cards/cards';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { heProfiles, mockRolePermissions, roleLabels } from '@/config/permissions';
import { fmtInt, MOCK_NOTICE } from '@/lib/mock/gen';
import type { CustomProps } from '@/features/engine/types';
import type { RoleId } from '@/types';

const USERS: Record<RoleId, number> = { super_admin: 2, college_admin: 5, principal: 1, hod: 8, faculty: 146, student: 4820, accountant: 6, librarian: 3, hr_manager: 2, placement_officer: 3 };
const AREA_LABEL: Record<string, string> = { overview: 'Overview', group: 'Group', students: 'Students', admissions: 'Admissions', programs: 'Programs', departments: 'Departments', timetable: 'Timetable', attendance: 'Attendance', exams: 'Exams', results: 'Results', fees: 'Fees', accounts: 'Accounts', faculty: 'Faculty', hrms: 'HRMS', library: 'Library', hostel: 'Hostel', transport: 'Transport', inventory: 'Inventory', visitors: 'Visitors', placements: 'Placements', alumni: 'Alumni', lms: 'Learning', quality: 'Quality', communication: 'Communication', reports: 'Reports', roles: 'Roles', settings: 'Settings', platform: 'Platform' };
const ROLES = Object.keys(roleLabels) as RoleId[];

export function RolesScreen({ label }: CustomProps) {
  const total = Object.values(USERS).reduce((a, b) => a + b, 0);
  return (
    <>
      <PageHeader title={label} description="The ten EduVanta roles, what each can reach, and the he_erp profile behind it." actions={<Button asChild><Link href="/administration/access/permissions"><ShieldCheck />Open rights matrix</Link></Button>} />
      <Alert variant="info" title="Roles are display labels" className="mb-4">
        In he_erp every user belongs to a profile (tbluserprofilemaster) and rights are stored per profile in tblgroupwise_rights. The EduVanta role names below are labels mapped onto those profiles. Confirm the mapping under Profile mapping.
      </Alert>
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <MetricCard label="Roles" value={String(ROLES.length)} hint="EduVanta labels" />
        <MetricCard label="Users" value={fmtInt(total)} hint="Including students" />
        <MetricCard label="Staff users" value={fmtInt(total - USERS.student)} hint="Excluding students" />
        <MetricCard label="Unmapped profiles" value="0" hint="All he_erp profiles have a role" />
      </div>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {ROLES.map((role) => {
          const perms = mockRolePermissions[role];
          const all = perms.includes('*');
          const areas = Array.from(new Set(perms.map((p) => p.split(':')[0]))).filter((a) => a !== '*');
          const profile = heProfiles.find((p) => p.role === role);
          return (
            <Card key={role} className="flex flex-col p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0"><h2 className="text-card-title text-navy">{roleLabels[role]}</h2><p className="text-support text-text-secondary">he_erp profile: {profile?.profile ?? 'Not mapped'}</p></div>
                <Badge variant={all ? 'default' : 'neutral'}>{all ? 'All permissions' : `${perms.length} permissions`}</Badge>
              </div>
              <dl className="mt-3 grid grid-cols-2 gap-3 border-t border-border pt-3 text-sm">
                <div><dt className="text-support text-text-secondary">Users</dt><dd className="tabular font-medium">{fmtInt(USERS[role])}</dd></div>
                <div><dt className="text-support text-text-secondary">Areas</dt><dd className="tabular font-medium">{all ? 'Every area' : areas.length}</dd></div>
              </dl>
              {!all && (
                <div className="mt-3 flex flex-wrap gap-1.5" aria-label={`Areas for ${roleLabels[role]}`}>
                  {areas.slice(0, 7).map((a) => <Badge key={a} variant="neutral">{AREA_LABEL[a] ?? a}</Badge>)}
                  {areas.length > 7 && <Badge variant="neutral">+{areas.length - 7} more</Badge>}
                </div>
              )}
              {profile?.note && <p className="mt-3 text-support text-subtle">{profile.note}</p>}
              <div className="mt-auto pt-4"><Button asChild variant="outline" size="sm"><Link href="/administration/access/permissions">View rights<ArrowRight /></Link></Button></div>
            </Card>
          );
        })}
      </div>
      <p className="mt-3 text-support text-subtle">{MOCK_NOTICE}</p>
    </>
  );
}
