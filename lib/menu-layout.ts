import type { ApiMenu, RightMenuGroup } from '@/types';

/**
 * How this app arranges the menu tree Laravel sends. tblmenumaster is not changed: the old web ERP reads the same rows.
 * - Student Academics, Lecturer/Users, Library and PBAS sit under Institute. The menu has three levels only, so their
 *   own sub-menu headings are dropped and the pages are listed directly.
 * - HRMS is not shown. A page People & Competency already has is dropped; any other HRMS page the user may see moves
 *   to HRIT Management (the old appraisal pages to PBAS), so nobody loses a page.
 */
const UNDER_INSTITUTE = ['student academics', 'lecturer/users', 'library', 'pbas'];
const OLD_APPRAISAL = 'performance based appraisal system';
/** Ids for headings a user has no rows for; far above any tblmenumaster id (Enterprise Brain uses 91xxxxx). */
const INSTITUTE_ID = 9200001;
const PEOPLE_ID = 9200002;

type RightMenus = Record<string, RightMenuGroup[]>;

export function arrangeMenus(source: ApiMenu[], sourceRight: RightMenus): { menus: ApiMenu[]; rightMenus: RightMenus } {
  const byId = new Map(source.map((m) => [m.id, { ...m }]));
  const rightMenus: RightMenus = { ...sourceRight };
  const same = (m: ApiMenu, name: string) => m.name.trim().toLowerCase() === name;
  const root = (name: string) => [...byId.values()].find((m) => m.parent_id === null && same(m, name));
  const kids = (id: number) => [...byId.values()].filter((m) => m.parent_id === id).sort((a, b) => a.sort_order - b.sort_order || a.id - b.id);
  const below = (id: number): ApiMenu[] => kids(id).flatMap((m) => [m, ...below(m.id)]);
  const lastOrder = (id: number) => Math.max(0, ...kids(id).map((m) => m.sort_order));
  const add = (id: number, name: string, parent: number | null, order: number): ApiMenu => {
    const row: ApiMenu = { id, parent_id: parent, level: parent === null ? 1 : 2, name, link: null, icon: null, sort_order: order, has_children: true, menu_type: null };
    byId.set(id, row);
    return row;
  };

  const moving = UNDER_INSTITUTE.map(root).filter((m): m is ApiMenu => !!m);
  if (moving.length) {
    const institute = root('institute') ?? add(INSTITUTE_ID, 'Institute', null, Math.min(...moving.map((m) => m.sort_order)));
    moving.forEach((module, position) => {
      const groups = kids(module.id);
      const all = below(module.id);
      const pages = all.filter((m) => m.link);
      all.forEach((m) => byId.delete(m.id));
      pages.forEach((page, i) => byId.set(page.id, { ...page, parent_id: module.id, level: 3, sort_order: i + 1, has_children: false }));
      // first in the Institute row, in their old order
      Object.assign(module, { parent_id: institute.id, level: 2, sort_order: position - moving.length, report_labels: groups.map((g) => g.name) });
      const right = groups.flatMap((g) => rightMenus[String(g.id)] ?? []);
      if (right.length) rightMenus[String(module.id)] = [...(rightMenus[String(module.id)] ?? []), ...right];
    });
  }

  const hrms = root('hrms');
  if (hrms) {
    const groups = kids(hrms.id);
    const all = below(hrms.id);
    const appraisal = new Set(groups.filter((g) => same(g, OLD_APPRAISAL)).flatMap((g) => below(g.id).map((m) => m.id)));
    let people = root('people & competency');
    const covered = new Set(people ? below(people.id).map((m) => m.link).filter(Boolean) : []);
    const extra = all.filter((m) => m.link && !covered.has(m.link));
    all.forEach((m) => byId.delete(m.id));
    byId.delete(hrms.id);

    const pbas = moving.find((m) => same(m, 'pbas'));
    const right = groups
      .flatMap((g) => sourceRight[String(g.id)] ?? [])
      .map((g) => ({ ...g, children: g.children.filter((c) => !c.link || !covered.has(c.link)) }))
      .filter((g) => g.children.length);
    let hrit = people && kids(people.id).find((m) => same(m, 'hrit management'));
    const forHrit = extra.filter((m) => !(pbas && appraisal.has(m.id)));
    if (!hrit && (forHrit.length || right.length)) {
      people ??= add(PEOPLE_ID, 'People & Competency', null, hrms.sort_order);
      hrit = add(hrms.id, 'HRIT Management', people.id, lastOrder(people.id) + 1);
    }
    extra.forEach((page) => {
      const parent = pbas && appraisal.has(page.id) ? pbas : hrit!;
      byId.set(page.id, { ...page, parent_id: parent.id, level: 3, sort_order: lastOrder(parent.id) + 1, has_children: false });
    });
    if (hrit) {
      hrit.report_labels = [hrms.name, ...groups.map((g) => g.name)];
      if (right.length) rightMenus[String(hrit.id)] = [...(rightMenus[String(hrit.id)] ?? []), ...right];
    }
  }

  return { menus: [...byId.values()], rightMenus };
}
