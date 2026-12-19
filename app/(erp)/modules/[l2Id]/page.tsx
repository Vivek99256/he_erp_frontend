import { Suspense } from 'react';
import { ModuleCategoryView } from '@/components/navigation/module-category-view';
import { Skeleton } from '@/components/ui/skeleton';

export default async function ModuleCategoryIndexPage({
  params,
}: {
  params: Promise<{ l2Id: string }>;
}) {
  const { l2Id } = await params;
  const decodedL2Id = decodeURIComponent(l2Id);

  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <Skeleton className="h-20 w-full rounded-card" />
          <Skeleton className="h-12 w-full rounded-card" />
          <Skeleton className="h-64 w-full rounded-card" />
        </div>
      }
    >
      <ModuleCategoryView l2Id={decodedL2Id} categoryKey="operations" />
    </Suspense>
  );
}
