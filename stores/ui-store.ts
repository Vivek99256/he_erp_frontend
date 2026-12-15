'use client';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { RoleId } from '@/types';

interface UIState {
  role: RoleId;
  institutionId: string;
  academicYear: string;
  density: 'comfortable' | 'compact';
  /** In-app switch for motion. Off by default: the OS flag is often on by accident (e.g. Windows with window animations off). */
  reduceMotion: boolean;
  /** Group admin is looking at the whole group (true) or has switched into one branch (false). */
  groupView: boolean;
  paletteOpen: boolean;
  /** Persistent menu selection: last visited route per module. */
  lastRoute: Record<string, string>;
  setRole: (r: RoleId) => void;
  setInstitution: (id: string) => void;
  setAcademicYear: (y: string) => void;
  setDensity: (d: 'comfortable' | 'compact') => void;
  setReduceMotion: (v: boolean) => void;
  setGroupView: (v: boolean) => void;
  setPalette: (o: boolean) => void;
  rememberRoute: (module: string, href: string) => void;
}

export const useUIStore = create<UIState>()(
  persist(
    (set) => ({
      role: 'super_admin', institutionId: 'inst-1', academicYear: '2026-27', density: 'comfortable', reduceMotion: false, groupView: true, paletteOpen: false, lastRoute: {},
      setRole: (role) => set({ role }),
      setInstitution: (institutionId) => set({ institutionId }),
      setAcademicYear: (academicYear) => set({ academicYear }),
      setDensity: (density) => set({ density }),
      setReduceMotion: (reduceMotion) => set({ reduceMotion }),
      setGroupView: (groupView) => set({ groupView }),
      setPalette: (paletteOpen) => set({ paletteOpen }),
      rememberRoute: (module, href) => set((s) => ({ lastRoute: { ...s.lastRoute, [module]: href } })),
    }),
    { name: 'erp-ui', partialize: (s) => ({ role: s.role, institutionId: s.institutionId, academicYear: s.academicYear, density: s.density, reduceMotion: s.reduceMotion, groupView: s.groupView, lastRoute: s.lastRoute }) },
  ),
);
