import { c, f, form, k, list, tabs } from '@/features/engine/dsl';
import { heProfiles, roleLabels } from '@/config/permissions';
import { TODAY, addDays } from '@/features/campus/data';

const PROFILE_NAMES = heProfiles.map((p) => p.profile);
const USERS_PER_PROFILE: Record<string, number> = { 'Super Admin': 2, Admin: 5, Principal: 1, HOD: 8, Teacher: 146, Student: 4820, Accountant: 6, Librarian: 3, HR: 2, 'Placement Officer': 3 };

const users = list({
  title: 'Users',
  description: 'Staff and student logins. Profile decides the rights (tbluser.user_profile_id).',
  kpis: [k.count('Users'), k.countWhere('Active', 'status', 'Active'), k.countWhere('Inactive', 'status', 'Inactive'), k.countWhere('Blocked', 'status', 'Blocked')],
  segments: { key: 'profile', values: ['Admin', 'HOD', 'Teacher', 'Accountant', 'Librarian'] },
  cols: [
    c.person('user', 'User', 'email'),
    c.pick('profile', 'Profile', PROFILE_NAMES, { gen: (r) => r.weighted(PROFILE_NAMES, [1, 2, 1, 3, 12, 0, 2, 1, 1, 1]) }),
    c.pick('dept', 'Department', ['Computer Science', 'Mechanical', 'Electronics', 'Civil', 'Management', 'Administration', 'Library']),
    c.phone('mobile', 'Mobile'),
    c.date('lastLogin', 'Last login', [addDays(TODAY, -30), TODAY]),
    c.bool('twofa', 'Two-step sign-in'),
    c.status('status', 'Status', ['Active', 'Inactive', 'Blocked'], [14, 2, 1]),
  ],
  count: 40,
  actions: [{ label: 'Export users', icon: 'Download', message: 'Export started' }],
  rowActions: [{ label: 'Edit user' }, { label: 'Reset password', message: 'Password reset link sent (sample)' }, { label: 'Individual rights', message: 'Opening individual rights (sample)' }, { label: 'Block user', destructive: true }],
  bulkActions: [{ label: 'Deactivate selected', destructive: true }, { label: 'Export selected' }],
  exportName: 'users',
});
const addUser = form({
  title: 'Add user',
  successMessage: 'User created, a welcome email has been queued',
  submitLabel: 'Create user',
  sections: [
    { title: 'Personal', columns: 2, fields: [f.text('first_name', 'First name', { required: true }), f.text('last_name', 'Last name', { required: true }), f.email('email', 'Email', { required: true }), f.phone('mobile', 'Mobile', { required: true }), f.date('dob', 'Date of birth'), f.radio('gender', 'Gender', ['Male', 'Female', 'Other'])] },
    { title: 'Access', columns: 2, fields: [f.select('profile', 'Profile', PROFILE_NAMES, { required: true, helper: 'Rights come from the profile. Add individual rights afterwards if needed.' }), f.text('user_name', 'User name', { required: true }), f.password('password', 'Temporary password', { required: true }), f.switch('force_change', 'Ask to change password at first sign-in', { default: true })] },
  ],
});

const profiles = list({
  title: 'Profile mapping',
  description: 'How each he_erp profile (tbluserprofilemaster) maps to an EduVanta role label.',
  banner: { variant: 'warning', title: 'Mapping is proposed', text: 'This mapping is a proposal (decision D8). Confirm it with the owner before roles are used to filter menus for real users. Laravel remains the source of truth for rights.' },
  kpis: [k.count('Profiles'), k.text('Roles in use', String(new Set(heProfiles.map((p) => p.role)).size)), k.sum('Users', 'users'), k.countWhere('Awaiting confirmation', 'status', 'Pending')],
  rows: heProfiles.map((p, i) => ({ id: `prof-${i}`, profile: p.profile, role: roleLabels[p.role], users: USERS_PER_PROFILE[p.profile] ?? 0, note: p.note || 'No special handling', status: 'Pending' })),
  cols: [
    c.text('profile', 'he_erp profile'), c.text('role', 'EduVanta role', undefined, { filter: true }),
    c.num('users', 'Users'), c.text('note', 'Note'), c.status('status', 'Mapping', ['Pending', 'Approved']),
  ],
  selectable: false,
  rowActions: [{ label: 'Change role label', message: 'Role label dialog (sample)' }, { label: 'View rights', href: '/administration/access/permissions' }, { label: 'Confirm mapping', message: 'Mapping confirmed (sample)' }],
  exportName: 'profile-mapping',
});

export const access = { users: tabs({ description: 'Staff and student logins. The profile decides the rights.', tabs: [{ id: 'list', label: 'Users', screen: users }, { id: 'add', label: 'Add user', screen: addUser }] }), profiles };
