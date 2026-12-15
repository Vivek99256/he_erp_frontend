import { clsx, type ClassValue } from 'clsx';
import { extendTailwindMerge } from 'tailwind-merge';

// Teach tailwind-merge our custom font-size tokens so `text-card-title text-navy` is not collapsed into one class.
const twMerge = extendTailwindMerge({ extend: { classGroups: { 'font-size': [{ text: ['page', 'section', 'card-title', 'kpi', 'nav', 'support'] }] } } });

export const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));
export const fmtNumber = (n: number) => new Intl.NumberFormat('en-IN').format(n);
export const fmtCurrency = (n: number) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(n);
export const fmtCompact = (n: number) => new Intl.NumberFormat('en-IN', { notation: 'compact', maximumFractionDigits: 1 }).format(n);
export const initials = (name: string) => name.split(' ').map((p) => p[0]).slice(0, 2).join('').toUpperCase();
