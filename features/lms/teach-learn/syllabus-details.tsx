import type { OfficialSyllabus, SyllabusNode } from '@/services/lms-course';

/** What a university syllabus prints beyond outcomes and hours. Official text and its AI organisation are shown apart. */

const HEADER: [string, string][] = [
  ['university', 'University'], ['programme', 'Programme'], ['level', 'Level'], ['branch', 'Branch'], ['effective_from', 'Effective from'],
  ['semester_or_year', 'Semester / year'], ['category', 'Category'], ['prerequisite', 'Prerequisite'], ['rationale', 'Rationale'],
];
const BLOOM: Record<string, string> = { R: 'Remember', U: 'Understand', A: 'Apply', N: 'Analyse', E: 'Evaluate', C: 'Create' };
const show = (v: number | null | undefined) => v ?? '-';

const GROUPING = {
  syllabus: 'Topic headings and points as printed in the syllabus',
  ai: 'AI-derived topic grouping of the text above',
  mixed: 'Printed headings, with AI-derived grouping of the descriptive parts',
  rules: 'The printed points, as listed',
};

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <details className="rounded-control border border-border p-3">
      <summary className="cursor-pointer text-sm font-semibold text-navy">{title}</summary>
      <div className="mt-2 space-y-2 text-sm">{children}</div>
    </details>
  );
}

function Concepts({ node }: { node: SyllabusNode }) {
  return node.concepts.length ? <span className="block text-xs text-text-secondary">Concepts: {node.concepts.map((c) => c.name).join(' · ')}</span> : null;
}

function Numbered({ items }: { items: { number?: number | string; text: string; hours?: number | null }[] }) {
  return (
    <ol className="space-y-1">
      {items.map((x, i) => <li key={i}>{x.number ?? i + 1}. {x.text}{x.hours != null && <span className="text-text-secondary"> ({x.hours} hours)</span>}</li>)}
    </ol>
  );
}

export function SyllabusDetails({ syllabus: s }: { syllabus: OfficialSyllabus }) {
  const header = HEADER.filter(([key]) => s.header?.[key]);
  const scheme = s.scheme;
  const bloom = Object.entries(s.assessment_taxonomy?.percent ?? {}).filter(([, v]) => v != null);

  return (
    <div className="space-y-2">
      {header.length > 0 && (
        <Section title="Course information">
          <dl className="space-y-1">{header.map(([key, label]) => <div key={key}><dt className="inline font-semibold">{label}: </dt><dd className="inline">{s.header[key]}</dd></div>)}</dl>
        </Section>
      )}
      {scheme && (
        <Section title="Teaching scheme, credits and examination marks">
          <p>Lecture {show(scheme.lecture_hours)} · Tutorial {show(scheme.tutorial_hours)} · Practical {show(scheme.practical_hours)} · Credits {show(scheme.credits)}</p>
          <p>Theory ESE {show(scheme.marks?.theory_ese)} · Theory PA {show(scheme.marks?.theory_pa)} · Practical PA {show(scheme.marks?.practical_pa)} · Practical ESE {show(scheme.marks?.practical_ese)} · Total {show(scheme.marks?.total)}</p>
        </Section>
      )}
      {bloom.length > 0 && <Section title="Bloom's distribution"><p>{bloom.map(([k, v]) => `${BLOOM[k] ?? k} ${v}%`).join(' · ')}</p></Section>}
      {s.units.length > 0 && (
        <Section title={`Units and topics (${s.units.length})`}>
          {s.units.map((u) => (
            <div key={u.number} className="space-y-1.5 border-t border-border pt-2 first:border-t-0 first:pt-0">
              <p className="font-semibold text-navy">Unit {u.number}: {u.name}{u.lab_session && ' (Practical)'}</p>
              <p className="text-xs font-semibold text-foreground">
                Theory: {u.hours != null ? `${u.hours} hours` : u.lab_session ? '* (taught in the laboratory)' : '-'}
                {u.practical_hours != null && ` · Practical: ${u.practical_hours} hours (practical no. ${u.practicals.join(', ')}) · Total: ${(u.hours ?? 0) + u.practical_hours} hours`}
              </p>
              <p className="text-xs text-text-secondary">
                {[u.weightage_percent != null && `${u.weightage_percent}% weightage`, u.page != null && `page ${u.page}`].filter(Boolean).join(' · ')}
              </p>
              <p><span className="font-semibold">Official syllabus text: </span>{u.official_text || '-'}</p>
              {u.topics.length > 0 && (
                <div>
                  <p className="text-xs font-semibold text-text-secondary">{GROUPING[u.organised_by ?? 'rules']}</p>
                  <ul className="list-disc space-y-1 pl-5">
                    {u.topics.map((t) => (
                      <li key={t.name}>
                        {t.name}{u.organised_by === 'mixed' && t.origin === 'ai' && ' (AI-derived)'}
                        <Concepts node={t} />
                        {!!t.subtopics?.length && <ul className="list-[circle] pl-5">{t.subtopics.map((sub) => <li key={sub.name}>{sub.name}<Concepts node={sub} /></li>)}</ul>}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          ))}
        </Section>
      )}
      {s.practicals?.length > 0 && (
        <Section title={`Practical activities (${s.practicals.length}, ${s.practicals.reduce((n, p) => n + (p.hours ?? 0), 0)} hours)`}>
          <ol className="space-y-1.5">
            {s.practicals.map((p, i) => (
              <li key={i}>
                {p.number ?? i + 1}. {p.text}{p.hours != null && <span className="text-text-secondary"> ({p.hours} hours)</span>}
                <span className="block text-xs text-text-secondary">
                  {p.unit != null ? `Unit ${p.unit} (matched by AI)${p.concepts?.length ? ` · ${p.concepts.join(' · ')}` : ''}` : 'Not matched to a unit'}
                </span>
              </li>
            ))}
          </ol>
        </Section>
      )}
      {s.laboratory_resources?.length > 0 && <Section title="Laboratory resources"><Numbered items={s.laboratory_resources} /></Section>}
      {s.projects?.length > 0 && <Section title={`Suggested projects (${s.projects.length})`}><Numbered items={s.projects} /></Section>}
      {s.resources.length > 0 && (
        <Section title={`Learning resources (${s.resources.length})`}>
          <ul className="space-y-1">
            {s.resources.map((r, i) => (
              <li key={i}>
                {r.url ? <a className="break-all text-primary underline" href={r.url} target="_blank" rel="noopener noreferrer">{r.url}</a> : r.citation}
                <span className="text-text-secondary"> · {r.units.length ? `Unit ${r.units.join(', ')}` : 'Whole course'}</span>
              </li>
            ))}
          </ul>
        </Section>
      )}
    </div>
  );
}
