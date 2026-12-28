import {
  LayoutDashboard,
  Users,
  Building2,
  CreditCard,
  BarChart3,
  ClipboardList,
  FileBarChart2,
  Brain,
  Shield,
  LifeBuoy,
  Hourglass,
  UserRound,
  LineChart,
  Settings2,
  ShieldCheck,
  Gift,
  SlidersHorizontal,
  UserPen,
  ToggleRight,
  type LucideIcon,
} from 'lucide-react';
import { ADMIN_PERMISSIONS } from '@/types/roles';

/** Live counts the sidebar can show beside a menu item. */
export type NavBadgeKey = 'supportPending' | 'profileChangesPending';

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  badge?: NavBadgeKey;
  /** Shown only to admins whose role has this permission. */
  permission?: string;
}

export interface NavGroup {
  label: string;
  icon: LucideIcon;
  items: NavItem[];
}

export type NavEntry = NavItem | NavGroup;

export const isNavGroup = (entry: NavEntry): entry is NavGroup => 'items' in entry;

export const isNavItemActive = (item: NavItem, pathname: string): boolean =>
  pathname === item.href || pathname.startsWith(item.href + '/');

export const navEntries: NavEntry[] = [
  { label: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
  {
    label: 'Customers',
    icon: UserRound,
    items: [
      { label: 'Users',         href: '/users',         icon: Users },
      { label: 'Businesses',    href: '/businesses',    icon: Building2 },
      {
        label: 'Profile Changes',
        href: '/profile-changes',
        icon: UserPen,
        badge: 'profileChangesPending',
        permission: ADMIN_PERMISSIONS.BUSINESSES_VIEW,
      },
      { label: 'Subscriptions', href: '/subscriptions', icon: CreditCard },
      { label: 'Referrals',     href: '/referrals',     icon: Gift },
      { label: 'Waitlist',      href: '/waitlist',      icon: Hourglass },
    ],
  },
  {
    label: 'Insights',
    icon: LineChart,
    items: [
      { label: 'Analytics',      href: '/analytics',      icon: BarChart3 },
      { label: 'Reports',        href: '/reports',        icon: FileBarChart2 },
      { label: 'Activity Logs',  href: '/activity-logs',  icon: ClipboardList },
      { label: 'AI Consumption', href: '/ai-consumption', icon: Brain },
    ],
  },
  {
    label: 'Administration',
    icon: Settings2,
    items: [
      { label: 'Roles & Permissions', href: '/roles',   icon: Shield },
      { label: 'Support',             href: '/support', icon: LifeBuoy, badge: 'supportPending' },
      { label: 'My Profile',          href: '/profile', icon: UserRound },
      { label: 'Security',            href: '/security', icon: ShieldCheck },
      { label: 'Platform Settings',   href: '/settings', icon: SlidersHorizontal, permission: ADMIN_PERMISSIONS.SETTINGS_VIEW },
      { label: 'App Modules',         href: '/app-modules', icon: ToggleRight, permission: ADMIN_PERMISSIONS.MODULES_VIEW },
    ],
  },
];
