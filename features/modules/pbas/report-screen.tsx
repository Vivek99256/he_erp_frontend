'use client';
import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Printer } from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { ErrorState } from '@/components/ui/states';
import { useLive } from '@/hooks/use-live';
import { fetchPbasReport, type PbasReport } from '@/services/pbas-appraisal';
import { day, Loading } from '@/features/finance/deposit/common';
import { printNode } from './common';

type Cols = [string, string][];
type Section = { key: string; no: string; title: string; cols: Cols; mark?: boolean };

const CATEGORIES: { title: string; sections: Section[] }[] = [
  {
    title: 'Category I: Teaching process',
    sections: [
      { key: 'lectures', no: '1.1', title: 'Lectures, seminars, tutorials, practicals, contact hours', cols: [['year', 'Year'], ['semester', 'Sem.'], ['subject', 'Course / subject'], ['mode_teaching', 'Mode'], ['class_alloted_weekly', 'Classes allotted'], ['class_conducted_weekly', 'Classes conducted'], ['percent_class_parc', '% taken'], ['gtu_percentage', 'GTU result %'], ['ssasit_percentage', 'SSASIT result %'], ['gtu_rank', 'GTU rank'], ['ssasit_rank', 'SSASIT rank']] },
      { key: 'materials', no: '1.2', title: 'Reading / instructional material prepared and additional resources provided', cols: [['subject', 'Course / subject'], ['material_prepared', 'Material prepared'], ['material_type', 'Type of material'], ['quantity', 'Prescribed / quantity'], ['resources', 'Additional resource provided']] },
    ],
  },
  {
    title: 'Category II: Departmental and personal development activities',
    sections: [
      { key: 'papers', no: '2.1', title: 'Papers published in journals / presented in conferences', mark: true, cols: [['title', 'Title with page nos.'], ['published_in', 'Journal type'], ['journal_detail', 'Journal'], ['isbn_no', 'ISSN / ISBN'], ['reviewed', 'Peer reviewed, impact factor'], ['co_author', 'Co-authors'], ['main_author', 'Main author']] },
      { key: 'expert_lectures', no: '2.2', title: 'Expert lectures / seminars / sessions delivered', mark: true, cols: [['topic', 'Topic of session'], ['level', 'Level'], ['date', 'Date']] },
      { key: 'books', no: '2.3', title: 'Articles / chapters published in books', mark: true, cols: [['publication_type', 'Publisher'], ['book_title', 'Title of book'], ['isbn_no', 'ISSN / ISBN'], ['author_type', 'Sole author / co-author']] },
      { key: 'research_projects', no: '2.4', title: 'Grants received for research projects and consultancies', mark: true, cols: [['title', 'Title'], ['agency', 'Agency'], ['period', 'Period'], ['amount', 'Sponsored amount (Rs. lakhs)']] },
      { key: 'research_individuals', no: '2.5', title: 'Research guidance', mark: true, cols: [['enrollment_year', 'Year of enrolment'], ['enrollment_number', 'Number enrolled'], ['thesis_submitted', 'Thesis submitted'], ['degree_awarded', 'Degree awarded']] },
      { key: 'awards', no: '2.6', title: 'Awards / recognition', mark: true, cols: [['name', 'Title of award'], ['givenby', 'Given by'], ['date', 'Date']] },
      { key: 'project_guides', no: '2.7', title: 'Projects guided', mark: true, cols: [['project_type', 'Type of project'], ['guide_type', 'Guide type'], ['number', 'Number / achievement']] },
      { key: 'sttps', no: '2.8', title: 'Short term training / faculty development programmes attended', mark: true, cols: [['program', 'Programme type'], ['title', 'Title'], ['organizer', 'Organiser'], ['date', 'Date'], ['day_number', 'Days']] },
    ],
  },
  {
    title: 'Category III: Institutional activities',
    sections: [
      { key: 'admin_duties', no: '3.1', title: 'Administration work / contribution to corporate life and management of the institution', mark: true, cols: [['post', 'Worked as'], ['com_name', 'Committee / department'], ['year', 'Year']] },
      { key: 'events', no: '3.2', title: 'Extension, co-curricular and field based activities: event coordination', mark: true, cols: [['event_name', 'Event name'], ['level', 'Event type'], ['post', 'Post in event']] },
    ],
  },
  {
    title: 'Category IV: Contribution to society',
    sections: [
      { key: 'industrial_visits', no: '4.1(a)', title: 'Industrial visit / training', mark: true, cols: [['activity', 'Visit / training'], ['name', 'Name of industry'], ['responsibilities', 'No. of days']] },
      { key: 'memberships', no: '4.1(b)', title: 'Professional membership', mark: true, cols: [['professionalbody_name', 'Professional body'], ['membership_duration', 'Membership type'], ['membership_id', 'Membership id']] },
      { key: 'community_activities', no: '4.2', title: 'Other activities', mark: true, cols: [['name', 'Worked as'], ['worked_as', 'Committee / department'], ['date', 'Date']] },
    ],
  },
];

const CELL = 'border border-border px-1.5 py-1 align-top';
const score = (n: number | null | undefined) => n ?? '-';

function SectionTable({ s, data }: { s: Section; data: PbasReport['sections'][string] | undefined }) {
  const rows = data?.rows ?? [];
  return (
    <div className="mt-3">
      <h4 className="mb-1 font-semibold">{s.no} {s.title}</h4>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse break-words">
          <thead><tr className="bg-background text-left"><th className={`${CELL} w-8`}>No.</th>{s.cols.map(([k, l]) => <th key={k} className={CELL}>{l}</th>)}{s.mark && <th className={`${CELL} w-14 text-right`}>API score</th>}</tr></thead>
          <tbody>
            {rows.length === 0 && <tr><td className={`${CELL} text-text-secondary`} colSpan={s.cols.length + 1 + (s.mark ? 1 : 0)}>No records</td></tr>}
            {rows.map((r, i) => (
              <tr key={i}><td className={CELL}>{i + 1}</td>{s.cols.map(([k]) => <td key={k} className={CELL}>{r[k] ?? ''}</td>)}{s.mark && <td className={`${CELL} text-right`}>{r.mark ?? ''}</td>}</tr>
            ))}
          </tbody>
        </table>
      </div>
      {s.key === 'lectures' && <p className="mt-1 text-right">API score: (a) Result <b>{score(data?.total)}</b> &nbsp; (b) Syllabus <b>{score(data?.total_b)}</b></p>}
      {s.key !== 'lectures' && <p className="mt-1 text-right">API score <b>{score(data?.total)}</b></p>}
    </div>
  );
}

/** The API form (Annexure B) on white paper, as the old printout laid it out. */
export function PbasReportSheet({ r, sheetRef }: { r: PbasReport; sheetRef: React.RefObject<HTMLDivElement | null> }) {
  const p = r.profile;
  const info: [string, string, React.ReactNode][] = [
    ['1', 'Name of faculty', p?.facultyname], ['2', "Father's / mother's / husband's name", p?.fathername], ['3', 'Department', p?.department],
    ['4', 'Date of joining', p?.dateofjoining ? day(p.dateofjoining) : ''], ['5', 'Present designation, pay band and AGP', [p?.designation, p?.payband].filter(Boolean).join(', ')],
    ['6', 'Date of last promotion / increment', p?.promotiondate ? day(p.promotiondate) : ''], ['7', 'Permanent address, telephone and e-mail', [p?.address, p?.mobile, p?.email].filter(Boolean).join(', ')],
    ['8 (a)', 'Degree or fresh academic qualification acquired during the year', p?.extraqualification], ['8 (b)', 'LWP during the year', p?.lwp],
  ];
  const summary: [string, string, React.ReactNode][] = [
    ['1', 'Teaching process (Category 1)', r.c1], ['2', 'Departmental and personal development activities (Category 2)', r.c2],
    ['3', 'Institutional activities (Category 3)', r.c3], ['4', 'Contribution to society (Category 4)', r.c4],
  ];
  return (
    <div ref={sheetRef}>
      <article className="theme-paper rounded-card border border-border bg-white p-4 text-xs text-foreground sm:p-6" aria-label="API form">
        <div className="text-center">
          <p className="text-sm font-bold">Annexure-B</p>
          <h2 className="text-base font-bold">Annual Self-Assessment Form</h2>
          <p className="text-sm font-semibold">Performance Based Appraisal System (PBAS)</p>
          <p className="mt-1 text-sm font-semibold">{r.institute_name}</p>
          <p>Session: June {r.syear} to May {r.syear + 1}</p>
        </div>
        <h3 className="mt-4 text-sm font-bold">Part A: General information</h3>
        <table className="mt-1 w-full border-collapse break-words">
          <tbody>{info.map(([n, label, value]) => <tr key={n}><td className={`${CELL} w-12`}>{n}</td><td className={`${CELL} w-2/5`}>{label}</td><td className={CELL}>{value}</td></tr>)}</tbody>
        </table>
        <h3 className="mt-4 text-sm font-bold">Part B</h3>
        {CATEGORIES.map((c) => (
          <section key={c.title} className="mt-2">
            <h3 className="font-bold uppercase">{c.title}</h3>
            {c.sections.map((s) => <SectionTable key={s.key} s={s} data={r.sections[s.key]} />)}
          </section>
        ))}
        <h3 className="mt-5 text-sm font-bold">Summary of API scores</h3>
        <table className="mt-1 w-full border-collapse">
          <thead><tr className="bg-background text-left"><th className={`${CELL} w-12`}>No.</th><th className={CELL}>Criteria</th><th className={`${CELL} w-32 text-right`}>Total API score</th></tr></thead>
          <tbody>
            {summary.map(([n, label, value]) => <tr key={n}><td className={CELL}>{n}</td><td className={CELL}>{label}</td><td className={`${CELL} text-right`}>{value}</td></tr>)}
            <tr className="font-bold"><td className={CELL} /><td className={CELL}>Total (1 + 2 + 3 + 4), out of 65</td><td className={`${CELL} text-right`}>{r.total}</td></tr>
            {[['5', 'Student feedback (out of 25)'], ['6', 'HOD (out of 5)'], ['7', 'Principal (out of 5)'], ['', 'Total (1 to 7)']].map(([n, label]) => (
              <tr key={label}><td className={CELL}>{n}</td><td className={CELL}>{label}</td><td className={`${CELL} h-7`} /></tr>
            ))}
          </tbody>
        </table>
        <div className="mt-12 flex justify-between gap-6"><p>Signature of faculty</p><p>Signature of HOD</p><p>Signature of Principal</p></div>
      </article>
    </div>
  );
}

function useReport(userId?: number, enabled = true) {
  const { ready, institute_id, syear } = useLive();
  return useQuery({ queryKey: ['live', 'pbas-report', userId ?? 'me', institute_id, syear], queryFn: () => fetchPbasReport(userId), enabled: ready && enabled, staleTime: 0, retry: false });
}

/** PBAS > Your PBAS Summary > API Form. */
export function PbasReportScreen() {
  const q = useReport();
  const sheet = React.useRef<HTMLDivElement>(null);
  if (q.isLoading || !q.data && !q.error) return <Loading />;
  if (q.error || !q.data) return <ErrorState description={(q.error as Error)?.message ?? 'Could not load'} onRetry={() => q.refetch()} />;
  return (
    <div className="mx-auto max-w-5xl space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-text-secondary">Scores are worked out from the records you have entered.</p>
        <Button onClick={() => printNode(sheet.current, 'PBAS API form')}><Printer className="size-3.5" />Print</Button>
      </div>
      {!q.data.profile && <Alert variant="warning" title="General information is missing">Fill in the PBAS Dashboard form so that Part A is completed.</Alert>}
      <PbasReportSheet r={q.data} sheetRef={sheet} />
    </div>
  );
}

/** Another faculty member's API form, for the HOD or Principal. */
export function PbasReportDialog({ userId, name, onClose }: { userId: number; name: string; onClose: () => void }) {
  const q = useReport(userId);
  const sheet = React.useRef<HTMLDivElement>(null);
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="lg" className="max-w-5xl" title={`API form: ${name}`}
        footer={<><Button variant="outline" onClick={onClose}>Close</Button><Button disabled={!q.data} onClick={() => printNode(sheet.current, `PBAS API form ${name}`)}><Printer className="size-3.5" />Print</Button></>}>
        {q.error ? <ErrorState description={(q.error as Error).message} onRetry={() => q.refetch()} /> : !q.data ? <Loading /> : <PbasReportSheet r={q.data} sheetRef={sheet} />}
      </DialogContent>
    </Dialog>
  );
}
