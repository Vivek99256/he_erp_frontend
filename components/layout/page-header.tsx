import * as React from 'react';
export function PageHeader({ title, description, actions }: { title: string; description?: string; actions?: React.ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0"><h1 className="text-[1.625rem] font-bold leading-9 text-navy md:text-[1.875rem]">{title}</h1>{description && <p className="mt-0.5 text-sm text-subtle">{description}</p>}</div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}
