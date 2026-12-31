import * as React from 'react';
import { lazyCustom } from '@/features/engine/dsl';
import type { ScreenMap } from '@/features/engine/types';
import { PAGES } from '@/lib/screen-modules/brain';

const view = (name: 'OverviewView' | 'SignalsView' | 'DepartmentsView') => lazyCustom(() => import('./brain-views').then((m) => m[name]));
const page = (key: string) => lazyCustom(() => import('./brain-page').then((m) => function Brain() { return <m.BrainBlocks page={key} />; }));
const own = { overview: view('OverviewView'), signals: view('SignalsView'), departments: view('DepartmentsView') };

export const brainScreens: ScreenMap = Object.fromEntries(PAGES.map((key) => [`brain.${key}`, own[key as keyof typeof own] ?? page(key)]));
