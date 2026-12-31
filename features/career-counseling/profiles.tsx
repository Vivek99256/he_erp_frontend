'use client';
import * as React from 'react';
import { PageHeader } from '@/components/layout/page-header';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { SearchInput } from '@/components/ui/input';
import { EmptyState } from '@/components/ui/states';
import { fetchCourseProfiles, fetchEmployers, fetchInstitutes } from '@/services/career';
import { Loaded, Picture, useCareer } from './shared';

/** Career Counseling > Career Explorer: College, Course and Employer profile. */
function Profile<T>({ label, description, query, matches, search, setSearch, noun, children }: {
  label: string; description: string; noun: string; search: string; setSearch: (v: string) => void;
  query: React.ComponentProps<typeof Loaded<T[]>>['query']; matches: (row: T) => boolean; children: (row: T) => React.ReactNode;
}) {
  return (
    <div className="space-y-4">
      <PageHeader title={label} description={description} />
      <div className="max-w-md"><SearchInput aria-label={`Search ${noun}`} placeholder={`Search ${noun}`} value={search} onChange={(e) => setSearch(e.target.value)} onClear={() => setSearch('')} /></div>
      <Loaded query={query}>{(rows: T[]) => {
        const shown = rows.filter(matches);
        if (!shown.length) return <Card><EmptyState title={`No ${noun} found`} description="Try a different search term." /></Card>;
        return (
          <>
            <p className="text-support text-text-secondary">{shown.length} found</p>
            <div className="grid gap-4 lg:grid-cols-2">{shown.map((row, i) => <Card key={i} className="p-5">{children(row)}</Card>)}</div>
          </>
        );
      }}</Loaded>
    </div>
  );
}

const has = (value: string | null | undefined, q: string) => (value ?? '').toLowerCase().includes(q.toLowerCase());

export function CollegesScreen({ label }: { label: string }) {
  const [search, setSearch] = React.useState('');
  // The list is a random 200 colleges; a search asks the server, so every college can be found.
  const q = React.useDeferredValue(search.trim());
  const query = useCareer(['institutes', q], () => fetchInstitutes(q));
  return (
    <Profile label={label} noun="colleges" description="Explore colleges and universities that suit your future. Search by name, district or state." query={query} search={search} setSearch={setSearch} matches={() => true}>
      {(c) => (
        <>
          <p className="font-semibold text-navy">{c.college_name}</p>
          <p className="mt-2 text-sm text-text-secondary">{[c.district, c.state].filter(Boolean).join(', ') || 'N/A'} · {c.type || 'N/A'}</p>
          <dl className="mt-3 grid grid-cols-3 gap-2 text-sm">
            {([['Minority', c.minority], ['Level', c.level], ['Women', c.women]] as const).map(([k, v]) => <div key={k}><dt className="text-support text-text-secondary">{k}</dt><dd className="font-medium">{v || '-'}</dd></div>)}
          </dl>
        </>
      )}
    </Profile>
  );
}

export function CoursesScreen({ label }: { label: string }) {
  const [search, setSearch] = React.useState('');
  const query = useCareer(['courses'], fetchCourseProfiles);
  return (
    <Profile label={label} noun="courses" description="Explore courses that suit your future. Search by course name." query={query} search={search} setSearch={setSearch} matches={(c) => has(c.course_name, search)}>
      {(c) => (
        <>
          <p className="font-semibold text-navy">{c.course_name}</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {[c.course_level, c.programme, c.course_type].filter(Boolean).map((t) => <Badge key={t} variant="neutral">{t}</Badge>)}
            {c.course_fees ? <Badge variant="success">₹{c.course_fees}</Badge> : null}
          </div>
          {c.description && <p className="mt-3 text-sm leading-6 text-text-secondary">{c.description}</p>}
        </>
      )}
    </Profile>
  );
}

export function EmployersScreen({ label }: { label: string }) {
  const [search, setSearch] = React.useState('');
  const query = useCareer(['employers'], fetchEmployers);
  return (
    <Profile label={label} noun="employers" description="Explore employers and sectors that suit your future. Search by employer field." query={query} search={search} setSearch={setSearch} matches={(e) => has(e.profile, search)}>
      {(e) => (
        <div className="flex gap-3">
          <Picture src={e.company_logo} alt={e.company_name ?? 'Company'} className="size-16 shrink-0 rounded-control object-contain" />
          <div className="min-w-0 flex-1">
            <p className="font-semibold text-navy">{e.profile}</p>
            {e.category && <p className="text-sm text-text-secondary">{e.category}</p>}
            {e.description && <p className="mt-2 text-sm leading-6 text-text-secondary">{e.description}</p>}
            <div className="mt-3 flex flex-wrap gap-1.5">
              {[e.company_name, e.type, e.duration].filter(Boolean).map((t) => <Badge key={t} variant="neutral">{t}</Badge>)}
              {e.stipend && <Badge variant="success">Stipend: {e.stipend}</Badge>}
            </div>
          </div>
        </div>
      )}
    </Profile>
  );
}
