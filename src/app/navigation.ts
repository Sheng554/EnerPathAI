/**
 * Route + navigation registry (§4, FR-001). Each route is registered once
 * with its owning package; role filters drive menus and direct-route guards.
 */
import type { LucideIcon } from 'lucide-react';
import {
  BarChart3,
  Boxes,
  Building2,
  ClipboardCheck,
  FileText,
  FolderKanban,
  Gauge,
  Handshake,
  Landmark,
  LayoutDashboard,
  Map,
  MapPinned,
  ScrollText,
  Share2,
  ShieldCheck,
  SlidersHorizontal,
  Wallet,
} from 'lucide-react';
import type { Role } from '@/contracts/domain';
import type { TKey } from '@/i18n';

export type PackageId = 'P01' | 'P02' | 'P03' | 'P04' | 'P05';

export interface NavItem {
  key: string;
  labelKey: TKey;
  icon: LucideIcon;
  /** Static path, or project sub-path when projectScoped. */
  path: string;
  projectScoped?: boolean;
  roles: Role[];
  owner: PackageId;
  section: 'workspace' | 'project' | 'account';
}

const BIZ: Role[] = ['BUSINESS', 'APPROVER', 'DEVELOPER'];
const EDITORS: Role[] = ['BUSINESS', 'DEVELOPER'];

export const NAV_ITEMS: NavItem[] = [
  { key: 'overview', labelKey: 'nav.overview', icon: LayoutDashboard, path: '/app', roles: BIZ, owner: 'P01', section: 'workspace' },
  { key: 'projects', labelKey: 'nav.projects', icon: FolderKanban, path: '/app/projects', roles: BIZ, owner: 'P01', section: 'workspace' },
  { key: 'explore', labelKey: 'nav.explore', icon: Map, path: '/app/explore', roles: [...EDITORS, 'APPROVER'], owner: 'P01', section: 'workspace' },
  { key: 'assessment', labelKey: 'nav.assessment', icon: ClipboardCheck, path: 'assessment', projectScoped: true, roles: BIZ, owner: 'P01', section: 'project' },
  { key: 'studio', labelKey: 'nav.studio', icon: Boxes, path: 'studio', projectScoped: true, roles: BIZ, owner: 'P03', section: 'project' },
  { key: 'policy', labelKey: 'nav.policy', icon: ScrollText, path: 'policy', projectScoped: true, roles: EDITORS, owner: 'P02', section: 'project' },
  { key: 'finance', labelKey: 'nav.finance', icon: Wallet, path: 'finance', projectScoped: true, roles: BIZ, owner: 'P02', section: 'project' },
  { key: 'adoption', labelKey: 'nav.adoption', icon: Handshake, path: 'adoption', projectScoped: true, roles: BIZ, owner: 'P04', section: 'project' },
  { key: 'monitor', labelKey: 'nav.monitor', icon: Gauge, path: 'monitor', projectScoped: true, roles: EDITORS, owner: 'P04', section: 'project' },
  { key: 'reports', labelKey: 'nav.reports', icon: FileText, path: 'reports', projectScoped: true, roles: BIZ, owner: 'P04', section: 'project' },
  { key: 'privacy', labelKey: 'nav.privacy', icon: ShieldCheck, path: '/app/privacy', roles: EDITORS, owner: 'P05', section: 'account' },
  // Regional workspace (permission-filtered)
  { key: 'regional', labelKey: 'nav.regional', icon: BarChart3, path: '/regional', roles: ['REGIONAL'], owner: 'P05', section: 'workspace' },
  { key: 'regionalMap', labelKey: 'nav.regionalMap', icon: MapPinned, path: '/regional/map', roles: ['REGIONAL'], owner: 'P05', section: 'workspace' },
  { key: 'interventions', labelKey: 'nav.interventions', icon: SlidersHorizontal, path: '/regional/interventions', roles: ['REGIONAL'], owner: 'P05', section: 'workspace' },
  { key: 'development', labelKey: 'nav.development', icon: Building2, path: '/regional/development', roles: ['REGIONAL', 'DEVELOPER'], owner: 'P05', section: 'workspace' },
  { key: 'explore-regional', labelKey: 'nav.explore', icon: Map, path: '/app/explore', roles: ['REGIONAL'], owner: 'P01', section: 'workspace' },
  // Policy admin
  { key: 'policyAdmin', labelKey: 'nav.policyAdmin', icon: Landmark, path: '/admin/policies', roles: ['POLICY_ADMIN'], owner: 'P02', section: 'workspace' },
  // Stakeholders
  { key: 'shared', labelKey: 'nav.shared', icon: Share2, path: '/shared/DEMO-SHARE-LAND-A', roles: ['LANDLORD', 'PROVIDER', 'FINANCE'], owner: 'P05', section: 'workspace' },
];

export function navForRole(role: Role): NavItem[] {
  return NAV_ITEMS.filter((n) => n.roles.includes(role));
}

export function homeForRole(role: Role): string {
  switch (role) {
    case 'REGIONAL':
      return '/regional';
    case 'POLICY_ADMIN':
      return '/admin/policies';
    case 'LANDLORD':
    case 'PROVIDER':
    case 'FINANCE':
      return '/shared/DEMO-SHARE-LAND-A';
    default:
      return '/app';
  }
}

/** Roles allowed on a route pattern (used by direct-route guards, NFR-021). */
export function rolesForPath(pathname: string): Role[] | null {
  if (pathname === '/app/explore') return [...EDITORS, 'APPROVER', 'REGIONAL'];
  if (pathname.startsWith('/app/projects/')) {
    const sub = pathname.split('/')[4] ?? '';
    const item = NAV_ITEMS.find((n) => n.projectScoped && n.path === sub);
    return item ? item.roles : BIZ;
  }
  const exact = NAV_ITEMS.filter((n) => !n.projectScoped && n.path === pathname);
  if (exact.length) return [...new Set(exact.flatMap((e) => e.roles))];
  if (pathname.startsWith('/app/pick')) return BIZ;
  if (pathname.startsWith('/regional')) return ['REGIONAL', 'DEVELOPER'];
  if (pathname.startsWith('/admin')) return ['POLICY_ADMIN'];
  if (pathname.startsWith('/shared')) return ['LANDLORD', 'PROVIDER', 'FINANCE', 'APPROVER', 'BUSINESS'];
  if (pathname.startsWith('/app')) return BIZ;
  return null;
}
