'use client';
import Link from 'next/link';
import { Bell, Building2, CalendarRange, ChevronDown, GraduationCap, LogOut, Network, Search, UserCircle2 } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { Avatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Tooltip } from '@/components/ui/tooltip';
import { useSession } from '@/hooks/use-session';
import { useUIStore } from '@/stores/ui-store';
import { roleLabels } from '@/config/permissions';
import { toast } from '@/stores/toast-store';
import type { RoleId } from '@/types';

export function AppHeader() {
  const { data } = useSession(); const router = useRouter(); const qc = useQueryClient();
  const { institutionId, setInstitution, academicYear, setAcademicYear, role, setRole, setPalette, groupView, setGroupView } = useUIStore();
  const isGroup = !!data?.group?.isGroupAdmin && (data?.institutions.length ?? 0) > 1;
  /** Switching tenant: clear every cached query so no data from the previous institute can show (map section 7.1). */
  const switchTo = (id: string | 'group', label: string) => { if (id === 'group') { setGroupView(true); } else { setInstitution(id); setGroupView(false); } qc.clear(); toast.info(id === 'group' ? 'Viewing the whole group' : `Switched to ${label}`); router.refresh(); };
  const changeYear = (y: string) => { setAcademicYear(y); qc.clear(); };
  const logout = async () => { await fetch('/api/auth/logout', { method: 'POST' }); qc.clear(); router.push('/login'); };
  const inst = data?.institutions.find((i) => i.id === institutionId) ?? data?.institutions[0];
  return (
    <header className="border-b border-border bg-surface">
      <div className="mx-auto flex h-14 max-w-[2200px] items-center gap-2 px-4 md:gap-3 md:px-6">
        <Link href="/overview/dashboard/executive" className="flex items-center gap-2.5 rounded-control pr-2" aria-label="Scholar Clone ERP home">
          <span className="flex size-9 items-center justify-center rounded-[10px] bg-navy text-primary-foreground"><GraduationCap className="size-5" aria-hidden /></span>
          <span className="hidden font-display text-[17px] font-bold leading-none text-navy sm:block">Scholar Clone<span className="block pt-0.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-primary">College ERP</span></span>
        </Link>
        <div className="mx-1 hidden h-6 w-px bg-border lg:block" />
        {isGroup ? (
          <DropdownMenu>
            <DropdownMenuTrigger className="hidden h-9 max-w-[280px] items-center gap-2 rounded-control border border-border px-3 text-sm font-medium hover:border-sky lg:flex" aria-label="Switch institute">
              {groupView ? <Network className="size-4 shrink-0 text-primary" aria-hidden /> : <Building2 className="size-4 shrink-0 text-primary" aria-hidden />}<span className="truncate">{groupView ? 'All institutes (group)' : inst?.name ?? 'Institute'}</span><ChevronDown className="size-4 shrink-0 text-text-secondary" aria-hidden />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-80"><DropdownMenuLabel>{data?.group?.name}</DropdownMenuLabel>
              <DropdownMenuCheckboxItem checked={groupView} onCheckedChange={() => switchTo('group', 'group')}>All institutes (group)</DropdownMenuCheckboxItem>
              <DropdownMenuSeparator />
              {data?.institutions.map((i) => <DropdownMenuCheckboxItem key={i.id} disabled={i.termClosed} checked={!groupView && i.id === institutionId} onCheckedChange={() => switchTo(i.id, i.short)}><span className={i.termClosed ? 'text-text-muted' : ''}>{i.name}</span>{i.termClosed && <span className="ml-2 text-support text-subtle">Term closed</span>}</DropdownMenuCheckboxItem>)}
            </DropdownMenuContent>
          </DropdownMenu>
        ) : (
          <span className="hidden h-9 max-w-[260px] items-center gap-2 rounded-control border border-border px-3 text-sm font-medium lg:flex"><Building2 className="size-4 shrink-0 text-primary" aria-hidden /><span className="truncate">{inst?.name ?? 'Institute'}</span></span>
        )}
        <DropdownMenu>
          <DropdownMenuTrigger className="hidden h-9 items-center gap-2 rounded-control border border-border px-3 text-sm font-medium tabular hover:border-sky sm:flex" aria-label="Select academic year">
            <CalendarRange className="size-4 text-primary" aria-hidden />AY {academicYear}<ChevronDown className="size-4 text-text-secondary" aria-hidden />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start"><DropdownMenuLabel>Academic year</DropdownMenuLabel>
            {data?.academicYears.map((y) => <DropdownMenuCheckboxItem key={y} checked={y === academicYear} onCheckedChange={() => changeYear(y)}>{y}</DropdownMenuCheckboxItem>)}
          </DropdownMenuContent>
        </DropdownMenu>

        <div className="ml-auto flex items-center gap-1.5">
          <button onClick={() => setPalette(true)} className="hidden h-9 w-56 items-center gap-2 rounded-control border border-border bg-background px-3 text-sm text-subtle hover:border-sky lg:flex xl:w-72" aria-label="Search menus (Ctrl+K)">
            <Search className="size-4" aria-hidden /><span className="flex-1 text-left">Search menus...</span><kbd className="rounded border border-border bg-surface px-1.5 py-0.5 text-[11px]">Ctrl K</kbd>
          </button>
          <Tooltip content="Search (Ctrl+K)"><Button variant="ghost" size="icon" className="lg:hidden" aria-label="Search menus" onClick={() => setPalette(true)}><Search className="!size-[18px]" /></Button></Tooltip>
          <Popover>
            <PopoverTrigger asChild><Button variant="ghost" size="icon" aria-label="Notifications"><Bell className="!size-[18px]" /></Button></PopoverTrigger>
            <PopoverContent align="end" className="w-80 p-0">
              <div className="border-b border-border px-4 py-3"><p className="text-sm font-semibold text-navy">Notifications</p></div>
              <div className="px-4 py-8 text-center"><p className="text-sm font-medium">No notifications</p><p className="mt-1 text-support text-text-secondary">The bell shows live alerts once the notification service is ported (Administration, Platform services). Until then it stays empty rather than showing sample alerts.</p></div>
            </PopoverContent>
          </Popover>
          <DropdownMenu>
            <DropdownMenuTrigger className="flex items-center gap-2 rounded-control p-1 pr-2 hover:bg-primary-soft" aria-label="Account menu">
              <Avatar name={data?.user.name ?? 'User'} size="sm" />
              <span className="hidden text-left leading-tight md:block"><span className="block text-[13px] font-semibold">{data?.user.name ?? '...'}</span><span className="block text-[11px] text-text-secondary">{data?.user.roleLabel ?? roleLabels[role]}</span></span>
              <ChevronDown className="hidden size-4 text-text-secondary md:block" aria-hidden />
            </DropdownMenuTrigger>
            <DropdownMenuContent className="max-h-[75vh] w-64 overflow-y-auto">
              <div className="px-2.5 py-2"><p className="text-sm font-semibold">{data?.user.name}</p><p className="text-support text-text-secondary">{data?.user.email}</p></div>
              <DropdownMenuSeparator />
              <div className="lg:hidden"><DropdownMenuLabel>Institution</DropdownMenuLabel>{data?.institutions.map((i) => <DropdownMenuCheckboxItem key={i.id} disabled={i.termClosed} checked={i.id === institutionId} onCheckedChange={() => switchTo(i.id, i.short)}>{i.short}</DropdownMenuCheckboxItem>)}</div>
              <div className="sm:hidden"><DropdownMenuLabel>Academic year</DropdownMenuLabel>{data?.academicYears.map((y) => <DropdownMenuCheckboxItem key={y} checked={y === academicYear} onCheckedChange={() => changeYear(y)}>{y}</DropdownMenuCheckboxItem>)}<DropdownMenuSeparator /></div>
              <DropdownMenuItem onSelect={() => toast.info('My profile screen is not designed yet')}><UserCircle2 />My profile</DropdownMenuItem>
              <DropdownMenuItem onSelect={() => router.push('/design-system')}><GraduationCap />Design system</DropdownMenuItem>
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
    </header>
  );
}
