'use client';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { chartColors } from '@/config/design-tokens';

const axis = { fontSize: 12, fill: 'rgb(var(--text-secondary))' } as const;
const grid = 'rgb(var(--border))';
const tip = { contentStyle: { borderRadius: 12, background: 'rgb(var(--surface))', color: 'rgb(var(--foreground))', border: '1px solid rgb(var(--border))', boxShadow: '0 8px 24px rgb(20 44 84 / 0.12)', fontSize: 12 }, cursor: { fill: 'rgb(var(--primary-soft))' } } as const;

export interface Series { key: string; label: string }

export function AreaTrend({ data, xKey, series, height = 260 }: { data: Record<string, string | number>[]; xKey: string; series: Series[]; height?: number }) {
  return (
    <div role="img" aria-label={`Area chart of ${series.map((s) => s.label).join(', ')}`}>
      <ResponsiveContainer width="100%" height={height}>
        <AreaChart data={data} margin={{ left: -12, right: 8, top: 8 }}>
                    <CartesianGrid stroke={grid} strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey={xKey} tick={axis} tickLine={false} axisLine={false} /><YAxis tick={axis} tickLine={false} axisLine={false} domain={['auto', 'auto']} />
          <Tooltip {...tip} /><Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
          {series.map((s, i) => <Area key={s.key} type="monotone" dataKey={s.key} name={s.label} stroke={chartColors[i]} strokeWidth={2} fill={chartColors[i]} fillOpacity={0.1} strokeDasharray={i > 0 ? '5 4' : undefined} animationDuration={700} />)}
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function GroupedBars({ data, xKey, series, height = 260, stacked, horizontal }: { data: Record<string, string | number>[]; xKey: string; series: Series[]; height?: number; stacked?: boolean; horizontal?: boolean }) {
  return (
    <div role="img" aria-label={`Bar chart of ${series.map((s) => s.label).join(', ')}`}>
      <ResponsiveContainer width="100%" height={height}>
        <BarChart data={data} layout={horizontal ? 'vertical' : 'horizontal'} margin={{ left: horizontal ? 24 : -12, right: 8, top: 8 }}>
          <CartesianGrid stroke={grid} strokeDasharray="3 3" vertical={!!horizontal} horizontal={!horizontal} />
          {horizontal ? <><XAxis type="number" tick={axis} tickLine={false} axisLine={false} /><YAxis type="category" dataKey={xKey} tick={axis} tickLine={false} axisLine={false} width={90} /></> : <><XAxis dataKey={xKey} tick={axis} tickLine={false} axisLine={false} /><YAxis tick={axis} tickLine={false} axisLine={false} /></>}
          <Tooltip {...tip} /><Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
          {series.map((s, i) => <Bar key={s.key} dataKey={s.key} name={s.label} fill={chartColors[i]} stackId={stacked ? 'a' : undefined} radius={stacked ? 0 : [6, 6, 0, 0]} maxBarSize={28} animationDuration={700} />)}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function Donut({ data, height = 220 }: { data: { name: string; value: number }[]; height?: number }) {
  const total = data.reduce((a, b) => a + b.value, 0);
  return (
    <div className="flex flex-col items-center gap-3 sm:flex-row" role="img" aria-label={`Donut chart: ${data.map((d) => `${d.name} ${d.value}%`).join(', ')}`}>
      <div className="w-full max-w-[13.75rem]"><ResponsiveContainer width="100%" height={height}>
        <PieChart><Pie data={data} dataKey="value" nameKey="name" innerRadius="62%" outerRadius="92%" paddingAngle={2} stroke="none" animationDuration={700}>{data.map((_, i) => <Cell key={i} fill={chartColors[i % chartColors.length]} />)}</Pie><Tooltip {...tip} /></PieChart>
      </ResponsiveContainer></div>
      <ul className="w-full space-y-1.5 text-sm">{data.map((d, i) => <li key={d.name} className="flex items-center justify-between gap-3"><span className="flex items-center gap-2"><span className="size-2.5 rounded-full" style={{ background: chartColors[i % chartColors.length] }} aria-hidden />{d.name}</span><span className="tabular font-medium">{Math.round((d.value / total) * 100)}%</span></li>)}</ul>
    </div>
  );
}

export function Sparkline({ data, color = chartColors[0] }: { data: { v: number }[]; color?: string }) {
  return <div aria-hidden className="h-10 w-full"><ResponsiveContainer width="100%" height="100%"><LineChart data={data} accessibilityLayer={false}><Line type="monotone" dataKey="v" stroke={color} strokeWidth={2} dot={false} animationDuration={600} /></LineChart></ResponsiveContainer></div>;
}
