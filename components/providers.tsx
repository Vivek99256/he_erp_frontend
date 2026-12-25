'use client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MotionConfig } from 'framer-motion';
import { useEffect, useState } from 'react';
import { useUIStore } from '@/stores/ui-store';
import { TooltipProvider } from '@/components/ui/tooltip';
import { Toaster } from '@/components/feedback/toaster';

export function Providers({ children }: { children: React.ReactNode }) {
  const [client] = useState(() => new QueryClient({ defaultOptions: { queries: { staleTime: 60_000, refetchOnWindowFocus: false } } }));
  const reduceMotion = useUIStore((s) => s.reduceMotion);
  useEffect(() => { document.documentElement.dataset.motion = reduceMotion ? 'reduced' : 'full'; }, [reduceMotion]);
  const theme = useUIStore((s) => s.theme);
  useEffect(() => { document.documentElement.dataset.theme = theme; }, [theme]);
  return (
    <QueryClientProvider client={client}>
      <MotionConfig reducedMotion={reduceMotion ? 'always' : 'never'}>
        <TooltipProvider delayDuration={200}>
          {children}
          <Toaster />
        </TooltipProvider>
      </MotionConfig>
    </QueryClientProvider>
  );
}
