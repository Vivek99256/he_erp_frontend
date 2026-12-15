import Link from 'next/link';
import { SearchX } from 'lucide-react';

export default function NotFound() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 p-8 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary-soft text-text-secondary">
        <SearchX className="h-6 w-6" aria-hidden />
      </div>
      <h1 className="text-xl font-semibold text-foreground">Page not found</h1>
      <p className="max-w-md text-sm text-text-secondary">The page you are looking for does not exist or has moved.</p>
      <Link
        href="/overview/dashboard/executive"
        className="inline-flex h-10 items-center rounded-control bg-primary px-4 text-sm font-medium text-primary-foreground transition hover:opacity-90"
      >
        Go to dashboard
      </Link>
    </div>
  );
}
