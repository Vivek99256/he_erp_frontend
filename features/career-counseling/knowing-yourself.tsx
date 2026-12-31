'use client';
import * as React from 'react';
import { RotateCcw } from 'lucide-react';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { PageHeader } from '@/components/layout/page-header';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { fetchInterestResults, fetchQuestions, type InterestScore, type Question } from '@/services/career';
import { Loaded, useCareer } from './shared';

/** Career Counseling > Career Counselling > Knowing Yourself: the O*NET RIASEC interest profiler, as in the K12 ERP. */
const STEPS = 6;
const INTRO = [
  ['Welcome to the RIASEC Interest Profiler', 'The Interest Profiler helps you find out what your interests are and how they relate to the world of work. You get to decide what you like to do.', 'It helps you find out what kinds of careers you might want to explore.'],
  ["Here's how it works", 'The Interest Profile has 60 questions about work activities that some people do on their jobs.', 'Read each question carefully and decide how you would feel about doing each type of work.'],
  ['As you answer the questions', 'Try not to think about whether you have enough education or training to do the work, or how much money you would make doing it.', 'Just think about whether you would like or dislike doing the work.'],
  ['There are no right or wrong answers', 'Please take your time answering the questions, there is no need to rush. You are learning about your interests, so you can explore work you might find rewarding.', 'Answer each question in order before continuing. You can change your answers at any time using the Back button.'],
];
const CHOICES = [['🥶', 'Strongly dislike'], ['🥵', 'Dislike'], ['🫤', 'Unsure'], ['😍', 'Like'], ['🤣', 'Strongly like']];
const COLOURS: Record<string, string> = { realistic: '#64748b', investigative: '#0284c7', artistic: '#7c3aed', social: '#059669', enterprising: '#d97706', conventional: '#4f46e5' };
const colour = (area: string) => COLOURS[area.trim().toLowerCase()] ?? '#64748b';

export function KnowingYourselfScreen({ label }: { label: string }) {
  const [step, setStep] = React.useState(1); // 1-4 intro, 5 quiz, 6 results
  const [picked, setPicked] = React.useState<Record<number, number>>({});
  const [answers, setAnswers] = React.useState('');

  return (
    <div className="space-y-4">
      <PageHeader title={label} description="The RIASEC Interest Profiler helps you find out what your interests are and how they relate to the world of work." />
      <div className="flex items-center gap-3 text-support text-text-secondary">
        <span className="whitespace-nowrap">Step {step} of {STEPS}</span>
        <span className="h-2 flex-1 overflow-hidden rounded-full bg-background"><span className="block h-full bg-primary transition-all" style={{ width: `${(step / STEPS) * 100}%` }} /></span>
      </div>

      {step <= 4 && (
        <Card>
          <CardHeader><CardTitle>{INTRO[step - 1][0]}</CardTitle></CardHeader>
          <CardContent className="space-y-3">{INTRO[step - 1].slice(1).map((p) => <p key={p} className="text-sm leading-6 text-text-secondary">{p}</p>)}</CardContent>
          <CardFooter className="justify-between">
            <Button variant="outline" disabled={step === 1} onClick={() => setStep(step - 1)}>Back</Button>
            <Button onClick={() => setStep(step + 1)}>Next</Button>
          </CardFooter>
        </Card>
      )}
      {step === 5 && (
        <Quiz picked={picked} onPick={(q, c) => setPicked((s) => ({ ...s, [q]: c }))} onBack={() => setStep(4)}
          onSubmit={(total) => { setAnswers(Array.from({ length: total }, (_, i) => picked[i] + 1).join('')); setStep(STEPS); }} />
      )}
      {step === STEPS && <Results answers={answers} onBack={() => setStep(5)} onRetake={() => { setPicked({}); setAnswers(''); setStep(1); }} />}

      <p className="text-support text-text-secondary">Interest Profiler questions and results come from O*NET Web Services by the U.S. Department of Labor, Employment and Training Administration (USDOL/ETA).</p>
    </div>
  );
}

function Quiz({ picked, onPick, onBack, onSubmit }: { picked: Record<number, number>; onPick: (q: number, c: number) => void; onBack: () => void; onSubmit: (total: number) => void }) {
  const query = useCareer(['interest-questions'], fetchQuestions);
  return (
    <Loaded query={query}>{({ question }: { question: Question[] }) => {
      const answered = question.filter((_, i) => picked[i] !== undefined).length;
      // answers go in order: only the answered ones and the next one are open
      const next = question.findIndex((_, i) => picked[i] === undefined);
      return (
        <Card>
          <CardHeader className="flex-col gap-0.5">
            <CardTitle>Answer all {question.length} questions</CardTitle>
            <CardDescription>Select how you would feel about doing each type of work. {answered} of {question.length} answered.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="max-h-[26rem] overflow-auto rounded-control border border-border">
              <table className="w-full text-sm">
                <thead className="sticky top-0 bg-surface">
                  <tr className="border-b border-border">
                    <th className="px-3 py-2 text-left font-medium text-text-secondary">Select your answer</th>
                    {CHOICES.map(([face, name]) => <th key={name} className="px-2 py-2 text-xl" title={name}><span aria-hidden>{face}</span><span className="sr-only">{name}</span></th>)}
                  </tr>
                </thead>
                <tbody>
                  {question.map((q, i) => {
                    const locked = next !== -1 && i > next;
                    return (
                      <tr key={i} className={`border-b border-border ${locked ? 'opacity-40' : ''}`}>
                        <td className="px-3 py-2">{i + 1}. {q.text}</td>
                        {CHOICES.map(([, name], c) => (
                          <td key={name} className="px-2 py-2 text-center">
                            <input type="radio" className="size-4 accent-current text-primary" name={`q${i}`} aria-label={`Question ${i + 1}: ${name}`} disabled={locked} checked={picked[i] === c} onChange={() => onPick(i, c)} />
                          </td>
                        ))}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </CardContent>
          <CardFooter className="justify-between">
            <Button variant="outline" onClick={onBack}>Back</Button>
            <Button disabled={!question.length || answered < question.length} onClick={() => onSubmit(question.length)}>Submit</Button>
          </CardFooter>
        </Card>
      );
    }}</Loaded>
  );
}

function Results({ answers, onBack, onRetake }: { answers: string; onBack: () => void; onRetake: () => void }) {
  const query = useCareer(['interest-results', answers], () => fetchInterestResults(answers), answers !== '');
  const [active, setActive] = React.useState<InterestScore | null>(null);
  return (
    <Loaded query={query}>{({ result }: { result: InterestScore[] }) => {
      const top = result.reduce<InterestScore | null>((best, r) => (!best || r.score > best.score ? r : best), null);
      return (
        <Card>
          <CardHeader className="flex-col gap-0.5">
            <CardTitle>Your RIASEC interest profile</CardTitle>
            <CardDescription>{top ? `Strongest interest area: ${top.area} (score ${top.score}). ` : ''}Select an area to learn what it means.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid gap-6 lg:grid-cols-[14rem_1fr] lg:items-center">
              <div className="h-56">
                <ResponsiveContainer>
                  <PieChart>
                    <Pie data={result} dataKey="score" nameKey="area" innerRadius="55%" outerRadius="90%">{result.map((r) => <Cell key={r.area} fill={colour(r.area)} />)}</Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {result.map((r) => (
                  <button key={r.area} type="button" onClick={() => setActive(r)} className="flex items-center gap-3 rounded-card border border-border p-4 text-left hover:bg-background">
                    <span className="size-3 shrink-0 rounded-full" style={{ background: colour(r.area) }} />
                    <span className="min-w-0 flex-1 truncate text-sm font-medium">{r.area}</span>
                    <span className="text-card-title text-navy">{r.score}</span>
                  </button>
                ))}
              </div>
            </div>
          </CardContent>
          <CardFooter className="justify-between">
            <Button variant="outline" onClick={onBack}>Back to quiz</Button>
            <Button variant="outline" onClick={onRetake}><RotateCcw />Retake assessment</Button>
          </CardFooter>
          <Dialog open={!!active} onOpenChange={(o) => { if (!o) setActive(null); }}>
            {active && <DialogContent title={active.area} description={`Score ${active.score}`}><p className="text-sm leading-6">{active.description}</p></DialogContent>}
          </Dialog>
        </Card>
      );
    }}</Loaded>
  );
}
