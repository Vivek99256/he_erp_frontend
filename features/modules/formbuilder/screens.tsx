import { lazyCustom } from '@/features/engine/dsl';
import type { ScreenMap } from '@/features/engine/types';

/** Form Builder: operation id -> screen. */
export const formBuilderScreens: ScreenMap = {
  'formbuilder.forms': lazyCustom(() => import('./forms-screen').then((m) => m.FormsScreen)),
};
