'use client';
import * as React from 'react';
import { useParams } from 'next/navigation';
import { Briefcase, MapPin } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input, Textarea } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { fmtDate } from '@/lib/mock/gen';
import { RESUME_ACCEPT, readResume } from '@/lib/resume-file';

interface Opening {
  id: number; title: string; location: string | null; employment_type: string | null; work_mode: string | null; experience: string | null; education: string | null;
  positions: number; deadline: string | null; skills: string | null; certifications: string | null; benefits: string | null; description: string | null;
}
interface Site { institute: string; intro: string | null; postings: Opening[] }

/** Public careers page of an institute: published openings and the application form. */
export default function CareersPage() {
  const { slug } = useParams<{ slug: string }>();
  const [site, setSite] = React.useState<Site | null>(null);
  const [error, setError] = React.useState('');
  const [applying, setApplying] = React.useState<Opening | null>(null);

  React.useEffect(() => {
    fetch(`/api/careers/${slug}`, { cache: 'no-store' })
      .then(async (r) => { const json = await r.json(); if (r.ok) setSite(json.data); else setError(json.message); })
      .catch(() => setError('Cannot reach the server. Try again later.'));
  }, [slug]);

  return (
    <main className="min-h-screen bg-background px-4 py-8">
      <div className="mx-auto max-w-3xl space-y-4">
        {error ? <Card className="p-6 text-center text-sm text-text-secondary">{error}</Card>
          : !site ? <><Skeleton className="h-16 w-full" /><Skeleton className="h-32 w-full" /></>
          : (
            <>
              <header>
                <h1 className="text-lg font-semibold text-navy">Careers at {site.institute}</h1>
                {site.intro && <p className="mt-1 whitespace-pre-line text-sm text-text-secondary">{site.intro}</p>}
              </header>
              {site.postings.length === 0 && <Card className="p-6 text-center text-sm text-text-secondary">There are no open positions at the moment.</Card>}
              {site.postings.map((p) => (
                <Card key={p.id} className="space-y-2 p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <h2 className="font-semibold text-navy">{p.title}</h2>
                      <p className="flex flex-wrap items-center gap-x-3 text-support text-text-secondary">
                        {p.location && <span className="inline-flex items-center gap-1"><MapPin className="size-3.5" aria-hidden />{p.location}</span>}
                        {(p.employment_type || p.work_mode) && <span className="inline-flex items-center gap-1"><Briefcase className="size-3.5" aria-hidden />{[p.employment_type, p.work_mode].filter(Boolean).join(', ')}</span>}
                        <span>{p.positions} position{p.positions === 1 ? '' : 's'}</span>
                        {p.deadline && <span>Apply by {fmtDate(p.deadline)}</span>}
                      </p>
                    </div>
                    <Button onClick={() => setApplying(p)}>Apply</Button>
                  </div>
                  {p.description && <p className="whitespace-pre-line text-sm text-navy">{p.description}</p>}
                  {([['Experience', p.experience], ['Education', p.education], ['Skills', p.skills], ['Certifications', p.certifications], ['Benefits', p.benefits]] as const)
                    .filter(([, v]) => v).map(([label, v]) => <p key={label} className="whitespace-pre-line text-sm text-text-secondary"><span className="font-medium text-navy">{label}: </span>{v}</p>)}
                </Card>
              ))}
            </>
          )}
      </div>
      {applying && <ApplyDialog slug={slug} opening={applying} onClose={() => setApplying(null)} />}
    </main>
  );
}

function ApplyDialog({ slug, opening, onClose }: { slug: string; opening: Opening; onClose: () => void }) {
  const [v, setV] = React.useState({ first_name: '', middle_name: '', last_name: '', email: '', mobile: '', current_location: '', experience: '', education: '', skills: '', certifications: '', website: '' });
  const [resume, setResume] = React.useState<File | null>(null);
  const [consent, setConsent] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState('');
  const [done, setDone] = React.useState('');
  const set = (patch: Partial<typeof v>) => setV((s) => ({ ...s, ...patch }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resume) { setError('Attach your résumé.'); return; }
    setBusy(true); setError('');
    try {
      const res = await fetch(`/api/careers/${slug}/${opening.id}`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...v, consent_to_retain: consent, resume: await readResume(resume) }),
      });
      const json = await res.json();
      if (res.ok) setDone(json.message); else setError(json.message);
    } catch (err) { setError((err as Error).message); }
    setBusy(false);
  };
  const text = (label: string, key: keyof typeof v, required = false, type = 'text', maxLength = 191) => (
    <Field label={label} required={required}>{(f) => <Input {...f} type={type} required={required} maxLength={maxLength} value={v[key]} onChange={(e) => set({ [key]: e.target.value })} />}</Field>
  );

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="lg" title={`Apply for ${opening.title}`} description="Fields marked required must be filled.">
        {done ? (
          <div className="space-y-3 text-sm text-navy"><p>{done}</p><div className="flex justify-end"><Button onClick={onClose}>Close</Button></div></div>
        ) : (
          <form onSubmit={submit} className="space-y-3">
            <div className="max-h-[60vh] space-y-3 overflow-y-auto px-0.5">
              <div className="grid gap-3 sm:grid-cols-2">
                {text('First name', 'first_name', true, 'text', 100)}
                {text('Middle name', 'middle_name', false, 'text', 100)}
                {text('Last name', 'last_name', true, 'text', 100)}
                {text('E-mail', 'email', true, 'email')}
                {text('Mobile', 'mobile', true, 'tel', 20)}
                {text('Current location', 'current_location')}
                {text('Experience', 'experience', false, 'text', 100)}
                {text('Education', 'education')}
              </div>
              <Field label="Skills">{(f) => <Textarea {...f} rows={2} maxLength={2000} value={v.skills} onChange={(e) => set({ skills: e.target.value })} />}</Field>
              <Field label="Certifications">{(f) => <Textarea {...f} rows={2} maxLength={2000} value={v.certifications} onChange={(e) => set({ certifications: e.target.value })} />}</Field>
              <Field label="Résumé (PDF or Word, up to 5 MB)" required>{(f) => <Input {...f} type="file" accept={RESUME_ACCEPT} onChange={(e) => setResume(e.target.files?.[0] ?? null)} />}</Field>
              {/* Not for people: a script that fills every field gives itself away. */}
              <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" value={v.website} onChange={(e) => set({ website: e.target.value })} />
              <label className="flex items-start gap-2 text-sm text-navy"><input type="checkbox" className="mt-0.5" checked={consent} onChange={(e) => setConsent(e.target.checked)} />You may keep my details and consider me for later openings.</label>
            </div>
            {error && <p role="alert" className="text-sm text-danger">{error}</p>}
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
              <Button type="submit" loading={busy}>Send application</Button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
