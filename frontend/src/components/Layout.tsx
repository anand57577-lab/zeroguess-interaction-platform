import { ReactNode, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Bell,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Clock,
  FileCheck2,
  Layers,
  LayoutGrid,
  LogOut,
  Menu,
  MessageSquareWarning,
  PlusCircle,
  Search,
  Sparkles,
  User as UserIcon,
  X,
} from 'lucide-react';
import { apiFetch } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { PendingQuestionSummary } from '../types';
import { Logo } from './ui/Logo';

export interface BreadcrumbItem {
  label: string;
  to?: string;
}

export interface LayoutNotification {
  id: string;
  title: string;
  subtitle: string;
  to: string;
}

interface LayoutProps {
  children: ReactNode;
  pageTitle?: string;
  breadcrumbs?: BreadcrumbItem[];
  headerActions?: ReactNode;
  searchValue?: string;
  onSearchChange?: (value: string) => void;
  searchPlaceholder?: string;
  notifications?: LayoutNotification[];
}

const SIDEBAR_STORAGE_KEY = 'zeroguess_sidebar_collapsed';

export function Layout({
  children,
  pageTitle,
  breadcrumbs,
  headerActions,
  searchValue,
  onSearchChange,
  searchPlaceholder = 'Search requests...',
  notifications: propNotifications,
}: LayoutProps) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();

  const [collapsed, setCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem(SIDEBAR_STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [clientPending, setClientPending] = useState<PendingQuestionSummary[]>([]);
  const [unreadThreads, setUnreadThreads] = useState<
    Array<{
      requestId: string;
      requestTitle: string;
      unreadCount: number;
      latestContent: string;
      senderName: string;
    }>
  >([]);
  const [unreadMessagesTotal, setUnreadMessagesTotal] = useState(0);

  const notifRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  const isEmployee = user?.role === 'EMPLOYEE' || user?.role === 'DEMO_EMPLOYEE';
  const isClient = user?.role === 'CLIENT' || user?.role === 'DEMO_CLIENT';

  useEffect(() => {
    try {
      localStorage.setItem(SIDEBAR_STORAGE_KEY, String(collapsed));
    } catch {
      // ignore storage errors
    }
  }, [collapsed]);

  // Close mobile drawer on route change
  useEffect(() => {
    setMobileOpen(false);
    setNotifOpen(false);
    setProfileMenuOpen(false);
  }, [location.pathname, location.search]);

  // Load real pending clarification questions for clients if notifications prop not provided
  useEffect(() => {
    if (!isClient || propNotifications !== undefined) return;
    let active = true;
    apiFetch<{ questions: PendingQuestionSummary[] }>('/api/questions/pending')
      .then((res) => {
        if (active) setClientPending(res.questions ?? []);
      })
      .catch(() => {
        // Silent fallback — pages still show full status
      });
    return () => {
      active = false;
    };
  }, [isClient, propNotifications, location.pathname]);

  // Load total unread project messages & threads for authenticated users
  useEffect(() => {
    if (!user) return;
    let active = true;

    const fetchUnread = () => {
      apiFetch<{
        unreadCount: number;
        threads?: Array<{
          requestId: string;
          requestTitle: string;
          unreadCount: number;
          latestContent: string;
          senderName: string;
        }>;
      }>('/api/messages/unread/count')
        .then((res) => {
          if (!active) return;
          setUnreadMessagesTotal(res.unreadCount ?? 0);
          setUnreadThreads(res.threads ?? []);
        })
        .catch(() => {
          // Silent fallback
        });
    };

    fetchUnread();
    const intervalId = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        fetchUnread();
      }
    }, 15000);

    return () => {
      active = false;
      window.clearInterval(intervalId);
    };
  }, [user, location.pathname]);

  // Outside click / Escape for popovers
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setNotifOpen(false);
        setProfileMenuOpen(false);
        setMobileOpen(false);
      }
    }
    function onPointerDown(e: PointerEvent) {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileMenuOpen(false);
      }
    }
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('pointerdown', onPointerDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('pointerdown', onPointerDown);
    };
  }, []);

  function handleLogout() {
    logout();
    navigate('/');
  }

  const messageNotifications: LayoutNotification[] = unreadThreads.map((t) => ({
    id: `unread-msg-${t.requestId}`,
    title: `${t.requestTitle} (${t.unreadCount} unread)`,
    subtitle: `${t.senderName}: ${t.latestContent}`,
    to: isEmployee
      ? `/employee/requests/${t.requestId}#employee-communication`
      : `/client/requests/${t.requestId}#client-communication`,
  }));

  const derivedNotifications: LayoutNotification[] =
    propNotifications !== undefined
      ? propNotifications
      : isClient
      ? [
          ...clientPending.map((q) => ({
            id: q.id,
            title: q.request.title,
            subtitle: q.question,
            to: `/client/requests/${q.request.id}`,
          })),
          ...messageNotifications,
        ]
      : messageNotifications;

  const showNotificationBell = true;

  const currentViewParam = searchParams.get('view');
  const currentStatusParam = searchParams.get('status');
  const currentNewParam = searchParams.get('new');

  interface SidebarNavItem {
    label: string;
    to: string;
    icon: typeof LayoutGrid;
    active: boolean;
    badge?: number;
  }

  const clientNavItems: SidebarNavItem[] = [
    {
      label: 'All Requests',
      to: '/client',
      icon: LayoutGrid,
      active:
        location.pathname === '/client' &&
        !currentViewParam &&
        currentNewParam !== '1',
    },
    {
      label: 'Awaiting Response',
      to: '/client?view=awaiting',
      icon: MessageSquareWarning,
      active: location.pathname === '/client' && currentViewParam === 'awaiting',
      badge: clientPending.length > 0 ? clientPending.length : undefined,
    },
    {
      label: 'Approved Briefs',
      to: '/client?view=approved',
      icon: FileCheck2,
      active: location.pathname === '/client' && currentViewParam === 'approved',
    },
    {
      label: 'New Request',
      to: '/client?new=1',
      icon: PlusCircle,
      active: location.pathname === '/client' && currentNewParam === '1',
    },
  ];

  const employeeNavItems: SidebarNavItem[] = [
    {
      label: 'All Requests',
      to: '/employee',
      icon: Layers,
      active:
        location.pathname === '/employee' &&
        !currentStatusParam &&
        !currentViewParam,
    },
    {
      label: 'Under Review',
      to: '/employee?status=UNDER_REVIEW',
      icon: ClipboardCheck,
      active: location.pathname === '/employee' && currentStatusParam === 'UNDER_REVIEW',
    },
    {
      label: 'Awaiting Client',
      to: '/employee?status=AWAITING_CLIENT',
      icon: Clock,
      active: location.pathname === '/employee' && currentStatusParam === 'AWAITING_CLIENT',
    },
    {
      label: 'Needs Re-analysis',
      to: '/employee?view=reanalyze',
      icon: Sparkles,
      active: location.pathname === '/employee' && currentViewParam === 'reanalyze',
    },
    {
      label: 'Approved Briefs',
      to: '/employee?status=APPROVED',
      icon: CheckCircle2,
      active: location.pathname === '/employee' && currentStatusParam === 'APPROVED',
    },
  ];

  const navItems = isEmployee ? employeeNavItems : clientNavItems;

  const roleLabel =
    user?.role === 'EMPLOYEE'
      ? 'Project Manager'
      : user?.role === 'DEMO_EMPLOYEE'
      ? 'Demo PM'
      : user?.role === 'DEMO_CLIENT'
      ? 'Demo Client'
      : 'Client';

  const initials = (user?.name || 'ZG')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('');

  const homePath = isEmployee ? '/employee' : '/client';

  function renderSidebarContent(isMobileDrawer = false) {
    const isCompact = collapsed && !isMobileDrawer;

    return (
      <div className="flex h-full flex-col bg-[#0D1220] text-[#F8FAFC] border-r border-white/[0.08]">
        {/* Brand Row */}
        <div
          className={`flex h-16 items-center border-b border-white/[0.08] px-4 ${
            isCompact ? 'justify-center' : 'justify-between'
          }`}
        >
          <Link to={homePath} className="focus-visible:rounded-lg">
            <Logo collapsed={isCompact} />
          </Link>
          {isMobileDrawer ? (
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="rounded-lg p-1.5 text-[#94A3B8] hover:bg-white/[0.06] hover:text-[#F8FAFC] transition cursor-pointer"
              aria-label="Close navigation menu"
            >
              <X className="h-5 w-5" />
            </button>
          ) : (
            !isCompact && (
              <button
                type="button"
                onClick={() => setCollapsed(true)}
                className="rounded-lg p-1.5 text-[#94A3B8] hover:bg-white/[0.06] hover:text-[#F8FAFC] transition cursor-pointer"
                aria-label="Collapse sidebar"
                title="Collapse sidebar"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
            )
          )}
        </div>

        {/* Expand button when collapsed */}
        {isCompact && (
          <div className="flex justify-center pt-3">
            <button
              type="button"
              onClick={() => setCollapsed(false)}
              className="rounded-lg p-1.5 text-[#94A3B8] hover:bg-white/[0.06] hover:text-[#F8FAFC] transition cursor-pointer"
              aria-label="Expand sidebar"
              title="Expand sidebar"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Navigation Links */}
        <nav aria-label="Workspace" className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {!isCompact && (
            <p className="px-2.5 pb-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#64748B]">
              {isEmployee ? 'Operations' : 'Workspace'}
            </p>
          )}
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.to}
                to={item.to}
                title={isCompact ? item.label : undefined}
                aria-current={item.active ? 'page' : undefined}
                className={`group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-medium transition-all duration-150 ${
                  isCompact ? 'justify-center px-2' : ''
                } ${
                  item.active
                    ? 'bg-[#161F33] text-[#F8FAFC] shadow-xs border border-white/10'
                    : 'text-[#94A3B8] hover:bg-white/[0.04] hover:text-[#F8FAFC] border border-transparent'
                }`}
              >
                {item.active && (
                  <span
                    className="absolute left-0 top-2 bottom-2 w-[3px] rounded-r-full bg-gradient-to-b from-[#8B5CF6] to-[#22D3EE]"
                    aria-hidden="true"
                  />
                )}
                <Icon
                  className={`h-4 w-4 shrink-0 transition-colors ${
                    item.active
                      ? 'text-[#22D3EE]'
                      : 'text-[#94A3B8] group-hover:text-[#F8FAFC]'
                  }`}
                />
                {!isCompact && <span className="flex-1 truncate">{item.label}</span>}
                {!isCompact && item.badge ? (
                  <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-amber-500/15 border border-amber-500/30 px-1.5 text-[11px] font-semibold text-amber-300 tabular-nums">
                    {item.badge}
                  </span>
                ) : null}
              </Link>
            );
          })}
        </nav>

        {/* User Profile & Logout */}
        {user && (
          <div className="border-t border-white/[0.08] p-3 space-y-2">
            <div
              className={`flex items-center gap-2.5 rounded-xl bg-[#111827] border border-white/[0.06] p-2.5 ${
                isCompact ? 'justify-center p-2' : ''
              }`}
            >
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-[#8B5CF6]/25 to-[#22D3EE]/25 border border-white/10 text-xs font-bold text-[#F8FAFC]">
                {initials || 'ZG'}
              </span>
              {!isCompact && (
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-semibold text-[#F8FAFC]">{user.name}</p>
                  <p className="truncate text-[11px] text-[#94A3B8]">{roleLabel}</p>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={handleLogout}
              title={isCompact ? 'Sign out' : undefined}
              className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-[#94A3B8] hover:bg-white/[0.05] hover:text-[#F8FAFC] transition cursor-pointer ${
                isCompact ? 'justify-center px-2' : ''
              }`}
            >
              <LogOut className="h-4 w-4 shrink-0" />
              {!isCompact && <span>Sign out</span>}
            </button>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#080B16] text-[#F8FAFC] flex print:block print:bg-white print:text-[#1E293B]">
      <a
        href="#main-content"
        className="visually-hidden fixed left-4 top-4 z-50 rounded-lg bg-[#8B5CF6] px-4 py-2 text-xs font-semibold text-white shadow-lg"
      >
        Skip to main content
      </a>

      {/* Desktop Fixed Collapsible Sidebar */}
      {user && (
        <aside
          aria-label="Sidebar"
          className={`no-print hidden lg:block shrink-0 transition-[width] duration-200 ease-out ${
            collapsed ? 'w-[74px]' : 'w-[248px]'
          }`}
        >
          <div
            className={`fixed inset-y-0 left-0 z-30 transition-[width] duration-200 ease-out ${
              collapsed ? 'w-[74px]' : 'w-[248px]'
            }`}
          >
            {renderSidebarContent(false)}
          </div>
        </aside>
      )}

      {/* Mobile Navigation Drawer */}
      {user && mobileOpen && (
        <div
          className="no-print fixed inset-0 z-50 lg:hidden flex"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation"
        >
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10 w-[264px] max-w-[82vw] h-full shadow-2xl">
            {renderSidebarContent(true)}
          </div>
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Clean Top Navigation Bar */}
        <header className="no-print sticky top-0 z-20 h-16 border-b border-white/[0.08] bg-[#080B16]/90 backdrop-blur-md">
          <div className="mx-auto flex h-full max-w-[1380px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
            <div className="flex items-center gap-3 min-w-0">
              {user ? (
                <button
                  type="button"
                  onClick={() => setMobileOpen(true)}
                  className="lg:hidden rounded-lg border border-white/10 bg-[#111827] p-2 text-[#94A3B8] hover:text-[#F8FAFC] transition cursor-pointer"
                  aria-label="Open navigation menu"
                  aria-expanded={mobileOpen}
                >
                  <Menu className="h-4 w-4" />
                </button>
              ) : (
                <Link to="/">
                  <Logo />
                </Link>
              )}

              {/* Breadcrumbs / Page Title */}
              <div className="min-w-0">
                {breadcrumbs && breadcrumbs.length > 0 ? (
                  <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-[#94A3B8]">
                    {breadcrumbs.map((crumb, idx) => (
                      <span key={idx} className="flex items-center gap-1.5 min-w-0">
                        {idx > 0 && <span className="text-[#475569]">/</span>}
                        {crumb.to ? (
                          <Link
                            to={crumb.to}
                            className="hover:text-[#F8FAFC] transition truncate"
                          >
                            {crumb.label}
                          </Link>
                        ) : (
                          <span className="font-medium text-[#F8FAFC] truncate">
                            {crumb.label}
                          </span>
                        )}
                      </span>
                    ))}
                  </nav>
                ) : (
                  pageTitle && (
                    <span className="font-display text-sm font-semibold text-[#F8FAFC] truncate block">
                      {pageTitle}
                    </span>
                  )
                )}
              </div>
            </div>

            {/* Right Controls: Search, Page Actions, Notifications, Profile */}
            <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
              {onSearchChange && (
                <search className="hidden md:block">
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#64748B]" />
                    <input
                      type="search"
                      value={searchValue ?? ''}
                      onChange={(e) => onSearchChange(e.target.value)}
                      placeholder={searchPlaceholder}
                      aria-label={searchPlaceholder}
                      className="h-9 w-56 lg:w-64 rounded-lg border border-white/10 bg-[#111827] pl-8 pr-3 text-xs text-[#F8FAFC] placeholder-[#64748B] focus:border-[#8B5CF6] focus:outline-none transition"
                    />
                  </div>
                </search>
              )}

              {headerActions}

              {/* Real Notification Area (only when supported) */}
              {user && showNotificationBell && (
                <div className="relative" ref={notifRef}>
                  <button
                    type="button"
                    onClick={() => setNotifOpen((v) => !v)}
                    aria-expanded={notifOpen}
                    aria-label={`Notifications (${derivedNotifications.length})`}
                    className="relative flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-[#111827] text-[#94A3B8] hover:border-white/20 hover:text-[#F8FAFC] transition cursor-pointer"
                  >
                    <Bell className="h-4 w-4" />
                    {(derivedNotifications.length > 0 || unreadMessagesTotal > 0) && (
                      <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#8B5CF6] px-1 text-[10px] font-bold text-white tabular-nums">
                        {derivedNotifications.length > 0
                          ? derivedNotifications.length
                          : unreadMessagesTotal}
                      </span>
                    )}
                  </button>

                  {notifOpen && (
                    <div className="absolute right-0 mt-2 w-80 rounded-xl border border-white/10 bg-[#111827] p-2 shadow-2xl z-40">
                      <div className="flex items-center justify-between px-2.5 py-2 border-b border-white/[0.06]">
                        <span className="text-xs font-semibold text-[#F8FAFC]">
                          {isClient ? 'Pending Clarifications' : 'Needs Attention'}
                        </span>
                        <span className="text-[11px] text-[#94A3B8] tabular-nums">
                          {derivedNotifications.length}
                        </span>
                      </div>
                      {derivedNotifications.length === 0 ? (
                        <p className="px-3 py-5 text-center text-xs text-[#94A3B8]">
                          All caught up — no pending items right now.
                        </p>
                      ) : (
                        <ul className="mt-1 max-h-64 overflow-y-auto divide-y divide-white/[0.05]">
                          {derivedNotifications.map((n) => (
                            <li key={n.id}>
                              <Link
                                to={n.to}
                                onClick={() => setNotifOpen(false)}
                                className="block rounded-lg px-2.5 py-2.5 hover:bg-white/[0.04] transition"
                              >
                                <p className="text-xs font-semibold text-[#F8FAFC] truncate">
                                  {n.title}
                                </p>
                                <p className="mt-0.5 text-[11px] text-[#94A3B8] line-clamp-2">
                                  {n.subtitle}
                                </p>
                              </Link>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* User Profile Menu */}
              {user && (
                <div className="relative" ref={profileRef}>
                  <button
                    type="button"
                    onClick={() => setProfileMenuOpen((v) => !v)}
                    aria-expanded={profileMenuOpen}
                    aria-label="Account menu"
                    className="flex items-center gap-2 rounded-lg border border-white/10 bg-[#111827] px-2.5 py-1.5 text-xs hover:border-white/20 transition cursor-pointer"
                  >
                    <span className="flex h-6 w-6 items-center justify-center rounded-md bg-gradient-to-br from-[#8B5CF6]/30 to-[#22D3EE]/30 text-[11px] font-bold text-[#F8FAFC]">
                      {initials || <UserIcon className="h-3.5 w-3.5" />}
                    </span>
                    <span className="hidden sm:inline font-medium text-[#F8FAFC] max-w-[120px] truncate">
                      {user.name}
                    </span>
                  </button>

                  {profileMenuOpen && (
                    <div className="absolute right-0 mt-2 w-60 rounded-xl border border-white/10 bg-[#111827] p-2 shadow-2xl z-40">
                      <div className="px-3 py-2 border-b border-white/[0.06]">
                        <p className="text-xs font-semibold text-[#F8FAFC] truncate">{user.name}</p>
                        <p className="text-[11px] text-[#94A3B8] truncate">{user.email}</p>
                        <span className="mt-1.5 inline-flex items-center rounded-full border border-[#8B5CF6]/30 bg-[#8B5CF6]/15 px-2 py-0.5 text-[10px] font-semibold text-[#C4B5FD]">
                          {roleLabel}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={handleLogout}
                        className="mt-1 flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-[#94A3B8] hover:bg-white/[0.05] hover:text-[#F8FAFC] transition cursor-pointer"
                      >
                        <LogOut className="h-3.5 w-3.5" />
                        Sign out
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Main Content */}
        <main
          id="main-content"
          tabIndex={-1}
          className="flex-1 mx-auto w-full max-w-[1380px] px-4 py-6 sm:px-6 lg:px-8 zg-page-enter print:max-w-none print:p-0"
        >
          {children}
        </main>
      </div>
    </div>
  );
}
