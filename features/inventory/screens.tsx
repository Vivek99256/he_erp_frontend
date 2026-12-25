import { lazyCustom } from '@/features/engine/dsl';
import type { ScreenMap } from '@/features/engine/types';

/** Live inventory screens (masters, requisitions, purchasing). Keys are operation ids that lib/live-menu.ts maps legacy menu links to. */
export const inventoryLiveScreens: ScreenMap = {
  'invLive.setup': lazyCustom(() => import('./masters-screens').then((m) => m.InventorySetupScreen)),
  'invLive.categories': lazyCustom(() => import('./masters-screens').then((m) => m.ItemCategoriesScreen)),
  'invLive.subCategories': lazyCustom(() => import('./masters-screens').then((m) => m.ItemSubCategoriesScreen)),
  'invLive.items': lazyCustom(() => import('./masters-screens').then((m) => m.ItemsScreen)),
  'invLive.taxes': lazyCustom(() => import('./masters-screens').then((m) => m.TaxesScreen)),
  'invLive.vendors': lazyCustom(() => import('./masters-screens').then((m) => m.VendorsScreen)),
  'invLive.requisitions': lazyCustom(() => import('./requisition-screens').then((m) => m.RequisitionScreen)),
  'invLive.approvals': lazyCustom(() => import('./requisition-screens').then((m) => m.RequisitionApprovalScreen)),
  'invLive.allocations': lazyCustom(() => import('./requisition-screens').then((m) => m.AllocationScreen)),
  'invLive.returns': lazyCustom(() => import('./requisition-screens').then((m) => m.ItemReturnScreen)),
  'invLive.quotations': lazyCustom(() => import('./purchase-screens').then((m) => m.QuotationScreen)),
  'invLive.orders': lazyCustom(() => import('./purchase-screens').then((m) => m.PurchaseOrderScreen)),
  'invLive.negotiate': lazyCustom(() => import('./purchase-screens').then((m) => m.NegotiatePoScreen)),
  'invLive.receipts': lazyCustom(() => import('./purchase-screens').then((m) => m.ReceiptScreen)),
  'invLive.direct': lazyCustom(() => import('./purchase-screens').then((m) => m.DirectPurchaseScreen)),
  'invLive.defectives': lazyCustom(() => import('./purchase-screens').then((m) => m.DefectiveItemScreen)),
};
