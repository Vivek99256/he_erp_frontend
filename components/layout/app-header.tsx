'use client';
import * as React from 'react';
import Link from 'next/link';
import { Activity, Bell, BookOpen, Building2, CalendarRange, ChevronDown, ClipboardList, GraduationCap, KeyRound, Languages, LayoutDashboard, LayoutGrid, LogOut, MonitorSmartphone, Moon, Network, Rocket, Search, ShieldCheck, Smartphone, Sparkles, Sun, Table2, UserCircle2, UserCog } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { ChangePasswordDialog } from './change-password-dialog';
import { Avatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Tooltip } from '@/components/ui/tooltip';
import { useMenu } from '@/hooks/use-menu';
import { useSession } from '@/hooks/use-session';
import { useUIStore } from '@/stores/ui-store';
import { useAssistantStore } from '@/stores/assistant-store';
import { roleLabels } from '@/config/permissions';
import { toast } from '@/stores/toast-store';
import { termsForScope } from '@/lib/years';
import { cn } from '@/lib/utils';
import type { RoleId } from '@/types';

/** Account menu of the old ERP (profile name at the top right). `href` is set once the page exists in the new web; the rest show as "Soon". Only the Admin profile gets the tools, as in the old ERP. */
const ACCOUNT_LINKS: { label: string; icon: React.ComponentType; href?: string; action?: 'password'; admin?: boolean; superAdmin?: boolean }[] = [
  { label: 'Change password', icon: KeyRound, action: 'password' },
  { label: 'Document Library', icon: BookOpen, href: '/documents', admin: true },
  { label: 'Dashboard setting', icon: LayoutDashboard, href: '/account/dashboard', admin: true },
  { label: 'Device check', icon: MonitorSmartphone, href: '/account/device-check', admin: true },
  { label: 'ERP status', icon: Activity, href: '/account/erp-status', admin: true },
  { label: 'Implementation', icon: ClipboardList, href: '/account/implementation', admin: true },
  { label: 'Onboarding', icon: Rocket, href: '/account/onboarding', admin: true },
  { label: 'Custom module', icon: Table2, href: '/account/custom-module', admin: true },
  { label: 'Language setting', icon: Languages, href: '/account/language', admin: true },
  { label: 'Groupwise rights', icon: ShieldCheck, href: '/m/39?tab=profile', admin: true },
  { label: 'Individual rights', icon: UserCog, href: '/m/39?tab=user', admin: true },
  { label: 'Mobile app menu rights', icon: Smartphone, href: '/account/mobile-menu', admin: true },
  { label: 'Manage institute', icon: Building2, href: '/account/manage-institute', superAdmin: true },
];

export function AppHeader() {
  const { data } = useSession(); const { nav, pathname } = useMenu(); const router = useRouter(); const qc = useQueryClient();
  const { institutionId, setInstitution, academicYear, setAcademicYear, termId, setTermId, role, setRole, setPalette, groupView, setGroupView, navOpen, toggleNav, toolStripOpen, toggleToolStrip, toggleTheme } = useUIStore();
  const [passwordOpen, setPasswordOpen] = React.useState(false);
  const onDashboard = pathname.startsWith('/overview/dashboard');
  const isGroup = !!data?.group?.isGroupAdmin && (data?.institutions.length ?? 0) > 1;
  /** Switching tenant: clear every cached query so no data from the previous institute can show (map section 7.1). */
  const switchTo = (id: string | 'group', label: string) => { if (id === 'group') { setGroupView(true); } else { setInstitution(id); setGroupView(false); } qc.clear(); toast.info(id === 'group' ? 'Viewing the whole group' : `Switched to ${label}`); router.refresh(); };
  const changeYear = (y: string) => { setAcademicYear(y); qc.clear(); };
  const changeTerm = (id: string) => { setTermId(id); qc.clear(); };
  const logout = async () => { await fetch('/api/auth/logout', { method: 'POST' }); qc.clear(); router.push('/login'); };
  const inst = data?.institutions.find((i) => i.id === institutionId) ?? data?.institutions[0];
  const terms = termsForScope(data?.academicTerms, institutionId, academicYear);
  const activeTerm = terms.find((t) => t.id === termId) ?? terms[0];
  return (
    <header className="border-b border-border bg-surface">
      <div className="mx-auto flex h-12 max-w-[137.5rem] items-center gap-2 px-4 md:gap-3 md:px-6">
        <Link href="/overview/dashboard/executive" className="flex items-center gap-2 rounded-control pr-1" aria-label="Scholar Clone ERP home">
          <span className="flex size-8 items-center justify-center rounded-[9px] bg-navy text-primary-foreground"><GraduationCap className="size-4" aria-hidden /></span>
          <span className="hidden font-display text-[0.9375rem] font-bold leading-none text-navy sm:block">Scholar Clone<span className="block pt-0.5 text-[0.5625rem] font-semibold uppercase tracking-[0.14em] text-primary">College ERP</span></span>
        </Link>
        <div className="mx-1 hidden h-5 w-px bg-border sm:block" />
        {!onDashboard && (
          <Tooltip content={navOpen ? 'Hide navigation menu' : 'Browse modules & menus'}>
            <button
              type="button"
              data-nav-toggle
              onClick={toggleNav}
              aria-expanded={navOpen}
              aria-label={navOpen ? 'Hide navigation menu' : 'Browse modules & menus'}
              className={cn(
                'flex h-8 shrink-0 items-center gap-1.5 rounded-control border px-2.5 text-[0.8125rem] font-semibold transition-colors duration-nav',
                navOpen
                  ? 'border-primary/25 bg-primary-soft text-primary'
                  : 'border-border bg-surface text-navy hover:border-sky hover:text-primary',
              )}
            >
              <LayoutGrid className="size-4 shrink-0 text-primary" aria-hidden />
              <span className="max-w-[8.75rem] truncate">{nav.active1?.label ?? 'Modules'}</span>
              <ChevronDown className={cn('size-3.5 shrink-0 text-text-secondary transition-transform duration-nav', navOpen && 'rotate-180')} aria-hidden />
            </button>
          </Tooltip>
        )}
        {isGroup ? (
          <DropdownMenu>
            <DropdownMenuTrigger className="hidden h-8 max-w-[17.5rem] items-center gap-2 rounded-control border border-border px-2.5 text-sm font-medium hover:border-sky lg:flex" aria-label="Switch institute">
              {groupView ? <Network className="size-4 shrink-0 text-primary" aria-hidden /> : <Building2 className="size-4 shrink-0 text-primary" aria-hidden />}<span className="truncate">{groupView ? 'All institutes (group)' : inst?.name ?? 'Institute'}</span><ChevronDown className="size-4 shrink-0 text-text-secondary" aria-hidden />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-80"><DropdownMenuLabel>{data?.group?.name}</DropdownMenuLabel>
              <DropdownMenuCheckboxItem checked={groupView} onCheckedChange={() => switchTo('group', 'group')}>All institutes (group)</DropdownMenuCheckboxItem>
              <DropdownMenuSeparator />
              {data?.institutions.map((i) => <DropdownMenuCheckboxItem key={i.id} disabled={i.termClosed} checked={!groupView && i.id === institutionId} onCheckedChange={() => switchTo(i.id, i.short)}><span className={i.termClosed ? 'text-text-muted' : ''}>{i.name}</span>{i.termClosed && <span className="ml-2 text-support text-subtle">Term closed</span>}</DropdownMenuCheckboxItem>)}
            </DropdownMenuContent>
          </DropdownMenu>
        ) : (
          <span className="hidden h-8 max-w-[16.25rem] items-center gap-2 rounded-control border border-border px-2.5 text-sm font-medium lg:flex"><Building2 className="size-4 shrink-0 text-primary" aria-hidden /><span className="truncate">{inst?.name ?? 'Institute'}</span></span>
        )}
        <DropdownMenu>
          <DropdownMenuTrigger className="hidden h-8 items-center gap-2 rounded-control border border-border px-2.5 text-sm font-medium tabular hover:border-sky sm:flex" aria-label="Select academic year">
            <CalendarRange className="size-4 text-primary" aria-hidden />AY {academicYear}<ChevronDown className="size-4 text-text-secondary" aria-hidden />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start"><DropdownMenuLabel>Academic year</DropdownMenuLabel>
            {data?.academicYears.map((y) => <DropdownMenuCheckboxItem key={y} checked={y === academicYear} onCheckedChange={() => changeYear(y)}>{y}</DropdownMenuCheckboxItem>)}
          </DropdownMenuContent>
        </DropdownMenu>
        {terms.length > 0 && (
          <DropdownMenu>
            <DropdownMenuTrigger className="hidden h-8 max-w-[10.625rem] items-center gap-2 rounded-control border border-border px-2.5 text-sm font-medium hover:border-sky sm:flex" aria-label="Select semester / term">
              <BookOpen className="size-4 shrink-0 text-primary" aria-hidden />
              <span className="truncate">{activeTerm?.title ?? 'Semester'}</span>
              <ChevronDown className="size-4 shrink-0 text-text-secondary" aria-hidden />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start"><DropdownMenuLabel>Semester / Term</DropdownMenuLabel>
              {terms.map((t, idx) => <DropdownMenuCheckboxItem key={`${t.id}-${t.title}-${idx}`} checked={t.id === (activeTerm?.id ?? termId)} onCheckedChange={() => changeTerm(t.id)}>{t.title}</DropdownMenuCheckboxItem>)}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
        {nav.active2 && (
          <Tooltip content={toolStripOpen ? `Hide ${nav.active2.label} tools` : `Show ${nav.active2.label} tools`}>
            <button
              type="button"
              onClick={toggleToolStrip}
              aria-expanded={toolStripOpen}
              aria-label={toolStripOpen ? `Hide ${nav.active2.label} tools` : `Show ${nav.active2.label} tools`}
              className={cn(
                'flex size-8 shrink-0 items-center justify-center rounded-control border transition-colors duration-nav',
                toolStripOpen
                  ? 'border-primary/20 bg-primary-soft text-primary'
                  : 'border-border bg-surface text-text-secondary hover:border-sky hover:text-primary',
              )}
            >
              <ChevronDown className={cn('size-4 transition-transform duration-nav', toolStripOpen && 'rotate-180')} aria-hidden />
            </button>
          </Tooltip>
        )}

        <div className="ml-auto flex items-center gap-1.5">
          <button onClick={() => setPalette(true)} className="hidden h-8 w-56 items-center gap-2 rounded-control border border-border bg-background px-3 text-sm text-subtle hover:border-sky lg:flex xl:w-72" aria-label="Search menus (Ctrl+K)">
            <Search className="size-4" aria-hidden /><span className="flex-1 text-left">Search menus...</span><kbd className="rounded border border-border bg-surface px-1.5 py-0.5 text-[0.6875rem]">Ctrl K</kbd>
          </button>
          <Tooltip content="Search (Ctrl+K)"><Button variant="ghost" size="icon" className="lg:hidden" aria-label="Search menus" onClick={() => setPalette(true)}><Search className="!size-[1.125rem]" /></Button></Tooltip>
          <Tooltip content="ERP Assistant (Ctrl+J)">
            <button type="button" onClick={() => useAssistantStore.getState().setOpen(true)} aria-label="Open ERP Assistant" aria-haspopup="dialog" className="flex h-8 shrink-0 items-center gap-1.5 rounded-full bg-primary px-2.5 text-[0.8125rem] font-semibold text-primary-foreground transition-colors duration-btn hover:bg-primary-hover sm:px-3">
              <Sparkles className="size-4" aria-hidden /><span className="hidden sm:inline">Ask AI</span>
            </button>
          </Tooltip>
          <Tooltip content="Light / dark mode"><Button variant="ghost" size="icon" aria-label="Switch between light and dark mode" onClick={toggleTheme}><Moon className="!size-[1.125rem] dark:hidden" /><Sun className="hidden !size-[1.125rem] dark:block" /></Button></Tooltip>
          <Popover>
            <PopoverTrigger asChild><Button variant="ghost" size="icon" aria-label="Notifications"><Bell className="!size-[1.125rem]" /></Button></PopoverTrigger>
            <PopoverContent align="end" className="w-80 p-0">
              <div className="border-b border-border px-4 py-3"><p className="text-sm font-semibold text-navy">Notifications</p></div>
              <div className="px-4 py-8 text-center"><p className="text-sm font-medium">No notifications</p><p className="mt-1 text-support text-text-secondary">The bell shows live alerts once the notification service is ported (Administration, Platform services). Until then it stays empty rather than showing sample alerts.</p></div>
            </PopoverContent>
          </Popover>
          <DropdownMenu>
            <DropdownMenuTrigger className="flex items-center gap-2 rounded-control p-1 pr-2 hover:bg-primary-soft" aria-label="Account menu">
              <Avatar name={data?.user.name ?? 'User'} size="sm" />
              <span className="hidden text-left leading-tight md:block"><span className="block text-[0.8125rem] font-semibold">{data?.user.name ?? '...'}</span><span className="block text-[0.6875rem] text-text-secondary">{data?.user.roleLabel ?? roleLabels[role]}</span></span>
              <ChevronDown className="hidden size-4 text-text-secondary md:block" aria-hidden />
            </DropdownMenuTrigger>
            <DropdownMenuContent className="max-h-[75vh] w-64 overflow-y-auto">
              <div className="px-2.5 py-2"><p className="text-sm font-semibold">{data?.user.name}</p><p className="text-support text-text-secondary">{data?.user.email}</p></div>
              <DropdownMenuSeparator />
              <div className="lg:hidden"><DropdownMenuLabel>Institution</DropdownMenuLabel>{data?.institutions.map((i) => <DropdownMenuCheckboxItem key={i.id} disabled={i.termClosed} checked={i.id === institutionId} onCheckedChange={() => switchTo(i.id, i.short)}>{i.short}</DropdownMenuCheckboxItem>)}</div>
              <div className="sm:hidden"><DropdownMenuLabel>Academic year</DropdownMenuLabel>{data?.academicYears.map((y) => <DropdownMenuCheckboxItem key={y} checked={y === academicYear} onCheckedChange={() => changeYear(y)}>{y}</DropdownMenuCheckboxItem>)}<DropdownMenuSeparator /></div>
              {terms.length > 0 && <div className="sm:hidden"><DropdownMenuLabel>Semester / Term</DropdownMenuLabel>{terms.map((t, idx) => <DropdownMenuCheckboxItem key={`${t.id}-${t.title}-${idx}`} checked={t.id === (activeTerm?.id ?? termId)} onCheckedChange={() => changeTerm(t.id)}>{t.title}</DropdownMenuCheckboxItem>)}<DropdownMenuSeparator /></div>}
              <DropdownMenuItem onSelect={() => router.push('/account/profile')}><UserCircle2 />My profile</DropdownMenuItem>
              {data?.live && (
                <>
                  <DropdownMenuSeparator />
                  {ACCOUNT_LINKS.filter((l) => l.superAdmin ? data.user.roleLabel === 'Super Admin' : !l.admin || data.user.roleLabel === 'Admin' || data.user.roleLabel === 'Super Admin').map((l) => (
                    <DropdownMenuItem key={l.label} disabled={!l.href && !l.action} onSelect={() => { if (l.action === 'password') setPasswordOpen(true); else if (l.href) router.push(l.href); }}>
                      <l.icon />{l.label}{!l.href && !l.action && <span className="ml-auto text-support text-text-secondary">Soon</span>}
                    </DropdownMenuItem>
                  ))}
                </>
              )}
              <DropdownMenuSeparator />
              {!data?.live && <>
              <DropdownMenuLabel>Demo role switcher (remove in production)</DropdownMenuLabel>
              {(Object.keys(roleLabels) as RoleId[]).map((r) => <DropdownMenuCheckboxItem key={r} checked={r === role} onCheckedChange={() => { setRole(r); router.push('/overview/dashboard/executive'); toast.info(`Viewing as ${roleLabels[r]}`, 'Menus now follow this role\'s permissions'); }}>{roleLabels[r]}</DropdownMenuCheckboxItem>)}
              <DropdownMenuSeparator />
              </>}
              <DropdownMenuItem destructive onSelect={logout}><LogOut />Log out</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
      <ChangePasswordDialog open={passwordOpen} onClose={() => setPasswordOpen(false)} />
    </header>
  );
}
