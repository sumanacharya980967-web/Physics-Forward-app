import React, { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { useTheme } from '../../context/ThemeContext';
import {
  Atom,
  Globe,
  ShieldCheck,
  Bell,
  User as UserIcon,
  LogOut,
  ChevronDown,
  BookOpen,
  GraduationCap,
  CheckCircle2,
  Menu,
  X,
  Smartphone,
  Zap,
  Phone,
  Radio,
  Clock,
  Sun,
  Moon,
  Search
} from 'lucide-react';
import { AppNotification, AppSettings, CmsNavItem, UserRole } from '../../types';

export type AppView = 'website' | 'student_dashboard' | 'mobile_app' | 'teacher_panel' | 'admin_panel' | 'physics_tools';

interface HeaderProps {
  activeView: AppView;
  onViewChange: (view: AppView) => void;
  onNavigatePath?: (target: string) => void;
  currentPath?: string;
  onOpenAuthModal: () => void;
  onOpenSearch?: () => void;
  onMarkNotificationRead?: (id: string) => void;
  onOpenDashboardSection?: (section: string) => void;
  settings?: AppSettings;
  notifications?: AppNotification[];
}

function isSafeNavTarget(target?: string): boolean {
  if (!target) return false;
  const trimmed = target.trim();
  return trimmed.startsWith('/') || trimmed.startsWith('#') || /^https?:\/\//i.test(trimmed);
}

export const Header: React.FC<HeaderProps> = ({
  activeView,
  onViewChange,
  onNavigatePath,
  currentPath = '/',
  onOpenAuthModal,
  onOpenSearch,
  onMarkNotificationRead,
  onOpenDashboardSection,
  settings,
  notifications = []
}) => {
  const { user, isAuthenticated, role, logout, switchRole, isAdminRole } = useAuth();
  const { language, languages, setLanguage, t, tKey } = useLanguage();
  const { resolvedTheme, toggleTheme } = useTheme();
  const [showRoleDropdown, setShowRoleDropdown] = useState(false);
  const [showUserDropdown, setShowUserDropdown] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showNotificationPopover, setShowNotificationPopover] = useState(false);
  const [openDropdownId, setOpenDropdownId] = useState<string | null>(null);

  const roleLabels: Record<UserRole, { en: string; bn: string; color: string }> = {
    student: { en: 'Student', bn: 'শিক্ষার্থী', color: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300' },
    teacher: { en: 'Faculty/Teacher', bn: 'শিক্ষক', color: 'bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300' },
    super_admin: { en: 'Super Admin', bn: 'সুপার অ্যাডমিন', color: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300' },
    admin: { en: 'Admin', bn: 'অ্যাডমিন', color: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300' },
    academic_admin: { en: 'Academic Admin', bn: 'একাডেমিক অ্যাডমিন', color: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-900/40 dark:text-indigo-300' },
    finance_admin: { en: 'Finance Admin', bn: 'অর্থ প্রশাসক', color: 'bg-purple-100 text-purple-800 dark:bg-purple-900/40 dark:text-purple-300' },
    content_manager: { en: 'Content Manager', bn: 'কনটেন্ট ম্যানেজার', color: 'bg-cyan-100 text-cyan-800 dark:bg-cyan-900/40 dark:text-cyan-300' },
    support_staff: { en: 'Support Staff', bn: 'সহায়তা কর্মী', color: 'bg-neutral-200 text-neutral-800 dark:bg-neutral-700 dark:text-neutral-200' }
  };

  const brandName = settings?.brandName || 'PHYSICS FORWARD';
  const brandParts = brandName.split(' ');
  const brandFirst = brandParts[0] || 'PHYSICS';
  const brandRest = brandParts.slice(1).join(' ') || 'FORWARD';
  const unreadCount = notifications.filter(n => !n.read).length;

  const handleNavClick = (view: AppView) => {
    onViewChange(view);
    setMobileMenuOpen(false);
    setOpenDropdownId(null);
  };

  const navItems: CmsNavItem[] = (settings?.websiteCms?.navigationMenu || [])
    .filter(item => item.visible !== false && isSafeNavTarget(item.target))
    .sort((a, b) => (a.order || 0) - (b.order || 0));

  const handleCmsNavTarget = (item: CmsNavItem) => {
    setMobileMenuOpen(false);
    setOpenDropdownId(null);
    if (!isSafeNavTarget(item.target)) return;
    if (/^https?:\/\//i.test(item.target)) {
      if (item.openInNewTab) {
        const a = document.createElement('a');
        a.href = item.target;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        a.click();
      } else {
        window.location.assign(item.target);
      }
      return;
    }
    if (onNavigatePath) {
      onNavigatePath(item.target);
    } else {
      handleNavClick('website');
    }
  };

  const currentRoleInfo = roleLabels[role] || roleLabels.student;

  return (
    <header className="sticky top-0 z-40 bg-white/95 dark:bg-neutral-950/95 backdrop-blur-md border-b border-neutral-200 dark:border-neutral-800 transition-colors">
      {/* 1. TOP ANNOUNCEMENT & HELPLINE BAR */}
      <div className="bg-[#111111] text-white py-1.5 px-3 sm:px-6 text-xs border-b border-neutral-800">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-2 sm:gap-4">
          <div className="flex items-center gap-2 overflow-hidden min-w-0">
            <span className="bg-[#FF9933] text-black font-extrabold text-[10px] uppercase px-2 py-0.5 rounded shrink-0">
              {t('বিজ্ঞপ্তি', 'Notice')}
            </span>
            <p className="truncate text-neutral-200 text-[11px] sm:text-xs">
              {t(
                settings?.noticeBn || 'পশ্চিমবঙ্গ মধ্যশিক্ষা ও উচ্চমাধ্যমিকের পদার্থবিজ্ঞান লাইভ ব্যাচ ২০২৬ শুরু হয়েছে!',
                settings?.noticeEn || 'West Bengal Board & HS Physics Live Batches 2026 are now active!'
              )}
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0 text-[11px] sm:text-xs">
            <a
              href={`tel:${settings?.contactPhone || '8972263462'}`}
              className="text-[#FF9933] font-bold hover:underline flex items-center gap-1"
            >
              <Phone className="w-3 h-3" />
              <span>{settings?.contactPhone || '8972263462'}</span>
            </a>
            <span className="hidden md:inline text-neutral-600">|</span>
            <a
              href={`mailto:${settings?.contactEmail || 'suman.acharya.980967@outlook.com'}`}
              className="hidden md:inline text-neutral-300 hover:text-[#FF9933] transition-colors"
            >
              {settings?.contactEmail || 'suman.acharya.980967@outlook.com'}
            </a>
          </div>
        </div>
      </div>

      {/* 2. MAIN NAVBAR */}
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between gap-2 sm:gap-4">
        {/* Brand Logo & Name */}
        <div
          className="flex items-center gap-2 sm:gap-3 cursor-pointer shrink-0"
          onClick={() => handleNavClick('website')}
        >
          {settings?.brandLogo ? (
            <img
              src={settings.brandLogo}
              alt={brandName}
              className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl object-cover border border-neutral-200 dark:border-neutral-700 shrink-0"
            />
          ) : (
            <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-tr from-[#FF9933] to-[#ffaa55] flex items-center justify-center text-white shadow-md shadow-orange-500/20 shrink-0">
              <Atom className="w-5 h-5 sm:w-6 sm:h-6 animate-[spin_12s_linear_infinite] motion-reduce:animate-none" />
            </div>
          )}
          <div>
            <div className="flex items-center gap-1">
              <span className="font-black text-base sm:text-lg lg:text-xl tracking-tight text-[#111111] dark:text-white whitespace-nowrap">
                {brandFirst} <span className="text-[#FF9933]">{brandRest}</span>
              </span>
            </div>
            <p className="text-[10px] sm:text-[11px] font-medium text-neutral-500 dark:text-neutral-400 hidden sm:block whitespace-nowrap">
              {t(
                settings?.taglineBn || 'পদার্থবিজ্ঞান বোঝো, এগিয়ে চলো।',
                settings?.tagline || 'Understand Physics. Move Forward.'
              )}
            </p>
          </div>
        </div>

        {/* Desktop Navigation Links */}
        <nav className="hidden lg:flex items-center bg-neutral-100 dark:bg-neutral-900 p-1 rounded-xl border border-neutral-200 dark:border-neutral-800 text-xs font-semibold">
          <button
            onClick={() => handleNavClick('website')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-all whitespace-nowrap ${
              activeView === 'website'
                ? 'bg-white dark:bg-neutral-800 text-black dark:text-white shadow-xs font-bold'
                : 'text-neutral-600 dark:text-neutral-300 hover:text-black dark:hover:text-white'
            }`}
          >
            <Globe className="w-3.5 h-3.5 text-[#FF9933]" />
            <span>{tKey('navigation.home')}</span>
          </button>

          <button
            onClick={() => handleNavClick('student_dashboard')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-all whitespace-nowrap ${
              activeView === 'student_dashboard'
                ? 'bg-white dark:bg-neutral-800 text-black dark:text-white shadow-xs font-bold'
                : 'text-neutral-600 dark:text-neutral-300 hover:text-black dark:hover:text-white'
            }`}
          >
            <GraduationCap className="w-3.5 h-3.5 text-[#FF9933]" />
            <span>{tKey('navigation.student_portal')}</span>
          </button>

          <button
            onClick={() => handleNavClick('physics_tools')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-all whitespace-nowrap ${
              activeView === 'physics_tools'
                ? 'bg-white dark:bg-neutral-800 text-black dark:text-white shadow-xs font-bold'
                : 'text-neutral-600 dark:text-neutral-300 hover:text-black dark:hover:text-white'
            }`}
          >
            <Zap className="w-3.5 h-3.5 text-[#FF9933]" />
            <span>{tKey('navigation.physics_tools')}</span>
          </button>

          <button
            onClick={() => handleNavClick('mobile_app')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-all whitespace-nowrap ${
              activeView === 'mobile_app'
                ? 'bg-white dark:bg-neutral-800 text-black dark:text-white shadow-xs font-bold'
                : 'text-neutral-600 dark:text-neutral-300 hover:text-black dark:hover:text-white'
            }`}
          >
            <Smartphone className="w-3.5 h-3.5 text-[#FF9933]" />
            <span>{tKey('navigation.student_app')}</span>
          </button>

          <button
            onClick={async () => {
              if (role === 'student') await switchRole('teacher');
              handleNavClick('teacher_panel');
            }}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-all whitespace-nowrap ${
              activeView === 'teacher_panel'
                ? 'bg-blue-600 text-white shadow-xs font-bold'
                : 'text-neutral-600 dark:text-neutral-300 hover:text-black dark:hover:text-white'
            }`}
          >
            <Radio className="w-3.5 h-3.5 text-blue-400" />
            <span>{tKey('navigation.teacher_panel')}</span>
          </button>

          <button
            onClick={async () => {
              if (!isAdminRole(role)) await switchRole('super_admin');
              handleNavClick('admin_panel');
            }}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-all whitespace-nowrap ${
              activeView === 'admin_panel'
                ? 'bg-[#111111] dark:bg-[#FF9933] text-white dark:text-black shadow-xs font-bold'
                : 'text-neutral-600 dark:text-neutral-300 hover:text-black dark:hover:text-white'
            }`}
          >
            <ShieldCheck className={`w-3.5 h-3.5 ${activeView === 'admin_panel' ? 'dark:text-black text-[#FF9933]' : 'text-[#FF9933]'}`} />
            <span>{tKey('navigation.admin')}</span>
          </button>
        </nav>

        {/* Right Tools: Theme, Language, Role Switcher, Notifications, Profile */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          {/* Global Site Search Button */}
          {onOpenSearch && (
            <button
              onClick={onOpenSearch}
              className="p-2 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
              title={t('কোর্স, প্রোগ্রাম ও টপিক খুঁজুন', 'Search courses, programs & materials')}
              aria-label={t('খুঁজুন', 'Search platform')}
            >
              <Search className="w-4 h-4" />
            </button>
          )}

          {/* Light / Dark Theme Toggle */}
          <button
            onClick={toggleTheme}
            className="p-2 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
            title={resolvedTheme === 'dark' ? t('লাইট মোড', 'Switch to Light Mode') : t('ডার্ক মোড', 'Switch to Dark Mode')}
            aria-label="Toggle color theme"
          >
            {resolvedTheme === 'dark' ? (
              <Sun className="w-4 h-4 text-[#FF9933]" />
            ) : (
              <Moon className="w-4 h-4 text-neutral-700" />
            )}
          </button>

          {/* Dynamic Language Toggle */}
          <div
            className="flex items-center bg-neutral-100 dark:bg-neutral-900 rounded-lg p-0.5 border border-neutral-200 dark:border-neutral-800 text-xs font-semibold"
            role="group"
            aria-label={tKey('common.language')}
          >
            {languages.map(langItem => {
              const portalSrc =
                activeView === 'admin_panel'
                  ? 'admin'
                  : activeView === 'teacher_panel'
                  ? 'teacher'
                  : 'web';
              return (
                <button
                  key={langItem.code}
                  type="button"
                  onClick={() => setLanguage(langItem.code, portalSrc)}
                  className={`px-2 py-1 rounded-md text-[11px] sm:text-xs transition-all min-h-[32px] ${
                    language === langItem.code
                      ? 'bg-[#FF9933] text-black font-bold shadow-xs'
                      : 'text-neutral-600 dark:text-neutral-400 hover:text-black dark:hover:text-white'
                  }`}
                >
                  {langItem.code === 'en' ? 'ENG' : langItem.nativeName}
                </button>
              );
            })}
          </div>

          {/* Role Preview Switcher Badge */}
          <div className="relative hidden md:block">
            <button
              onClick={() => setShowRoleDropdown(!showRoleDropdown)}
              className="flex items-center gap-1.5 text-xs font-medium px-2.5 py-1.5 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
              title="Switch persona for testing"
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  isAdminRole(role) ? 'bg-amber-500' : role === 'teacher' ? 'bg-blue-500' : 'bg-emerald-500'
                }`}
              ></span>
              <span className="font-bold text-neutral-800 dark:text-neutral-200 capitalize text-xs">
                {t(currentRoleInfo.bn, currentRoleInfo.en)}
              </span>
              <ChevronDown className="w-3 h-3 text-neutral-400" />
            </button>

            {showRoleDropdown && (
              <div className="absolute right-0 mt-2 w-56 bg-white dark:bg-neutral-900 rounded-xl shadow-xl border border-neutral-200 dark:border-neutral-800 py-2 z-50 animate-in fade-in">
                <div className="px-3 py-1.5 border-b border-neutral-100 dark:border-neutral-800 text-[10px] font-semibold text-neutral-400 uppercase tracking-wider">
                  {t('টেস্টিং রোল নির্বাচন করুন', 'Switch Testing Persona')}
                </div>
                <button
                  onClick={async () => {
                    await switchRole('student');
                    onViewChange('student_dashboard');
                    setShowRoleDropdown(false);
                  }}
                  className={`w-full text-left px-3 py-2 text-xs flex items-center justify-between hover:bg-neutral-50 dark:hover:bg-neutral-800 ${
                    role === 'student' ? 'font-bold text-[#FF9933]' : 'text-neutral-700 dark:text-neutral-300'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <GraduationCap className="w-4 h-4 text-emerald-600" />
                    <div>
                      <p className="font-semibold">Rahul Das</p>
                      <p className="text-[10px] text-neutral-400">Student Portal</p>
                    </div>
                  </div>
                  {role === 'student' && <CheckCircle2 className="w-3.5 h-3.5 text-[#FF9933]" />}
                </button>

                <button
                  onClick={async () => {
                    await switchRole('teacher');
                    onViewChange('teacher_panel');
                    setShowRoleDropdown(false);
                  }}
                  className={`w-full text-left px-3 py-2 text-xs flex items-center justify-between hover:bg-neutral-50 dark:hover:bg-neutral-800 ${
                    role === 'teacher' ? 'font-bold text-blue-600' : 'text-neutral-700 dark:text-neutral-300'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <Radio className="w-4 h-4 text-blue-600" />
                    <div>
                      <p className="font-semibold">Subrata Acharya</p>
                      <p className="text-[10px] text-neutral-400">Physics Faculty (Teacher Panel)</p>
                    </div>
                  </div>
                  {role === 'teacher' && <CheckCircle2 className="w-3.5 h-3.5 text-blue-600" />}
                </button>

                <button
                  onClick={async () => {
                    await switchRole('super_admin');
                    onViewChange('admin_panel');
                    setShowRoleDropdown(false);
                  }}
                  className={`w-full text-left px-3 py-2 text-xs flex items-center justify-between hover:bg-neutral-50 dark:hover:bg-neutral-800 ${
                    isAdminRole(role) ? 'font-bold text-amber-600' : 'text-neutral-700 dark:text-neutral-300'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-amber-600" />
                    <div>
                      <p className="font-semibold">Suman Acharya</p>
                      <p className="text-[10px] text-neutral-400">Super Admin (CMS)</p>
                    </div>
                  </div>
                  {isAdminRole(role) && <CheckCircle2 className="w-3.5 h-3.5 text-[#FF9933]" />}
                </button>
              </div>
            )}
          </div>

          {/* Notifications Button & Popover */}
          <div className="relative">
            <button
              onClick={() => setShowNotificationPopover(!showNotificationPopover)}
              className="relative p-2 rounded-lg text-neutral-600 dark:text-neutral-300 hover:text-black dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
              title="Notifications"
            >
              <Bell className="w-4 h-4 sm:w-4.5 sm:h-4.5" />
              {unreadCount > 0 && (
                <span className="absolute top-1 right-1 w-2 h-2 bg-[#FF9933] rounded-full ring-2 ring-white dark:ring-neutral-950"></span>
              )}
            </button>

            {showNotificationPopover && (
              <div className="absolute right-0 mt-2 w-72 sm:w-80 bg-white dark:bg-neutral-900 rounded-2xl shadow-xl border border-neutral-200 dark:border-neutral-800 py-3 z-50 animate-in fade-in">
                <div className="px-4 pb-2 border-b border-neutral-100 dark:border-neutral-800 flex items-center justify-between">
                  <span className="font-bold text-xs text-neutral-900 dark:text-white">
                    {t('নোটিফিকেশন ও আপডেট', 'Notifications')}
                  </span>
                  <span className="text-[10px] bg-orange-100 dark:bg-orange-950 text-[#FF9933] font-bold px-2 py-0.5 rounded-full">
                    {unreadCount} {t('সক্রিয়', 'Active')}
                  </span>
                </div>
                <div className="divide-y divide-neutral-100 dark:divide-neutral-800 max-h-60 overflow-y-auto">
                  {notifications.length === 0 ? (
                    <div className="p-4 text-center text-xs text-neutral-400">
                      {t('কোনো নতুন নোটিফিকেশন নেই', 'No notifications yet')}
                    </div>
                  ) : (
                    notifications.slice(0, 6).map(n => (
                      <div
                        key={n.id}
                        className={`p-3 hover:bg-neutral-50 dark:hover:bg-neutral-800 cursor-pointer transition-colors ${!n.read ? 'bg-orange-50/40 dark:bg-orange-950/20' : ''}`}
                        onClick={() => {
                          setShowNotificationPopover(false);
                          if (!n.read) onMarkNotificationRead?.(n.id);
                          const mappedType =
                            n.type === 'live' || n.type === 'live_class'
                              ? 'live'
                              : n.type === 'exam'
                              ? 'exams'
                              : n.type === 'assignment'
                              ? 'assignments'
                              : n.type === 'material'
                              ? 'materials'
                              : n.type === 'result'
                              ? 'results'
                              : n.type === 'payment'
                              ? 'payments'
                              : 'notifications';
                          const targetSection = n.deepLink?.section || mappedType;
                          onOpenDashboardSection?.(targetSection);
                          handleNavClick('student_dashboard');
                        }}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-xs font-semibold text-neutral-800 dark:text-neutral-200 leading-snug">
                            {(n.isEmergency || n.priority === 'high') && (
                              <span className="inline-block px-1 py-0.2 mr-1 rounded bg-red-600 text-white text-[9px] font-black uppercase">
                                !
                              </span>
                            )}
                            {t(n.titleBn || n.title, n.title)}
                          </p>
                          {!n.read && <span className="w-2 h-2 rounded-full bg-[#FF9933] shrink-0 mt-1" />}
                        </div>
                        <p className="text-[11px] text-neutral-500 dark:text-neutral-400 line-clamp-1 mt-0.5">
                          {t(n.messageBn || n.message, n.message)}
                        </p>
                        <span className="text-[10px] text-neutral-400 mt-1 flex items-center gap-1">
                          <Clock className="w-3 h-3 text-[#FF9933]" />
                          {new Date(n.createdAt).toLocaleDateString()}
                        </span>
                      </div>
                    ))
                  )}
                </div>
                <div className="px-3 pt-2 border-t border-neutral-100 dark:border-neutral-800 text-center">
                  <button
                    onClick={() => {
                      setShowNotificationPopover(false);
                      onOpenDashboardSection?.('notifications');
                      handleNavClick('student_dashboard');
                    }}
                    className="text-[11px] font-bold text-[#FF9933] hover:underline"
                  >
                    {t('সকল নোটিশ ড্যাশবোর্ডে দেখুন', 'View All in Dashboard')}
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* User Profile or Login Button */}
          {isAuthenticated && user ? (
            <div className="relative">
              <button
                onClick={() => setShowUserDropdown(!showUserDropdown)}
                className="flex items-center gap-1.5 sm:gap-2 p-1 sm:p-1.5 rounded-xl hover:bg-neutral-100 dark:hover:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 transition-all"
              >
                <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-neutral-900 dark:bg-[#FF9933] text-white dark:text-black flex items-center justify-center font-bold text-xs">
                  {user.name.charAt(0)}
                </div>
                <span className="text-xs font-semibold text-neutral-800 dark:text-neutral-200 hidden md:inline max-w-[90px] truncate">
                  {user.name.split(' ')[0]}
                </span>
                <ChevronDown className="w-3 h-3 text-neutral-400 hidden sm:block" />
              </button>

              {showUserDropdown && (
                <div className="absolute right-0 mt-2 w-56 bg-white dark:bg-neutral-900 rounded-xl shadow-xl border border-neutral-200 dark:border-neutral-800 py-2 z-50">
                  <div className="px-4 py-2 border-b border-neutral-100 dark:border-neutral-800">
                    <p className="text-xs font-bold text-neutral-900 dark:text-white">{user.name}</p>
                    <p className="text-[11px] text-neutral-500 truncate">{user.email}</p>
                    <span className={`inline-block mt-1 text-[10px] px-2 py-0.5 rounded font-semibold ${currentRoleInfo.color}`}>
                      {t(currentRoleInfo.bn, currentRoleInfo.en)}
                    </span>
                  </div>

                  <button
                    onClick={() => {
                      handleNavClick('student_dashboard');
                      setShowUserDropdown(false);
                    }}
                    className="w-full text-left px-4 py-2 text-xs text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-800 flex items-center gap-2 font-medium"
                  >
                    <GraduationCap className="w-4 h-4 text-[#FF9933]" />
                    {t('স্টুডেন্ট ড্যাশবোর্ড', 'Student Dashboard')}
                  </button>

                  <button
                    onClick={async () => {
                      if (!isAdminRole(role)) await switchRole('super_admin');
                      handleNavClick('admin_panel');
                      setShowUserDropdown(false);
                    }}
                    className="w-full text-left px-4 py-2 text-xs text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-800 flex items-center gap-2"
                  >
                    <ShieldCheck className="w-4 h-4 text-[#FF9933]" />
                    {t('অ্যাডমিন কনসোল', 'Admin Console')}
                  </button>

                  <button
                    onClick={() => {
                      handleNavClick('physics_tools');
                      setShowUserDropdown(false);
                    }}
                    className="w-full text-left px-4 py-2 text-xs text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-800 flex items-center gap-2"
                  >
                    <Zap className="w-4 h-4 text-neutral-500" />
                    {t('ফিজিক্স টুলস ও ফর্মুলা', 'Formula Tools')}
                  </button>

                  <div className="border-t border-neutral-100 dark:border-neutral-800 my-1"></div>

                  <button
                    onClick={() => {
                      logout();
                      setShowUserDropdown(false);
                    }}
                    className="w-full text-left px-4 py-2 text-xs text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 flex items-center gap-2 font-medium"
                  >
                    <LogOut className="w-4 h-4" />
                    {t('লগ আউট', 'Sign Out')}
                  </button>
                </div>
              )}
            </div>
          ) : (
            <button
              onClick={onOpenAuthModal}
              className="hidden sm:inline-flex items-center px-3 sm:px-3.5 py-1.5 rounded-lg bg-[#FF9933] text-black font-bold text-xs hover:bg-[#ffaa55] transition-all shadow-xs"
            >
              {t('লগইন / রেজিস্টার', 'Login / Register')}
            </button>
          )}

          {/* Mobile Hamburger Menu Toggle Button */}
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="lg:hidden p-2 rounded-lg text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
            aria-label="Toggle Navigation Menu"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* CMS Public Website Navigation Strip (Desktop) */}
      {activeView === 'website' && navItems.length > 0 && (
        <div className="hidden lg:block border-t border-neutral-100 dark:border-neutral-800/80 bg-neutral-50/90 dark:bg-neutral-900/70">
          <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-10 flex items-center justify-between gap-4">
            <nav aria-label="Website Menu" className="flex items-center gap-1 text-xs font-bold">
              {navItems.map(item => {
                const visibleChildren = (item.children || [])
                  .filter(c => c.visible !== false && isSafeNavTarget(c.target))
                  .sort((a, b) => (a.order || 0) - (b.order || 0));
                const isActivePath =
                  item.target === '/'
                    ? currentPath === '/'
                    : currentPath === item.target || currentPath.startsWith(`${item.target}/`);
                return (
                  <div
                    key={item.id}
                    className="relative"
                    onMouseEnter={() => visibleChildren.length > 0 && setOpenDropdownId(item.id)}
                    onMouseLeave={() => visibleChildren.length > 0 && setOpenDropdownId(null)}
                  >
                    <button
                      type="button"
                      onClick={() => handleCmsNavTarget(item)}
                      className={`px-3 py-1.5 rounded-lg inline-flex items-center gap-1 transition-colors whitespace-nowrap ${
                        isActivePath
                          ? 'text-[#FF9933] bg-white dark:bg-neutral-800 shadow-2xs'
                          : 'text-neutral-700 dark:text-neutral-300 hover:text-[#FF9933]'
                      }`}
                    >
                      <span>{t(item.labelBn || item.label, item.label)}</span>
                      {visibleChildren.length > 0 && <ChevronDown className="w-3 h-3 opacity-70" />}
                    </button>

                    {visibleChildren.length > 0 && openDropdownId === item.id && (
                      <div className="absolute left-0 top-full pt-1 w-56 z-50">
                        <div className="bg-white dark:bg-neutral-900 rounded-xl border border-neutral-200 dark:border-neutral-800 shadow-xl py-1.5">
                          {visibleChildren.map(child => (
                            <button
                              key={child.id}
                              type="button"
                              onClick={() => handleCmsNavTarget(child)}
                              className="w-full text-left px-3.5 py-2 text-xs font-semibold text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-800 hover:text-[#FF9933] flex items-center justify-between"
                            >
                              <span>{t(child.labelBn || child.label, child.label)}</span>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </nav>
            <span className="text-[11px] text-neutral-500 dark:text-neutral-400 font-medium hidden xl:inline">
              {t('সকল কোর্স ও প্রোগ্রাম সেন্ট্রাল CMS দ্বারা পরিচালিত', 'Managed via Central Website CMS')}
            </span>
          </div>
        </div>
      )}

      {/* 3. MOBILE SLIDE-OUT DRAWER */}
      {mobileMenuOpen && (
        <div className="lg:hidden border-t border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 shadow-2xl animate-in slide-in-from-top-2 duration-200">
          <div className="p-4 space-y-4 max-h-[80vh] overflow-y-auto">
            {isAuthenticated && user ? (
              <div className="p-3 bg-neutral-900 text-white rounded-2xl flex items-center justify-between">
                <div className="flex items-center gap-2.5 overflow-hidden">
                  <div className="w-9 h-9 rounded-xl bg-[#FF9933] text-black font-black flex items-center justify-center shrink-0 text-sm">
                    {user.name.charAt(0)}
                  </div>
                  <div className="overflow-hidden">
                    <p className="font-bold text-xs truncate">{user.name}</p>
                    <p className="text-[10px] text-neutral-400 truncate">{user.email}</p>
                    <span className="inline-block text-[9px] font-semibold text-emerald-400 mt-0.5">
                      {t(currentRoleInfo.bn, currentRoleInfo.en)}
                    </span>
                  </div>
                </div>
                <button
                  onClick={() => {
                    logout();
                    setMobileMenuOpen(false);
                  }}
                  className="p-2 text-neutral-400 hover:text-red-400 transition-colors"
                  title="Sign Out"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <button
                onClick={() => {
                  onOpenAuthModal();
                  setMobileMenuOpen(false);
                }}
                className="w-full py-3 rounded-xl bg-[#FF9933] text-black font-extrabold text-xs flex items-center justify-center gap-2 shadow-sm"
              >
                <UserIcon className="w-4 h-4" />
                <span>{t('স্টুডেন্ট লগইন / নতুন রেজিস্ট্রেশন', 'Student Login / Register')}</span>
              </button>
            )}

            <div className="space-y-1 text-xs font-bold">
              <button
                onClick={() => handleNavClick('website')}
                className={`w-full flex items-center justify-between p-3 rounded-xl transition-all ${
                  activeView === 'website'
                    ? 'bg-[#FF9933] text-black font-extrabold shadow-xs'
                    : 'text-neutral-800 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-900'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <Globe className="w-4 h-4 text-[#FF9933]" />
                  <span>{t('ওয়েবসাইট হোম', 'Website Home')}</span>
                </div>
                <span className="text-[10px] text-neutral-400">Main Portal</span>
              </button>

              <button
                onClick={() => handleNavClick('student_dashboard')}
                className={`w-full flex items-center justify-between p-3 rounded-xl transition-all ${
                  activeView === 'student_dashboard'
                    ? 'bg-[#FF9933] text-black font-extrabold shadow-xs'
                    : 'text-neutral-800 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-900'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <GraduationCap className="w-4 h-4 text-emerald-600" />
                  <span>{t('স্টুডেন্ট ড্যাশবোর্ড', 'Student Dashboard')}</span>
                </div>
                <span className="text-[10px] bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full font-bold">
                  Learning
                </span>
              </button>

              <button
                onClick={() => handleNavClick('physics_tools')}
                className={`w-full flex items-center justify-between p-3 rounded-xl transition-all ${
                  activeView === 'physics_tools'
                    ? 'bg-[#FF9933] text-black font-extrabold shadow-xs'
                    : 'text-neutral-800 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-900'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <Zap className="w-4 h-4 text-[#FF9933]" />
                  <span>{t('ফিজিক্স টুলস ও ফর্মুলা', 'Physics Tools')}</span>
                </div>
              </button>

              <button
                onClick={() => handleNavClick('mobile_app')}
                className={`w-full flex items-center justify-between p-3 rounded-xl transition-all ${
                  activeView === 'mobile_app'
                    ? 'bg-[#FF9933] text-black font-extrabold shadow-xs'
                    : 'text-neutral-800 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-900'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <Smartphone className="w-4 h-4 text-blue-600" />
                  <span>{t('মোবাইল অ্যাপ ভিউ', 'Mobile App View')}</span>
                </div>
              </button>

              <button
                onClick={async () => {
                  if (role === 'student') await switchRole('teacher');
                  handleNavClick('teacher_panel');
                }}
                className={`w-full flex items-center justify-between p-3 rounded-xl transition-all ${
                  activeView === 'teacher_panel'
                    ? 'bg-blue-600 text-white font-extrabold shadow-xs'
                    : 'text-neutral-800 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-900'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <Radio className="w-4 h-4 text-blue-500" />
                  <span>{t('শিক্ষক প্যানেল', 'Teacher Panel')}</span>
                </div>
              </button>

              <button
                onClick={async () => {
                  if (!isAdminRole(role)) await switchRole('super_admin');
                  handleNavClick('admin_panel');
                }}
                className={`w-full flex items-center justify-between p-3 rounded-xl transition-all ${
                  activeView === 'admin_panel'
                    ? 'bg-[#111111] text-white font-extrabold shadow-xs'
                    : 'text-neutral-800 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-900'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <ShieldCheck className="w-4 h-4 text-[#FF9933]" />
                  <span>{t('অ্যাডমিন কন্ট্রোল পোর্টাল', 'Admin Control Panel')}</span>
                </div>
              </button>
            </div>

            {navItems.length > 0 && (
              <div className="pt-2 border-t border-neutral-100 dark:border-neutral-800 space-y-1.5">
                <p className="text-[10px] font-bold uppercase text-neutral-400 tracking-wider">
                  {t('ওয়েবসাইট পেজসমূহ', 'Website Navigation')}
                </p>
                <div className="grid grid-cols-2 gap-1.5 text-xs">
                  {navItems.map(item => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleCmsNavTarget(item)}
                      className="text-left px-3 py-2 rounded-xl border border-neutral-200 dark:border-neutral-800 text-neutral-700 dark:text-neutral-200 hover:border-[#FF9933] font-semibold truncate"
                    >
                      {t(item.labelBn || item.label, item.label)}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="pt-2 border-t border-neutral-100 dark:border-neutral-800 space-y-2">
              <p className="text-[10px] font-bold uppercase text-neutral-400 tracking-wider">
                {t('রোল নির্বাচন:', 'Switch Testing Persona:')}
              </p>
              <div className="grid grid-cols-3 gap-2 text-center text-xs">
                <button
                  onClick={async () => {
                    await switchRole('student');
                    setMobileMenuOpen(false);
                  }}
                  className={`py-2 px-2 rounded-xl border text-[11px] font-bold ${
                    role === 'student'
                      ? 'bg-emerald-50 border-emerald-400 text-emerald-800'
                      : 'border-neutral-200 dark:border-neutral-700 text-neutral-600 dark:text-neutral-300'
                  }`}
                >
                  Student
                </button>
                <button
                  onClick={async () => {
                    await switchRole('teacher');
                    setMobileMenuOpen(false);
                  }}
                  className={`py-2 px-2 rounded-xl border text-[11px] font-bold ${
                    role === 'teacher'
                      ? 'bg-blue-50 border-blue-400 text-blue-800'
                      : 'border-neutral-200 dark:border-neutral-700 text-neutral-600 dark:text-neutral-300'
                  }`}
                >
                  Faculty
                </button>
                <button
                  onClick={async () => {
                    await switchRole('super_admin');
                    setMobileMenuOpen(false);
                  }}
                  className={`py-2 px-2 rounded-xl border text-[11px] font-bold ${
                    isAdminRole(role)
                      ? 'bg-amber-50 border-amber-400 text-amber-800'
                      : 'border-neutral-200 dark:border-neutral-700 text-neutral-600 dark:text-neutral-300'
                  }`}
                >
                  Admin
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 4. MOBILE STICKY BOTTOM QUICK BAR (< md screens) */}
      <div className="md:hidden fixed bottom-0 left-0 right-0 z-50 bg-white/95 dark:bg-neutral-950/95 backdrop-blur-md border-t border-neutral-200 dark:border-neutral-800 px-2 py-1 flex items-center justify-around shadow-lg">
        <button
          onClick={() => handleNavClick('website')}
          className={`flex flex-col items-center justify-center py-1 px-3 rounded-xl transition-all ${
            activeView === 'website' ? 'text-[#FF9933] font-bold' : 'text-neutral-500 dark:text-neutral-400'
          }`}
        >
          <Globe className="w-5 h-5" />
          <span className="text-[10px] mt-0.5">{t('হোম', 'Home')}</span>
        </button>

        <a
          href="#courses"
          onClick={() => {
            if (activeView !== 'website') {
              handleNavClick('website');
            }
          }}
          className="flex flex-col items-center justify-center py-1 px-3 text-neutral-500 dark:text-neutral-400 hover:text-black dark:hover:text-white transition-all"
        >
          <BookOpen className="w-5 h-5" />
          <span className="text-[10px] mt-0.5">{t('কোর্স', 'Courses')}</span>
        </a>

        <button
          onClick={() => handleNavClick('student_dashboard')}
          className={`flex flex-col items-center justify-center py-1 px-3 rounded-xl transition-all ${
            activeView === 'student_dashboard' ? 'text-[#FF9933] font-bold' : 'text-neutral-500 dark:text-neutral-400'
          }`}
        >
          <GraduationCap className="w-5 h-5" />
          <span className="text-[10px] mt-0.5">{t('ড্যাশবোর্ড', 'Dashboard')}</span>
        </button>

        <button
          onClick={() => handleNavClick('physics_tools')}
          className={`flex flex-col items-center justify-center py-1 px-3 rounded-xl transition-all ${
            activeView === 'physics_tools' ? 'text-[#FF9933] font-bold' : 'text-neutral-500 dark:text-neutral-400'
          }`}
        >
          <Zap className="w-5 h-5" />
          <span className="text-[10px] mt-0.5">{t('টুলস', 'Tools')}</span>
        </button>

        <button
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          className={`flex flex-col items-center justify-center py-1 px-3 rounded-xl transition-all ${
            mobileMenuOpen ? 'text-[#FF9933] font-bold' : 'text-neutral-500 dark:text-neutral-400'
          }`}
        >
          <Menu className="w-5 h-5" />
          <span className="text-[10px] mt-0.5">{t('মেনু', 'Menu')}</span>
        </button>
      </div>
    </header>
  );
};
