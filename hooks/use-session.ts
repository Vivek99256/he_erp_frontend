'use client';
import { useQuery } from '@tanstack/react-query';
import { fetchSession } from '@/services/session';
import { useUIStore } from '@/stores/ui-store';
import { can } from '@/config/permissions';

export function useSession() {
  const role = useUIStore((s) => s.role);
  return useQuery({ queryKey: ['session', role], queryFn: () => fetchSession(role), placeholderData: (prev) => prev });
}
export function usePermission() {
  const { data } = useSession();
  const granted = data?.permissions ?? [];
  return { granted, can: (p?: string) => can(granted, p) };
}
