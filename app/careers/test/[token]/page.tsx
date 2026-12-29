'use client';
import * as React from 'react';
import { useParams } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';

interface Test {
  institute: string; title: string; instructions: string | null; status: 'invited' | 'started' | 'submitted' | 'expired'; minutes: number; question_count: number;
  seconds_left?: number; answers?: Record<string, number>; questions?: { question: string; options: string[]; marks: number }[];
}

/** The assessment a candidate takes from the link in the e-mail. */
export default function CandidateTestPage() {
  const { token } = useParams<{ token: string }>();
  const [test, setTest] = React.useState<Test | null>(null);
  const [error, setError] = React.useState('');
  const [answers, setAnswers] = React.useState<Record<string, number>>({});
  const [left, setLeft] = React.useState(0);
  const [busy, setBusy] = React.useState(false);
  const [finishing, setFinishing] = React.useState(false);
  const away = React.useRef(0);
  const deadline = React.useRef(0);
  const latest = React.useRef(answers);
  latest.current = answers;
  const running = test?.status === 'started';

  const show = React.useCallback((data: Test) => {
    setTest(data);
    if (data.status === 'started') { setAnswers(data.answers ?? {}); deadline.current = Date.now() + (data.seconds_left ?? 0) * 1000; setLeft(data.seconds_left ?? 0); }
  }, []);

  const call = React.useCallback(async (body?: Record<string, unknown>) => {
    const res = await fetch(`/api/careers/test/${token}`, body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : { cache: 'no-store' });
    const json = await res.json();
    if (!res.ok) throw new Error(json.message);
    return json.data;
  }, [token]);

  React.useEffect(() => { call().then(show).catch((e) => setError(e.message)); }, [call, show]);

  const send = React.useCallback(async (finish: boolean) => {
    const data = await call({ action: 'answers', answers: latest.current, away: away.current, finish });
    if (data.status !== 'started') setTest(data);
    // the server's clock decides, and it may have given more time
    else { deadline.current = Date.now() + data.seconds_left * 1000; setLeft(data.seconds_left); }
  }, [call]);

  React.useEffect(() => {
    if (!running) return;
    let closing = false;
    const tick = setInterval(() => {
      const seconds = Math.max(0, Math.round((deadline.current - Date.now()) / 1000));
      setLeft(seconds);
      if (!seconds && !closing) { closing = true; send(true).catch((e) => setError(e.message)).finally(() => { closing = false; }); }
    }, 1000);
    const save = setInterval(() => { send(false).then(() => setError('')).catch((e) => setError(`Not saved: ${e.message}`)); }, 20000);
    const hidden = () => { if (document.hidden) away.current += 1; };
    document.addEventListener('visibilitychange', hidden);
    return () => { clearInterval(tick); clearInterval(save); document.removeEventListener('visibilitychange', hidden); };
  }, [running, send]);

  const start = async () => { setBusy(true); try { show(await call({ action: 'start' })); } catch (e) { setError((e as Error).message); } setBusy(false); };
  const finish = async () => { setBusy(true); try { await send(true); setFinishing(false); } catch (e) { setError((e as Error).message); setFinishing(false); } setBusy(false); };
  const done = Object.keys(answers).length;

  return (
    <main className="min-h-screen bg-background px-4 py-8">
      <div className="mx-auto max-w-2xl space-y-4">
        {!test ? (error ? <Card className="p-6 text-center text-sm text-text-secondary">{error}</Card> : <Skeleton className="h-40 w-full" />) : (
          <>
            <header>
              <h1 className="text-lg font-semibold text-navy">{test.title}</h1>
              <p className="text-sm text-text-secondary">{test.institute}</p>
            </header>
            {error && <p role="alert" className="text-sm text-danger">{error}</p>}
            {test.status === 'submitted' && <Card className="p-6 text-center text-sm text-navy">Your assessment has been submitted. You can close this page.</Card>}
            {test.status === 'expired' && <Card className="p-6 text-center text-sm text-text-secondary">This link has expired. Please ask the institute for a new one.</Card>}
            {test.status === 'invited' && (
              <Card className="space-y-3 p-6 text-sm text-navy">
                <p>{test.question_count} questions · {test.minutes} minutes. The clock starts when you press Start and does not stop.</p>
                {test.instructions && <p className="whitespace-pre-line text-text-secondary">{test.instructions}</p>}
                <Button loading={busy} onClick={start}>Start</Button>
              </Card>
            )}
            {running && (
              <>
                <Card className="sticky top-2 z-10 flex items-center justify-between p-3 text-sm text-navy">
                  <span>{done} of {test.questions!.length} answered</span>
                  <span role="timer" className={`font-semibold tabular ${left < 60 ? 'text-danger' : ''}`}>{Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}</span>
                </Card>
                {test.questions!.map((q, i) => (
                  <Card key={i} className="p-4">
                    <fieldset className="space-y-2">
                      <legend className="mb-2 whitespace-pre-line text-sm font-medium text-navy">{i + 1}. {q.question}</legend>
                      {q.options.map((o, k) => (
                        <label key={k} className="flex items-start gap-2 text-sm text-navy">
                          <input type="radio" className="mt-0.5" name={`q${i}`} checked={answers[i] === k} onChange={() => setAnswers((a) => ({ ...a, [i]: k }))} />{o}
                        </label>
                      ))}
                    </fieldset>
                  </Card>
                ))}
                <Button onClick={() => setFinishing(true)}>Submit</Button>
              </>
            )}
          </>
        )}
      </div>
      <ConfirmDialog open={finishing} onOpenChange={setFinishing} loading={busy} title="Submit your answers?"
        description={`${done} of ${test?.questions?.length ?? 0} answered. You cannot change them afterwards.`} confirmLabel="Submit" onConfirm={finish} />
    </main>
  );
}
