import { Link, Outlet, NavLink, useLocation } from 'react-router-dom';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

interface NavItem {
  path: string;
  label: string;
  icon: string;
}

const navItems: NavItem[] = [
  { path: '/admin', label: '대시보드', icon: '📊' },
  { path: '/admin/usage', label: 'adminUsage.title', icon: '📈' },
  { path: '/admin/users', label: '사용자 관리', icon: '👥' },
  { path: '/admin/posts', label: '게시글 관리', icon: '📝' },
  { path: '/admin/comments', label: '댓글 관리', icon: '💬' },
  { path: '/admin/ips', label: 'IP 차단', icon: '🚫' },
  { path: '/admin/files', label: '파일 정리', icon: '📁' },
  { path: '/admin/scheduler', label: '스케줄러', icon: '⏰' },
];

export default function AdminLayout() {
  const [collapsed, setCollapsed] = useState(() => typeof window !== 'undefined' && window.innerWidth < 768);
  const location = useLocation();
  const { t } = useTranslation();
  const homeLabel = t('auth.home_tooltip');

  return (
    <div className="min-h-screen bg-space-gradient">
      <div className="flex">
        {/* 사이드바 */}
        <aside
          className={`${
            collapsed ? 'w-16' : 'w-56'
          } min-h-screen shrink-0 bg-[#1f2336]/80 backdrop-blur-md border-r border-purple-500/20 transition-all duration-300 flex flex-col`}
        >
          {/* 사이드바 헤더 */}
          <div className="p-4 border-b border-purple-500/20 flex items-center justify-between">
            {!collapsed && (
              <h2 className="text-lg font-bold text-purple-300">관리자</h2>
            )}
            <button
              onClick={() => setCollapsed(!collapsed)}
              aria-expanded={!collapsed}
              aria-label={t('adminUsage.menu')}
              className="p-1.5 rounded-lg hover:bg-purple-500/20 text-purple-300 transition-colors text-lg"
            >
              {collapsed ? '▶' : '◀'}
            </button>
          </div>

          {/* 네비게이션 메뉴 */}
          <nav className="flex-1 p-2 space-y-1">
            <Link
              to="/"
              aria-label={homeLabel}
              title={collapsed ? homeLabel : undefined}
              className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-gray-400 hover:bg-purple-500/20 hover:text-purple-300 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-purple-300"
            >
              <span aria-hidden="true" className="flex-shrink-0 text-xl">🏠</span>
              {!collapsed && <span className="text-sm font-medium">{homeLabel}</span>}
            </Link>
            {navItems.map((item) => {
              const label = item.path === '/admin/usage' ? t(item.label) : item.label;
              const isActive = item.path === '/admin'
                ? location.pathname === '/admin'
                : location.pathname.startsWith(item.path) && item.path !== '/admin';

              return (
                <NavLink
                  key={item.path}
                  to={item.path}
                  className={`flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all duration-200 ${
                    isActive
                      ? 'bg-purple-600/40 text-purple-200 border border-purple-400/50'
                      : 'text-gray-400 hover:bg-purple-500/20 hover:text-purple-300'
                  }`}
                  title={collapsed ? label : undefined}
                  aria-label={label}
                >
                  <span className="flex-shrink-0 text-xl">{item.icon}</span>
                  {!collapsed && <span className="text-sm font-medium">{label}</span>}
                </NavLink>
              );
            })}
          </nav>

          {/* 사이드바 푸터 */}
          {!collapsed && (
            <div className="p-4 border-t border-purple-500/20">
              <p className="text-xs text-gray-500 text-center">Admin Panel v1.0</p>
            </div>
          )}
        </aside>

        {/* 메인 콘텐츠 영역 */}
        <main className="min-w-0 flex-1 p-3 sm:p-6 overflow-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
