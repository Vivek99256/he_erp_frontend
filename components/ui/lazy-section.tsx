'use client';

import * as React from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';

export interface UseLazyVisibleOptions {
  /** Margin around the viewport to start loading slightly before scrolling into view. */
  rootMargin?: string;
  /** Threshold passed to IntersectionObserver (0..1). */
  threshold?: number;
  /** Skip observation and mark visible immediately (useful for above-the-fold sections). */
  eager?: boolean;
}

/**
 * Observes a DOM element with IntersectionObserver and returns `true` once it enters
 * (or nears) the viewport. Latches to `true` so data/content stays mounted on scroll away.
 */
export function useLazyVisible(
  ref: React.RefObject<Element | null>,
  { rootMargin = '180px 0px', threshold = 0, eager = false }: UseLazyVisibleOptions = {}
): boolean {
  const [visible, setVisible] = React.useState(eager);

  React.useEffect(() => {
    if (eager) {
      setVisible(true);
      return;
    }
    if (visible) return;
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting || entry.intersectionRatio > 0) {
            setVisible(true);
            observer.disconnect();
            break;
          }
        }
      },
      { rootMargin, threshold }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [ref, rootMargin, threshold, eager, visible]);

  return visible;
}

export interface LazySectionProps extends UseLazyVisibleOptions {
  /** Children can be ReactNode or a render-prop receiving `{ visible }` so child queries can also gate on `visible`. */
  children: React.ReactNode | ((state: { visible: boolean }) => React.ReactNode);
  /** Optional custom placeholder rendered while waiting to scroll into view. */
  fallback?: React.ReactNode;
  /** Minimum height (px or CSS string) while unloaded to prevent layout jump and preserve scroll height. */
  minHeight?: number | string;
  className?: string;
}

function DefaultLazyFallback({ minHeight }: { minHeight?: number | string }) {
  return (
    <div
      className="w-full space-y-3 rounded-xl border border-border bg-surface p-4"
      style={minHeight !== undefined ? { minHeight } : undefined}
    >
      <Skeleton className="h-4 w-44" />
      <Skeleton className="h-3 w-64" />
      <div className="grid grid-cols-1 gap-3 pt-2 sm:grid-cols-3">
        <Skeleton className="h-20 w-full" />
        <Skeleton className="h-20 w-full" />
        <Skeleton className="h-20 w-full" />
      </div>
    </div>
  );
}

/**
 * Scroll-triggered lazy container. Delays mounting its children (and any API queries inside them)
 * until the wrapper nears or enters the viewport, showing a lightweight skeleton placeholder until then.
 */
export function LazySection({
  children,
  fallback,
  minHeight = 180,
  rootMargin = '180px 0px',
  threshold = 0,
  eager = false,
  className,
}: LazySectionProps) {
  const hostRef = React.useRef<HTMLDivElement>(null);
  const visible = useLazyVisible(hostRef, { rootMargin, threshold, eager });

  const content =
    typeof children === 'function'
      ? children({ visible })
      : visible
        ? children
        : (fallback ?? <DefaultLazyFallback minHeight={minHeight} />);

  return (
    <div
      ref={hostRef}
      className={cn(className)}
      style={!visible && minHeight !== undefined ? { minHeight } : undefined}
    >
      {content}
    </div>
  );
}
