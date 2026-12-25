import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { backendFetch, backendLive, SESSION_COOKIE, TOKEN_COOKIE } from '@/lib/backend';
import * as pbasModule from '@/lib/screen-modules/pbas';
import * as commModule from '@/lib/screen-modules/comm';
import * as adminModule from '@/lib/screen-modules/admin';
import * as peopleModule from '@/lib/screen-modules/people';
import * as setupModule from '@/lib/screen-modules/setup';
import * as placementModule from '@/lib/screen-modules/placement';
import * as deskModule from '@/lib/screen-modules/desk';
import * as formBuilderModule from '@/lib/screen-modules/formbuilder';

/**
 * Proxy to Laravel /api/v1 for the browser. Only allow-listed endpoints pass; the bearer token is added here
 * from the httpOnly cookie. Laravel still authorises and scopes every request itself.
 */
export const dynamic = 'force-dynamic';
const ALLOWED = [
  /^dashboard\/(summary|boxes)$/,
  /^lookups\/labels$/,
  /^lookups\/academics$/,
  /^students$/,
  /^students\/\d+$/,
  /^students\/(quotas|houses)(\/\d+)?$/,
  /^students\/infirmary(\/(students|\d+))?$/,
  /^students\/health(\/(students|\d+(\/file)?))?$/,
  /^students\/(bulk-update|transfer|promotion|bulk-batch|optional-subjects)$/,
  /^students\/reports\/(register|strength|inactive|certificates|health|requests|homework|discipline)$/,
  /^attendance\/(lectures|batches|roster|save|register|yearly|semwise|month-to-month|overall|hrms-report|early-going)$/,
  /^admission(\/.*)?$/,
  /^library\/(lookups|books(\/\d+(\/items)?)?|items\/\d+|members|loans|issue|return|circulation\/\d+\/renew|reports\/(catalogue|circulation))$/,
  /^hostel\/(lookups|masters\/(types|hostels|buildings|floors|rooms)(\/\d+)?|visitors(\/\d+)?|allocation(\/\d+)?|reports\/(allocation|rooms))$/,
  /^transport\/(lookups|masters\/(shifts|staff|vehicles|routes|stops|rates)(\/\d+)?|links\/(buses|stops)(\/\d+)?|mapping(\/\d+)?|reports\/(van-wise|van-summary))$/,
  /^reports\/[a-z-]+(\/meta)?$/,
  /^academic-masters\/(lookups|division-map(\/\d+)?|subjects(\/\d+)?|subject-map(\/subjects|\/\d+)?|batches(\/\d+\/\d+)?|class-teachers(\/\d+)?|division-planner(\/\d+)?)$/,
  /^office\/(lookups|(places|file-locations|petty-titles)(\/\d+)?|(inward|outward|petty-cash)(\/\d+(\/file)?)?|visitors(\/\d+(\/(photo|check-out))?)?|front-desk(\/(students|\d+(\/photo)?))?)$/,
  /^hrms\/(lookups|leave-types(\/\d+)?|holidays(\/[\d,]+)?|leaves|leaves\/mine|leaves\/\d+\/(decision|cancel)|job-titles(\/\d+)?|punch(\/(in|out))?|attendance(\/\d+)?)$/,
  /^timetable\/(lookups|periods(\/\d+)?|class(\/cell)?|faculty|proxies(\/plan|\/\d+)?|extra-lectures(\/\d+)?)$/,
  /^certificates\/(lookups|students|preview|issue)$/,
  /^obe\/(lookups|chapters|program-outcomes(\/\d+)?|course-outcomes(\/\d+)?|course-details(\/\d+)?|co-po|attainment(\/weights)?|feedback\/outcomes|feedback\/(alumni|hod|principal|employer)(\/\d+)?)$/,
  /^alumni(\/(lookups|import-candidates|import|\d+))?$/,
  /^rights\/(profiles|users)(\/\d+)?$/,
  /^account\/(password|profile)$/,
  /^account-tools\/(language|dashboard|erp-status|implementation|onboarding|mobile-menu(\/(groups|tiles\/\d+))?)$/,
  /^account-tools\/custom-module\/(options|tables(\/\d+(\/(columns(\/\d+)?|plan|apply))?)?)$/,
  /^manage-institute(\/\d+)?$/,
  /^custom-modules\/(resolve|\d+(\/(records(\/\d+(\/file\/[A-Za-z_][A-Za-z0-9_]*)?)?|students|employees))?)$/,
  /^convocation\/(lookups|events(\/\d+)?|registrations(\/(decide|dispatch|\d+))?)$/,
  /^exam\/forms(\/(lookups|bulk|decide|\d+))?$/,
  /^exam\/seating\/(lookups|plan|generate|move|rooms(\/\d+)?)$/,
  /^exam\/setup\/(lookups|result-settings(\/\d+(\/image\/(teacher|principal|director))?)?|remarks(\/\d+)?|result-books(\/\d+(\/image\/(left|right))?)?|working-days(\/\d+)?|student-attendance|result-templates(\/tags|\/\d+)?)$/,
  /^exam\/(lookups|subjects|outcomes|masters(\/\d+)?|exams(\/\d+)?|grades(\/\d+(\/items)?)?|grade-items\/\d+|grade-mapping(\/\d+)?|marks(\/sheet|\/approve)?|answer-sheets(\/\d+(\/file)?)?|barcodes|reports\/(lookups|merit|classwise|subject-progress|marks-sheet|students|grade-card\/\d+))$/,
  /^inventory\/(lookups|setup(\/\d+)?|categories(\/\d+)?|sub-categories(\/\d+)?|items(\/\d+)?|taxes(\/\d+)?|vendors(\/\d+)?|requisitions(\/\d+)?|approvals|allocations(\/\d+)?|returns(\/\d+|\/entry\/\d+)?|quotations(\/\d+(\/approval)?)?|purchase-orders(\/(detail|approval))?|receipts(\/lines|\/\d+)?|direct-purchases(\/\d+)?|defectives(\/\d+)?)$/,
  /^lms\/(lookups|courses(\/outline)?|chapters(\/\d+)?|topics(\/\d+)?|contents(\/\d+)?|syllabus(\/\d+)?|book-list(\/\d+)?|assessment\/(lookups|students)|questions(\/\d+)?|question-papers(\/\d+(\/results)?)?|(worksheet|project)-papers(\/\d+)?|worksheets|projects|homework(\/submit|\/\d+\/file)?|assignments(\/\d+\/(review|file))?|planning\/(lookups|report)|lesson-plans(\/\d+(\/execution)?)?|curriculum-plans(\/\d+(\/(units|outcomes)(\/\d+)?)?)?|doubts(\/\d+(\/replies)?)?|virtual-classrooms(\/\d+)?|portfolio(\/\d+\/feedback)?|counselling|leaderboard(\/(filters|rankings))?|leaderboard-rules(\/\d+)?|dashboard\/\d+|personalize-marks(\/\d+)?|misconceptions(\/\d+(\/(status|correctives(\/\d+)?))?)?|pedagogy-engine|paper-templates(\/(\d+|paper\/\d+))?|assessment-blueprints(\/\d+(\/clone)?)?|syllabus-plans(\/(curricula|\d+))?|activity-stream(\/tasks\/\d+)?|notifications|mappings(\/\d+)?|bulk\/(chapters|topics|contents)|reports\/(papers|students|examwise|question-wise|student-analysis\/\d+))$/,
  /^lms\/(course-curriculum|coherence(\/links(\/\d+)?)?|lesson-docs(\/\d+)?)$/,
  /^payroll\/(types(\/\d+)?|structure(\/\d+)?|rollover)$/,
  /^fees(\/.*)?$/,
  /^internships(\/.*)?$/,
  ...pbasModule.allowed, ...commModule.allowed, ...adminModule.allowed, ...peopleModule.allowed, ...setupModule.allowed, ...placementModule.allowed, ...deskModule.allowed, ...formBuilderModule.allowed,
];

async function forward(req: Request, ctx: { params: Promise<{ path: string[] }> }, method: 'GET' | 'POST' | 'PUT' | 'DELETE') {
  if (!backendLive) return NextResponse.json({ error: { code: 'demo', message: 'No backend is configured.' } }, { status: 404 });
  const path = (await ctx.params).path.join('/');
  if (!ALLOWED.some((re) => re.test(path))) return NextResponse.json({ error: { code: 'not_found', message: 'Unknown endpoint.' } }, { status: 404 });
  const token = (await cookies()).get(TOKEN_COOKIE)?.value;
  if (!token) return NextResponse.json({ error: { code: 'unauthenticated', message: 'Sign in required.' } }, { status: 401 });

  let body: unknown;
  if (method === 'POST' || method === 'PUT') {
    body = await req.json().catch(() => undefined);
  }

  let r;
  try {
    r = await backendFetch(path, { method, token, body, search: new URL(req.url).search });
  } catch {
    return NextResponse.json({ error: { code: 'unreachable', message: 'Cannot reach the server.' } }, { status: 502 });
  }
  const res = NextResponse.json(r.json ?? { error: { code: 'bad_response', message: 'Unexpected server response.' } }, { status: r.json ? r.status : 502 });
  if (r.status === 401) for (const name of [SESSION_COOKIE, TOKEN_COOKIE]) res.cookies.set(name, '', { httpOnly: true, path: '/', maxAge: 0 });
  return res;
}

export async function GET(req: Request, ctx: { params: Promise<{ path: string[] }> }) {
  return forward(req, ctx, 'GET');
}

export async function POST(req: Request, ctx: { params: Promise<{ path: string[] }> }) {
  return forward(req, ctx, 'POST');
}

export async function PUT(req: Request, ctx: { params: Promise<{ path: string[] }> }) {
  return forward(req, ctx, 'PUT');
}

export async function DELETE(req: Request, ctx: { params: Promise<{ path: string[] }> }) {
  return forward(req, ctx, 'DELETE');
}
