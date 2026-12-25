import { notFound, redirect } from 'next/navigation';
import { menuConfig } from '@/config/navigation';
import { RouteResolver } from './route-resolver';
import { LiveMenuPage } from './live-menu-page';
import { AccountToolPage } from './account-tool-page';

export default async function ErpPage({ params }: { params: Promise<{ slug: string[] }> }) {
  const { slug } = await params; // Next 15+: params is a Promise
  const [m, s, o] = slug;
  // /m/<id> = a page from the API menu (live mode).
  if (m === 'm' && slug.length === 2 && /^\d+$/.test(s)) return <LiveMenuPage id={s} />;
  // /account/<tool> = tools of the account menu (language, mobile menu, dashboard, ERP status, ...)
  if (m === 'account' && slug.length === 2) return <AccountToolPage tool={s} />;
  if (slug.length > 3) notFound();
  const id = [m, s, o].filter(Boolean).join('.');
  const item = menuConfig.find((i) => i.id === id);
  if (!item) notFound();
  // /module and /module/submenu land on their first child (URL-based navigation state).
  if (!o) redirect(item.href);
  return <RouteResolver id={id} />;
}
