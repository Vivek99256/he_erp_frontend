import type { ScreenMap } from '@/features/engine/types';
import { c, cards, custom, k, list } from '@/features/engine/dsl';
import { fmtDate } from '@/lib/mock/gen';
import { WorkflowsScreen } from './workflows';
import { NotificationsScreen } from './notifications';
import { SchedulesScreen } from './schedules';
import { DocumentsScreen } from './documents';
import { IntegrationsScreen } from './integrations';
import { ActivityScreen, VersionDocsScreen } from './activity';
import { OnboardingScreen } from './onboarding';
import { ProcessBuilderScreen } from './process';
import { IngestionScreen } from './ingestion';
import { RoadmapScreen } from './roadmap';
import { AiProvidersScreen, AiModelsScreen } from './ai-providers';
import { AiTemplatesScreen } from './ai-templates';
import { AiAssistantScreen, AiKnowledgeScreen } from './ai-assistant';
import { AiUsageScreen } from './ai-usage';

const AUDIT_MODULES = ['Finance', 'Students', 'Admissions', 'Examinations', 'Roles and access', 'Settings', 'Library', 'HR'];
const AUDIT_ACTIONS = ['Create', 'Update', 'Delete', 'Sign in', 'Export', 'Approve', 'Configuration change'];
const AUDIT_RECORDS = ['Receipt RCP-26114', 'Student EIT261042', 'Application APP-2291', 'Exam EX-2026-S3', 'Role Accounts clerk', 'Fee structure 2026-27', 'Book BK-8841', 'Leave LV-1207'];
const REC_CATEGORIES = ['Attendance risk', 'Fee follow-up', 'Academic support', 'Scholarship match'];

export const platformScreens: ScreenMap = {
  // ───────────── administration.platform ─────────────
  'administration.platform.workflows': custom(WorkflowsScreen),
  'administration.platform.notifications': custom(NotificationsScreen),
  'administration.platform.schedules': custom(SchedulesScreen),
  'administration.platform.documents': custom(DocumentsScreen),
  'administration.platform.integrations': custom(IntegrationsScreen),
  'administration.platform.audit': list({
    title: 'Audit log', description: 'A read-only record of who did what. Entries cannot be edited or deleted.', exportName: 'audit-log', searchPlaceholder: 'Search user, record or IP...', count: 60, selectable: false,
    kpis: [k.count('Events shown'), k.countWhere('Deletions', 'action', 'Delete'), k.countWhere('Configuration changes', 'action', 'Configuration change'), k.countWhere('Exports', 'action', 'Export')],
    cols: [
      c.date('date', 'Date', ['2026-11-15', '2026-12-15']),
      c.text('time', 'Time', undefined, { gen: (r) => `${String(r.int(7, 21)).padStart(2, '0')}:${String(r.int(0, 59)).padStart(2, '0')}:${String(r.int(0, 59)).padStart(2, '0')}` }),
      c.person('user', 'User', 'email'),
      c.pick('module', 'Module', AUDIT_MODULES),
      c.pick('action', 'Action', AUDIT_ACTIONS),
      c.text('record', 'Record', AUDIT_RECORDS),
      c.text('ip', 'IP address', undefined, { gen: (r) => `10.20.${r.int(1, 40)}.${r.int(2, 250)}` }),
    ],
    chart: { kind: 'hbar', title: 'Events by module', groupBy: 'module' },
    rowActions: [{ label: 'View changes', message: 'Before and after values would open here' }],
    bulkActions: [],
  }),
  'administration.platform.activity': custom(ActivityScreen),
  'administration.platform.docs': custom(VersionDocsScreen),

  // ───────────── administration.setup ─────────────
  'administration.setup.onboarding': custom(OnboardingScreen),
  'administration.setup.process': custom(ProcessBuilderScreen),
  'administration.setup.ingestion': custom(IngestionScreen),
  'administration.setup.administration': cards({
    title: 'Platform administration', description: 'Health and version of the services the ERP runs on.', columns: 3,
    kpis: [k.text('Application version', '2.4.0'), k.text('Environment', 'Production'), k.text('Uptime (30 days)', '99.94%'), k.text('Open incidents', '0')],
    items: [
      { title: 'Application', subtitle: 'Web and API servers', status: 'Healthy', meta: [['Version', '2.4.0'], ['Released', fmtDate('2026-12-10')], ['Instances', '2'], ['Region', 'Mumbai']] },
      { title: 'Database', subtitle: 'MySQL 8, primary and replica', status: 'Healthy', meta: [['Size', '38 GB'], ['Replica lag', '0.2 s'], ['Connections', '46 of 200'], ['Slow queries', '3 today']] },
      { title: 'File storage', subtitle: 'Documents and photos', status: 'Needs attention', progress: 82, meta: [['Used', '410 GB'], ['Quota', '500 GB']] },
      { title: 'Background queue', subtitle: 'Mail, SMS and report jobs', status: 'Healthy', meta: [['Waiting', '12'], ['Failed (24 h)', '1'], ['Workers', '4'], ['Oldest job', '8 s']] },
      { title: 'Backups', subtitle: 'Nightly database and file copy', status: 'Completed', meta: [['Last run', `${fmtDate('2026-12-15')} 02:00`], ['Size', '41 GB'], ['Retention', '30 days'], ['Restore test', fmtDate('2026-12-01')]] },
      { title: 'Security', subtitle: 'Certificates and access', status: 'Expiring', meta: [['TLS certificate', `Expires ${fmtDate('2027-01-09')}`], ['Failed sign-ins (24 h)', '14'], ['Admins with 2FA', '5 of 6'], ['Last audit', fmtDate('2026-11-20')]] },
    ],
  }),
  'administration.setup.roadmap': custom(RoadmapScreen),

  // ───────────── administration.ai ─────────────
  'administration.ai.providers': custom(AiProvidersScreen),
  'administration.ai.models': custom(AiModelsScreen),
  'administration.ai.templates': custom(AiTemplatesScreen),
  'administration.ai.policies': list({
    title: 'AI policies', description: 'Rules that decide what the AI features may read, say and spend. None are enforced yet.', exportName: 'ai-policies', selectable: false,
    kpis: [k.count('Proposed policies'), k.text('Enforced', '0', 'No AI feature is running')],
    rows: [
      { id: 'p1', name: 'Redact personal data before sending', scope: 'All modules', rule: 'Data protection', status: 'Coming soon', owner: 'Data protection officer' },
      { id: 'p2', name: 'Human review for result remarks', scope: 'Examinations', rule: 'Approval', status: 'Coming soon', owner: 'Controller of examinations' },
      { id: 'p3', name: 'Monthly token budget per module', scope: 'All modules', rule: 'Cost control', status: 'Planned', owner: 'Registrar' },
      { id: 'p4', name: 'Allowed models and regions', scope: 'Platform', rule: 'Vendor control', status: 'Planned', owner: 'IT head' },
      { id: 'p5', name: 'Prompt and reply retention period', scope: 'Platform', rule: 'Retention', status: 'Coming soon', owner: 'Data protection officer' },
      { id: 'p6', name: 'No student data in public models', scope: 'Students, Finance', rule: 'Data protection', status: 'Draft', owner: 'IT head' },
    ],
    cols: [
      c.text('name', 'Policy'), c.text('scope', 'Scope', undefined, { filter: false }),
      c.pick('rule', 'Type', ['Data protection', 'Approval', 'Cost control', 'Vendor control', 'Retention']), c.text('owner', 'Owner'),
      c.status('status', 'Status', ['Coming soon', 'Planned', 'Draft']),
    ],
    bulkActions: [],
  }),
  'administration.ai.agents': cards({
    title: 'Agent management', description: 'Task-focused assistants proposed for later phases. None are switched on.', columns: 3,
    kpis: [k.text('Proposed agents', '6'), k.text('Running', '0')],
    items: [
      { title: 'Admissions assistant', subtitle: 'Answers applicant questions from the prospectus', status: 'Coming soon', meta: [['Module', 'Admissions'], ['Autonomy', 'Replies with review']] },
      { title: 'Fee reminder agent', subtitle: 'Drafts reminders for overdue instalments', status: 'Coming soon', meta: [['Module', 'Finance'], ['Autonomy', 'Drafts only']] },
      { title: 'Attendance watcher', subtitle: 'Flags students heading below 75 percent', status: 'Planned', meta: [['Module', 'Attendance'], ['Autonomy', 'Alerts only']] },
      { title: 'Timetable planner', subtitle: 'Suggests clash-free timetables', status: 'Planned', meta: [['Module', 'Academics'], ['Autonomy', 'Suggestions']] },
      { title: 'Remark writer', subtitle: 'Drafts report card remarks for teacher edit', status: 'Planned', meta: [['Module', 'Examinations'], ['Autonomy', 'Drafts only']] },
      { title: 'Helpdesk agent', subtitle: 'Sorts and answers student and parent queries', status: 'Coming soon', meta: [['Module', 'Front desk'], ['Autonomy', 'Replies with review']] },
    ],
  }),
  'administration.ai.assistant': custom(AiAssistantScreen),
  'administration.ai.knowledge': custom(AiKnowledgeScreen),
  'administration.ai.recommendations': list({
    title: 'Recommendations', description: 'Suggested follow-ups for staff to review. Cases below are invented examples.', exportName: 'ai-recommendations', count: 30,
    kpis: [k.count('Cases'), k.countWhere('New', 'status', 'New'), k.countWhere('Under review', 'status', 'Under review'), k.countWhere('Resolved', 'status', 'Resolved')],
    segments: { key: 'category', values: REC_CATEGORIES },
    cols: [
      c.id('no', 'Case', 'REC-'),
      c.person('student', 'Student'),
      c.pick('category', 'Category', REC_CATEGORIES),
      c.text('suggestion', 'Suggested action', ['Call the guardian this week', 'Offer a two-part instalment plan', 'Assign a peer mentor', 'Invite to apply for merit scholarship', 'Schedule a counselling session']),
      c.pct('confidence', 'Confidence', [55, 96]),
      c.date('raised', 'Raised', ['2026-11-20', '2026-12-14']),
      c.status('status', 'Status', ['New', 'Under review', 'Resolved', 'Declined'], [4, 3, 3, 1]),
    ],
    rowActions: [{ label: 'Open case', message: 'Case details would open here' }, { label: 'Mark resolved' }, { label: 'Decline', destructive: true }],
  }),
  'administration.ai.usage': custom(AiUsageScreen),
  'administration.ai.evaluation': cards({
    title: 'AI evaluation', description: 'Checks that would run before an AI feature reaches users. Proposed design only.', columns: 2,
    items: [
      { title: 'Accuracy on test questions', subtitle: 'Compare answers with a staff-approved answer set', status: 'Coming soon', meta: [['Test set', 'To be written'], ['Pass mark', '90 percent']] },
      { title: 'Made-up answers', subtitle: 'Check that replies stay within the supplied documents', status: 'Coming soon', meta: [['Method', 'Source citation check'], ['Reviewer', 'Academic office']] },
      { title: 'Fairness review', subtitle: 'Compare suggestions across gender, category and program', status: 'Planned', meta: [['Frequency', 'Every term'], ['Reviewer', 'Quality cell']] },
      { title: 'Staff feedback', subtitle: 'Thumbs up or down on each reply, with a reason', status: 'Planned', meta: [['Collected from', 'All staff users'], ['Report', 'Monthly']] },
    ],
  }),
};
