import { useState, useEffect, memo, type FC } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { LogOut, Menu, X, Moon, Sun, ChevronDown } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import {
  navEntries,
  isNavGroup,
  isNavItemActive,
  type NavBadgeKey,
  type NavEntry,
  type NavGroup,
  type NavItem,
} from '@/config/navigation';
import { usePendingSupportCount } from '@/hooks/useSupport';
import { useAdminPermissions } from '@/hooks/useAdminPermissions';
import servixLogo from '@/assets/servix-logo.png';

const SidebarLogo = memo(() => (
  <div className='flex items-center gap-2 px-4 py-5'>
    <img src={servixLogo} alt='Servix OS' className='h-8 w-8' />
    <span className='font-display text-lg font-bold'>Servix OS</span>
  </div>
));
SidebarLogo.displayName = 'SidebarLogo';

type BadgeCounts = Partial<Record<NavBadgeKey, number>>;

const BADGE_LABELS: Record<NavBadgeKey, string> = {
  supportPending: 'pending support tickets',
};

const CountBadge: FC<{ count: number; label: string }> = ({ count, label }) => (
  <span
    aria-label={`${count} ${label}`}
    className='ml-auto inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-red-500 px-1.5 text-[11px] font-semibold leading-none text-white'
  >
    {count > 99 ? '99+' : count}
  </span>
);

interface NavLinkItemProps {
  item: NavItem;
  active: boolean;
  nested?: boolean;
  badgeCount?: number;
  onNavigate: () => void;
}

const NavLinkItem: FC<NavLinkItemProps> = ({ item, active, nested, badgeCount, onNavigate }) => (
  <Link
    to={item.href}
    onClick={onNavigate}
    aria-current={active ? 'page' : undefined}
    className={`flex items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors ${
      nested ? 'py-2' : 'py-2.5'
    } ${
      active
        ? 'bg-primary/10 text-primary'
        : 'text-muted-foreground hover:bg-muted hover:text-foreground'
    }`}
  >
    <item.icon size={nested ? 16 : 18} />
    {item.label}
    {item.badge && badgeCount ? (
      <CountBadge count={badgeCount} label={BADGE_LABELS[item.badge]} />
    ) : null}
  </Link>
);

interface NavGroupMenuProps {
  group: NavGroup;
  pathname: string;
  open: boolean;
  badgeCounts: BadgeCounts;
  onToggle: () => void;
  onNavigate: () => void;
}

const NavGroupMenu: FC<NavGroupMenuProps> = ({
  group,
  pathname,
  open,
  badgeCounts,
  onToggle,
  onNavigate,
}) => {
  const containsActive = group.items.some((item) => isNavItemActive(item, pathname));
  // A collapsed group carries its items' counts so a new ticket is still visible.
  const groupCount = group.items.reduce(
    (sum, item) => sum + (item.badge ? (badgeCounts[item.badge] ?? 0) : 0),
    0
  );
  const panelId = `nav-group-${group.label.toLowerCase().replace(/\s+/g, '-')}`;

  return (
    <div>
      <button
        type='button'
        onClick={onToggle}
        aria-expanded={open}
        aria-controls={panelId}
        className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors hover:bg-muted hover:text-foreground ${
          containsActive && !open ? 'text-primary' : 'text-muted-foreground'
        }`}
      >
        <group.icon size={18} />
        <span className='flex-1 text-left'>{group.label}</span>
        {!open && groupCount > 0 && (
          <CountBadge count={groupCount} label={`pending items in ${group.label}`} />
        )}
        <ChevronDown
          size={16}
          className={`transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
        />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            id={panelId}
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2, ease: 'easeInOut' }}
            className='overflow-hidden'
          >
            <div className='ml-5 mt-1 space-y-1 border-l border-border pl-2'>
              {group.items.map((item) => (
                <NavLinkItem
                  key={item.href}
                  item={item}
                  active={isNavItemActive(item, pathname)}
                  nested
                  badgeCount={item.badge ? badgeCounts[item.badge] : undefined}
                  onNavigate={onNavigate}
                />
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

const AppSidebar = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const { data: supportPending } = usePendingSupportCount();
  const permissions = useAdminPermissions();
  // Items that need a permission stay hidden until the admin's role confirms it.
  const isVisible = (item: NavItem) => !item.permission || permissions.has(item.permission);
  const visibleEntries = navEntries.flatMap<NavEntry>((entry) => {
    if (!isNavGroup(entry)) return isVisible(entry) ? [entry] : [];
    const items = entry.items.filter(isVisible);
    if (items.length === 0) return [];
    return [items.length === entry.items.length ? entry : { ...entry, items }];
  });
  const badgeCounts: BadgeCounts = { supportPending };
  // Explicit open/closed choices; groups without one default to open when they hold the active route
  const [groupToggles, setGroupToggles] = useState<Record<string, boolean>>({});
  const [dark, setDark] = useState(
    () =>
      typeof window !== 'undefined' &&
      (() => {
        const stored = localStorage.getItem('theme');
        return (
          stored === 'dark' ||
          (!stored && window.matchMedia('(prefers-color-scheme: dark)').matches)
        );
      })()
  );

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    localStorage.setItem('theme', dark ? 'dark' : 'light');
  }, [dark]);

  const toggleTheme = () => {
    setDark((prev) => !prev);
  };

  const closeMobile = () => setMobileOpen(false);

  const resolveGroupOpen = (group: NavGroup, toggles: Record<string, boolean>) =>
    toggles[group.label] ?? group.items.some((item) => isNavItemActive(item, location.pathname));

  const isGroupOpen = (group: NavGroup) => resolveGroupOpen(group, groupToggles);

  const toggleGroup = (group: NavGroup) =>
    setGroupToggles((prev) => ({ ...prev, [group.label]: !resolveGroupOpen(group, prev) }));

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const navContent = (
    <div className='flex h-full flex-col'>
      <SidebarLogo />
      <nav className='flex-1 space-y-1 overflow-y-auto px-3 py-4'>
        {visibleEntries.map((entry) =>
          isNavGroup(entry) ? (
            <NavGroupMenu
              key={entry.label}
              group={entry}
              pathname={location.pathname}
              open={isGroupOpen(entry)}
              badgeCounts={badgeCounts}
              onToggle={() => toggleGroup(entry)}
              onNavigate={closeMobile}
            />
          ) : (
            <NavLinkItem
              key={entry.href}
              item={entry}
              active={isNavItemActive(entry, location.pathname)}
              badgeCount={entry.badge ? badgeCounts[entry.badge] : undefined}
              onNavigate={closeMobile}
            />
          )
        )}
      </nav>
      <div className='space-y-1 border-t border-border px-3 py-4'>
        <button
          onClick={toggleTheme}
          className='flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground'
        >
          {dark ? <Sun size={18} /> : <Moon size={18} />}
          {dark ? 'Light Mode' : 'Dark Mode'}
        </button>
        <button
          onClick={handleLogout}
          className='flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-red-500 transition-colors hover:bg-destructive/10'
        >
          <LogOut size={18} /> Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside className='fixed left-0 top-0 z-40 hidden h-screen w-60 border-r border-border bg-card md:block'>
        {navContent}
      </aside>

      <div className='fixed left-0 right-0 top-0 z-50 flex items-center justify-between border-b border-border bg-card px-4 py-3 md:hidden'>
        <SidebarLogo />
        <button
          onClick={() => setMobileOpen(!mobileOpen)}
          className='rounded-lg p-2 text-foreground'
        >
          {mobileOpen ? <X size={20} /> : <Menu size={20} />}
        </button>
      </div>

      <AnimatePresence>
        {mobileOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className='fixed inset-0 z-50 bg-background/60 backdrop-blur-sm md:hidden'
              onClick={() => setMobileOpen(false)}
            />
            <motion.aside
              initial={{ x: -260 }}
              animate={{ x: 0 }}
              exit={{ x: -260 }}
              transition={{ type: 'spring', damping: 25, stiffness: 250 }}
              className='fixed left-0 top-0 z-50 h-screen w-60 border-r border-border bg-card md:hidden'
            >
              {navContent}
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </>
  );
};

export default AppSidebar;
