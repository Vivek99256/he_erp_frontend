'use client';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { RoleId } from '@/types';

interface UIState {
  role: RoleId;
  institutionId: string;
  academicYear: string;
  termId: string;
  density: 'comfortable' | 'compact';
  theme: 'light' | 'dark';
  /** In-app switch for motion. Off by default: the OS flag is often on by accident (e.g. Windows with window animations off). */
  reduceMotion: boolean;
  /** Group admin is looking at the whole group (true) or has switched into one branch (false). */
  groupView: boolean;
  paletteOpen: boolean;
  /** Whether the main navigation overlay (Level 1 -> 2 -> 3) is open below AppHeader (not persisted). */
  navOpen: boolean;
  /** Level 1 and Level 2 menus currently expanded in the top navigation overlay drawer (not persisted). */
  menuOpen1: string | null;
  sideL2: string | null;
  /** Whether the module tool strip (Onboarding, Process Builder, Master Setup, ...) is expanded below the header. */
  toolStripOpen: boolean;
  /** Level 2 menu whose right-hand master menu belongs to the page, and whether that drawer is open (not persisted). */
  rightL2: string | null;
  rightOpen: boolean;
  /** Persistent menu selection: last visited route per module. */
  lastRoute: Record<string, string>;
  setRole: (r: RoleId) => void;
  setInstitution: (id: string) => void;
  setAcademicYear: (y: string) => void;
  setTermId: (id: string) => void;
  setDensity: (d: 'comfortable' | 'compact') => void;
  setReduceMotion: (v: boolean) => void;
  toggleTheme: () => void;
  setGroupView: (v: boolean) => void;
  setPalette: (o: boolean) => void;
  setNavOpen: (o: boolean) => void;
  toggleNav: () => void;
  setMenuOpen1: (id: string | null) => void;
  setSideL2: (id: string | null) => void;
  setToolStripOpen: (o: boolean) => void;
  toggleToolStrip: () => void;
  openMenuBranch: (l1Id: string | null, l2Id?: string | null) => void;
  setRightL2: (id: string | null) => void;
  setRightOpen: (o: boolean) => void;
  rememberRoute: (module: string, href: string) => void;
}

export const useUIStore = create<UIState>()(
  persist(
    (set) => ({
      role: 'super_admin', institutionId: 'inst-1', academicYear: '2026-27', termId: '2', density: 'comfortable', theme: 'light', reduceMotion: false, groupView: true, paletteOpen: false, navOpen: false, menuOpen1: null, sideL2: null, toolStripOpen: false, rightL2: null, rightOpen: false, lastRoute: {},
      setRole: (role) => set({ role }),
      setInstitution: (institutionId) => set({ institutionId }),
      setAcademicYear: (academicYear) => set({ academicYear }),
      setTermId: (termId) => set({ termId }),
      setDensity: (density) => set({ density }),
      setReduceMotion: (reduceMotion) => set({ reduceMotion }),
      toggleTheme: () => set((s) => ({ theme: s.theme === 'dark' ? 'light' : 'dark' })),
      setGroupView: (groupView) => set({ groupView }),
      setPalette: (paletteOpen) => set({ paletteOpen }),
      setNavOpen: (navOpen) => set((s) => ({ navOpen, menuOpen1: navOpen ? s.menuOpen1 : null, sideL2: navOpen ? s.sideL2 : null })),
      toggleNav: () => set((s) => ({ navOpen: !s.navOpen, menuOpen1: !s.navOpen ? s.menuOpen1 : null, sideL2: !s.navOpen ? s.sideL2 : null })),
      setMenuOpen1: (menuOpen1) => set({ menuOpen1 }),
      setSideL2: (sideL2) => set({ sideL2 }),
      setToolStripOpen: (toolStripOpen) => set({ toolStripOpen }),
      toggleToolStrip: () => set((s) => ({ toolStripOpen: !s.toolStripOpen })),
      openMenuBranch: (menuOpen1, sideL2 = null) => set({ navOpen: true, menuOpen1, sideL2 }),
      setRightL2: (rightL2) => set({ rightL2 }),
      setRightOpen: (rightOpen) => set({ rightOpen }),
      rememberRoute: (module, href) => set((s) => ({ lastRoute: { ...s.lastRoute, [module]: href } })),
    }),
    { name: 'erp-ui', partialize: (s) => ({ role: s.role, institutionId: s.institutionId, academicYear: s.academicYear, termId: s.termId, density: s.density, theme: s.theme, reduceMotion: s.reduceMotion, groupView: s.groupView, lastRoute: s.lastRoute }) },
  ),
);
