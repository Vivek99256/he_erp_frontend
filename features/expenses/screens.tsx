import { lazyCustom } from '@/features/engine/dsl';
import type { ScreenMap } from '@/features/engine/types';

/** HRIT Management > Expense Management. The key is the operation id that lib/live-menu.ts maps the menu link to. */
export const expenseScreens: ScreenMap = {
  'expense.dashboard': lazyCustom(() => import('./report-screens').then((m) => m.ExpenseDashboardScreen)),
  'expense.mine': lazyCustom(() => import('./mine-screen').then((m) => m.MyExpensesScreen)),
  'expense.approvals': lazyCustom(() => import('./decide-screens').then((m) => m.ExpenseApprovalsScreen)),
  'expense.categories': lazyCustom(() => import('./report-screens').then((m) => m.ExpenseCategoriesScreen)),
  'expense.advances': lazyCustom(() => import('./decide-screens').then((m) => m.AdvancesScreen)),
  'expense.advance-summary': lazyCustom(() => import('./report-screens').then((m) => m.AdvanceSummaryScreen)),
  'expense.unpaid': lazyCustom(() => import('./report-screens').then((m) => m.UnpaidClaimsScreen)),
};
