import { lazyCustom } from '@/features/engine/dsl';
import type { ScreenMap } from '@/features/engine/types';

/** Live security-deposit refund screens. Keys are operation ids that lib/live-menu.ts maps legacy menu links to. */
export const depositLiveScreens: ScreenMap = {
  'depositLive.search': lazyCustom(() => import('./search-screen').then((m) => m.DepositSearchScreen)),
  'depositLive.requests': lazyCustom(() => import('./queue-screens').then((m) => m.MyRequestsScreen)),
  'depositLive.accountsHead': lazyCustom(() => import('./queue-screens').then((m) => () => m.ApprovalScreen({ stage: 'accounts-head' }))),
  'depositLive.principal': lazyCustom(() => import('./queue-screens').then((m) => () => m.ApprovalScreen({ stage: 'principal' }))),
  'depositLive.payment': lazyCustom(() => import('./queue-screens').then((m) => m.PaymentScreen)),
  'depositLive.inHand': lazyCustom(() => import('./report-screens').then((m) => m.InHandScreen)),
  'depositLive.refundsGiven': lazyCustom(() => import('./report-screens').then((m) => m.RefundsGivenScreen)),
  'depositLive.pending': lazyCustom(() => import('./report-screens').then((m) => m.PendingScreen)),
  'depositLive.unclaimed': lazyCustom(() => import('./report-screens').then((m) => m.UnclaimedScreen)),
  'depositLive.deductions': lazyCustom(() => import('./report-screens').then((m) => m.DeductionsScreen)),
};
