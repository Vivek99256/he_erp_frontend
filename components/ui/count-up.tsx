'use client';
import * as React from 'react';
import { animate, useInView } from 'framer-motion';
import { useUIStore } from '@/stores/ui-store';

/**
 * Counts the first number inside a display string up from 0, keeping the prefix, suffix and decimals
 * ("₹3.2 Cr", "89.0%", "4,730"). Indian grouping is kept. Respects the in-app Reduce motion switch.
 */
export function CountUp({ value, duration = 0.9 }: { value: string; duration?: number }) {
  const m = value.match(/^(\D*)(\d[\d,]*\.?\d*)(.*)$/);
  const ref = React.useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true });
  const reduce = useUIStore((s) => s.reduceMotion);
  const target = m ? Number(m[2].replace(/,/g, '')) : 0;
  const decimals = m && m[2].includes('.') ? m[2].split('.')[1].length : 0;
  const grouped = !!m && m[2].includes(',');
  const fmt = (n: number) => (grouped ? new Intl.NumberFormat('en-IN', { minimumFractionDigits: decimals, maximumFractionDigits: decimals }).format(n) : n.toFixed(decimals));
  // Server and first client render both show the final value (no hydration mismatch); the count-up then runs on the client.
  const [shown, setShown] = React.useState(m ? fmt(target) : '');
  React.useEffect(() => {
    if (!m) return;
    if (reduce) { setShown(fmt(target)); return; }
    if (!inView) { setShown(fmt(0)); return; }
    const c = animate(0, target, { duration, ease: 'easeOut', onUpdate: (v) => setShown(fmt(v)) });
    return () => c.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inView, value]);
  if (!m) return <>{value}</>;
  return <span ref={ref}>{m[1]}{shown}{m[3]}</span>;
}
