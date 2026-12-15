import { c, list, k } from './dsl';
import type { ScreenSpec } from './types';

/** Fallback for an operation that has no spec yet. `npm run coverage` lists these so none ships unnoticed. */
export const genericScreen = (label: string): ScreenSpec => list({
  title: label,
  description: 'Generic list. A module-specific screen has not been designed for this operation yet.',
  banner: { variant: 'warning', title: 'Placeholder screen', text: 'No module-specific design exists for this operation yet.' },
  kpis: [k.count('Total records'), k.countWhere('Active', 'status', 'Active'), k.countWhere('Pending', 'status', 'Pending')],
  cols: [c.id('ref', 'Reference', 'REF-'), c.text('name', 'Name'), c.faculty('owner', 'Owner'), c.status('status', 'Status', ['Active', 'Pending', 'Approved', 'Scheduled', 'Inactive']), c.date('updated', 'Updated')],
});
