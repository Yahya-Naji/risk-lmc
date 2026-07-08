'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import {
  Home,
  CheckSquare,
  MessageSquare,
  ClipboardList,
  Bot,
  HelpCircle,
  BarChart3,
  Search,
  Users,
  FolderOpen,
  Sun,
  Moon,
  Upload,
  AlertTriangle,
  Wrench,
  DollarSign,
  Building2,
  ShieldAlert,
  GitBranch,
  Activity,
  type LucideIcon,
} from 'lucide-react';
import { useTheme } from '@/components/ThemeProvider';
import NotificationBell from '@/components/NotificationBell';

type Role = 'business-owner' | 'risk-manager' | 'admin' | 'chief-risk-manager' | 'executive';

interface NavItem {
  icon: LucideIcon;
  label: string;
  href: string;
  badge?: number;
}

interface NavSection {
  title: string;
  items: NavItem[];
}

interface SidebarProps {
  role: Role;
  activePage?: string;
}

interface UserData {
  id: string;
  name: string;
  department: string;
  company: string;
  group: string;
  avatar: string;
  role: string;
}

const userEmail: Record<Role, string> = {
  'business-owner': 'sarah.lee@bloomholding.com',
  'risk-manager': 'ahmed.rashid@bloomholding.com',
  'admin': 'omar.khalil@bloomholding.com',
  'chief-risk-manager': 'omar.khalil@bloomholding.com',
  'executive': 'hasan.qazi@bloomholding.com',
};

const roleLabel: Record<string, string> = {
  BUSINESS_OWNER: 'Business Owner',
  RISK_MANAGER: 'Risk Manager',
  CHIEF_RISK_MANAGER: 'Chief Risk Manager',
  EXECUTIVE: 'Executive Board',
  ADMIN: 'Administrator',
};

export default function Sidebar({ role }: SidebarProps) {
  const pathname = usePathname();
  const { theme, toggleTheme } = useTheme();
  const [user, setUser] = useState<UserData | null>(null);
  const [taskCount, setTaskCount] = useState(0);

  useEffect(() => {
    async function loadUser() {
      try {
        const res = await fetch(`/api/users?email=${userEmail[role]}`);
        if (res.ok) {
          const data = await res.json();
          setUser(data);
          if (role === 'business-owner' && data.id) {
            const taskRes = await fetch(`/api/business-owner/tasks?userId=${data.id}`);
            if (taskRes.ok) {
              const tasks = await taskRes.json();
              setTaskCount(tasks.length);
            }
          }
        }
      } catch {
        // Fallback
      }
    }
    loadUser();
  }, [role]);

  const navConfig: Record<Role, NavSection[]> = {
    'business-owner': [
      {
        title: 'MY WORK',
        items: [
          { icon: Home, label: 'My Dashboard', href: '/business-owner/dashboard' },
          { icon: CheckSquare, label: 'My Tasks', href: '/business-owner/tasks', badge: taskCount || undefined },
          { icon: MessageSquare, label: 'Report New Risk', href: '/business-owner/report-risk' },
          { icon: ClipboardList, label: 'My Submitted Risks', href: '/business-owner/submitted-risks' },
        ],
      },
      {
        title: 'COMPLIANCE',
        items: [
          { icon: Wrench, label: 'Calibration Duties', href: '/business-owner/calibration' },
          { icon: Building2, label: 'My Vendors', href: '/business-owner/vendors' },
          { icon: DollarSign, label: 'My Transactions', href: '/business-owner/transactions' },
        ],
      },
      {
        title: 'HELP',
        items: [
          { icon: Bot, label: 'AI Assistant', href: '/business-owner/assistant' },
          { icon: HelpCircle, label: 'Risk Guidelines', href: '/business-owner/guidelines' },
        ],
      },
    ],
    'risk-manager': [
      {
        title: 'OVERVIEW',
        items: [
          { icon: Home, label: 'Dashboard', href: '/risk-manager/dashboard' },
          { icon: ClipboardList, label: 'Risk Registry', href: '/risk-manager/registry' },
          { icon: Search, label: 'Pending Review', href: '/risk-manager/review' },
          { icon: CheckSquare, label: 'Task Review', href: '/risk-manager/tasks' },
        ],
      },
      {
        title: 'COMPLIANCE',
        items: [
          { icon: Activity, label: 'Continuous Monitoring', href: '/risk-manager/continuous-monitoring' },
          { icon: AlertTriangle, label: 'Approval Monitoring', href: '/risk-manager/monitoring' },
          { icon: ShieldAlert, label: 'Vendor Monitoring', href: '/risk-manager/vendor-monitoring' },
          { icon: Wrench, label: 'Calibration', href: '/plant/calibration' },
          { icon: GitBranch, label: 'Flow Analyzer', href: '/plant/calibration/dag' },
        ],
      },
      {
        title: 'ACTIONS',
        items: [
          { icon: MessageSquare, label: 'Report Risk', href: '/business-owner/report-risk' },
          { icon: Bot, label: 'AI Risk Assistant', href: '/risk-manager/assistant' },
        ],
      },
    ],
    'admin': [
      {
        title: 'ADMIN',
        items: [
          { icon: Users, label: 'User Management', href: '/admin/users' },
          { icon: ClipboardList, label: 'Workflows', href: '/admin/workflows' },
          { icon: Upload, label: 'Bulk Import', href: '/admin/import' },
          { icon: ClipboardList, label: 'Form Builder', href: '/admin/form-builder' },
          { icon: FolderOpen, label: 'Repositories', href: '/admin/repositories' },
        ],
      },
      {
        title: 'COMPLIANCE',
        items: [
          { icon: AlertTriangle, label: 'Approval Monitoring', href: '/risk-manager/monitoring' },
          { icon: ShieldAlert, label: 'Vendor Monitoring', href: '/risk-manager/vendor-monitoring' },
          { icon: Wrench, label: 'Calibration', href: '/plant/calibration' },
        ],
      },
    ],
    'chief-risk-manager': [
      {
        title: 'OVERVIEW',
        items: [
          { icon: Home, label: 'Dashboard', href: '/chief-risk-manager/dashboard' },
          { icon: ClipboardList, label: 'Risk Registry', href: '/chief-risk-manager/registry' },
          { icon: Search, label: 'Pending Review', href: '/risk-manager/review' },
        ],
      },
      {
        title: 'COMPLIANCE',
        items: [
          { icon: AlertTriangle, label: 'Approval Monitoring', href: '/risk-manager/monitoring' },
          { icon: ShieldAlert, label: 'Vendor Monitoring', href: '/risk-manager/vendor-monitoring' },
          { icon: Wrench, label: 'Calibration', href: '/plant/calibration' },
        ],
      },
      {
        title: 'TOOLS',
        items: [
          { icon: MessageSquare, label: 'Report Risk', href: '/business-owner/report-risk' },
          { icon: Bot, label: 'AI Risk Assistant', href: '/risk-manager/assistant' },
        ],
      },
    ],
    'executive': [
      {
        title: 'BOARD',
        items: [
          { icon: Home, label: 'Board Dashboard', href: '/executive/dashboard' },
          { icon: BarChart3, label: 'Risk Portfolio', href: '/executive/registry' },
          { icon: MessageSquare, label: 'Report Risk', href: '/business-owner/report-risk' },
        ],
      },
    ],
  };

  const sections = navConfig[role];

  return (
    <aside
      style={{
        width: '240px',
        minWidth: '240px',
        height: '100vh',
        overflowY: 'auto',
        background: 'var(--bg-secondary)',
        borderRight: '1px solid var(--border-color)',
        display: 'flex',
        flexDirection: 'column',
        position: 'sticky',
        top: 0,
        flexShrink: 0,
      }}
    >
      {/* Logo */}
      <Link href="/" style={{ textDecoration: 'none', color: 'inherit' }}>
        <div style={{ padding: '16px 16px 12px', borderBottom: '1px solid var(--border-color)', cursor: 'pointer' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Image
              src={theme === 'dark' ? '/logos/Quanterra-risk-dark.svg' : '/logos/Quanterra-risk-light.svg'}
              alt="Quanterra Risk"
              width={120}
              height={32}
              style={{ height: '28px', width: 'auto' }}
              priority
            />
          </div>
          <div style={{ fontSize: '10px', color: 'var(--text-muted)', marginTop: '6px', paddingLeft: '2px' }}>
            {user?.group || 'Lucky Motor Corporation'}
          </div>
        </div>
      </Link>

      {/* Notification Bell */}
      {user?.id && (
        <div style={{ padding: '6px 14px', borderBottom: '1px solid var(--border-color)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <span style={{ fontSize: '9px', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.1em', fontWeight: 700 }}>Alerts</span>
          <NotificationBell userId={user.id} />
        </div>
      )}

      {/* Department Badge */}
      <div style={{ padding: '10px 14px', borderBottom: '1px solid var(--border-color)' }}>
        <div
          style={{
            padding: '10px 12px',
            borderRadius: '10px',
            background: 'rgba(12,140,135,0.04)',
            border: '1px solid transparent',
            backgroundImage:
              'linear-gradient(var(--bg-secondary), var(--bg-secondary)), linear-gradient(135deg, #0C8C87 0%, #4338CA 100%)',
            backgroundOrigin: 'border-box',
            backgroundClip: 'padding-box, border-box',
          }}
        >
          <div style={{ fontSize: '9px', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '2px' }}>
            YOUR DEPARTMENT
          </div>
          <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <FolderOpen size={14} style={{ opacity: 0.7 }} />
            {user?.department || 'Loading...'}
          </div>
        </div>
      </div>

      {/* Navigation */}
      <nav style={{ flex: 1, padding: '10px 10px' }}>
        {sections.map((section) => (
          <div key={section.title} style={{ marginBottom: '18px' }}>
            <div
              style={{
                fontSize: '9px',
                fontWeight: 700,
                color: 'var(--text-muted)',
                letterSpacing: '0.1em',
                textTransform: 'uppercase',
                padding: '6px 10px 4px',
              }}
            >
              {section.title}
            </div>
            {section.items.map((item) => {
              const isActive = pathname === item.href || pathname?.startsWith(item.href + '/');
              const Icon = item.icon;

              return (
                <Link key={item.href} href={item.href} style={{ textDecoration: 'none' }}>
                  <div
                    className={isActive ? 'nav-active' : ''}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                      padding: '7px 10px',
                      borderRadius: '7px',
                      marginBottom: '1px',
                      cursor: 'pointer',
                      color: isActive ? undefined : 'var(--text-secondary)',
                      fontSize: '12px',
                      fontWeight: isActive ? 600 : 500,
                      transition: 'background 0.15s, color 0.15s',
                      borderLeft: isActive ? undefined : '2px solid transparent',
                    }}
                    onMouseEnter={(e) => {
                      if (!isActive) {
                        (e.currentTarget as HTMLDivElement).style.background = 'var(--bg-card-hover)';
                        (e.currentTarget as HTMLDivElement).style.color = 'var(--text-primary)';
                      }
                    }}
                    onMouseLeave={(e) => {
                      if (!isActive) {
                        (e.currentTarget as HTMLDivElement).style.background = 'transparent';
                        (e.currentTarget as HTMLDivElement).style.color = 'var(--text-secondary)';
                      }
                    }}
                  >
                    <Icon size={14} style={{ flexShrink: 0, opacity: 0.8 }} />
                    <span style={{ flex: 1 }}>{item.label}</span>
                    {item.badge !== undefined && (
                      <span
                        style={{
                          background: 'var(--danger)',
                          color: '#fff',
                          fontSize: '9px',
                          fontWeight: 700,
                          padding: '1px 6px',
                          borderRadius: '9999px',
                          lineHeight: 1.5,
                        }}
                      >
                        {item.badge}
                      </span>
                    )}
                  </div>
                </Link>
              );
            })}
          </div>
        ))}
      </nav>

      {/* Theme Toggle + User Footer */}
      <div style={{ borderTop: '1px solid var(--border-color)' }}>
        <div
          style={{
            padding: '8px 14px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <span style={{ fontSize: '10px', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px', fontWeight: 600 }}>
            {theme === 'dark' ? 'Dark' : 'Light'} Mode
          </span>
          <button
            onClick={toggleTheme}
            style={{
              width: '44px',
              height: '24px',
              borderRadius: '12px',
              border: 'none',
              background: theme === 'dark'
                ? 'linear-gradient(135deg, #34C8C3, #6366F1)'
                : 'linear-gradient(135deg, #f59e0b, #ef4444)',
              cursor: 'pointer',
              position: 'relative',
              transition: 'background 0.3s',
              flexShrink: 0,
            }}
          >
            <div
              style={{
                width: '18px',
                height: '18px',
                borderRadius: '50%',
                background: '#fff',
                position: 'absolute',
                top: '3px',
                left: theme === 'dark' ? '3px' : '23px',
                transition: 'left 0.3s ease',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              {theme === 'dark'
                ? <Moon size={10} style={{ color: '#8b5cf6' }} />
                : <Sun size={10} style={{ color: '#f59e0b' }} />
              }
            </div>
          </button>
        </div>
        <div
          style={{
            padding: '10px 14px',
            borderTop: '1px solid var(--border-color)',
            display: 'flex',
            alignItems: 'center',
            gap: '9px',
          }}
        >
          <div
            style={{
              width: '28px',
              height: '28px',
              borderRadius: '50%',
              background: 'linear-gradient(135deg, #0C8C87 0%, #4338CA 100%)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '10px',
              fontWeight: 700,
              color: '#fff',
              flexShrink: 0,
              letterSpacing: '0.02em',
            }}
          >
            {user?.avatar || '..'}
          </div>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {user?.name || 'Loading...'}
            </div>
            <div style={{ fontSize: '10px', color: 'var(--text-muted)' }}>
              {user?.role ? roleLabel[user.role] || user.role : ''}
            </div>
          </div>
        </div>
      </div>
    </aside>
  );
}
