import { notFound, redirect } from 'next/navigation';
import { menuConfig } from '@/config/navigation';
import { RouteResolver } from './route-resolver';

export default async function ErpPage({ params }: { params: Promise<{ slug: string[] }> }) {
  const { slug } = await params; // Next 15+: params is a Promise
  const [m, s, o] = slug;
  if (slug.length > 3) notFound();
  const id = [m, s, o].filter(Boolean).join('.');
  const item = menuConfig.find((i) => i.id === id);
  if (!item) notFound();
  // /module and /module/submenu land on their first child (URL-based navigation state).
  if (!o) redirect(item.href);
  return <RouteResolver id={id} />;
}
