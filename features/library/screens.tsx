import { lazyCustom } from '@/features/engine/dsl';
import type { ScreenMap } from '@/features/engine/types';

/** Live Library screen. The key is the operation id that lib/live-menu.ts maps the legacy "Book Resources" link to. */
export const libraryScreens: ScreenMap = {
  'library.books': lazyCustom(() => import('./library-screen').then((m) => m.LibraryScreen)),
};
