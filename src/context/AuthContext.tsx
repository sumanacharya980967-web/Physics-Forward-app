import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import { User, UserRole, UserSession } from '../types';
import { INITIAL_USERS } from '../data/mockData';
import { api, getAuthToken, setAuthToken } from '../services/api';

interface AuthContextType {
  user: User | null;
  isAuthenticated: boolean;
  authReady: boolean;
  role: UserRole;
  authError: string | null;
  login: (
    emailOrPhone: string,
    password?: string,
    requestedRole?: UserRole,
    otpCode?: string,
    portal?: UserSession['portal']
  ) => Promise<boolean>;
  register: (data: Record<string, unknown>) => Promise<boolean>;
  logout: () => void;
  switchRole: (role: UserRole) => Promise<void>;
  refreshUser: () => Promise<void>;
  isEnrolled: (courseId: string) => boolean;
  enrollInCourse: (courseId: string) => void;
  isAdminRole: (r?: UserRole) => boolean;
  hasPermission: (perm: string) => boolean;
}

const ADMIN_ROLES: UserRole[] = [
  'super_admin',
  'admin',
  'academic_admin',
  'finance_admin',
  'content_manager',
  'support_staff'
];

const AuthContext = createContext<AuthContextType>({
  user: null,
  isAuthenticated: false,
  authReady: true,
  role: 'student',
  authError: null,
  login: async () => false,
  register: async () => false,
  logout: () => {},
  switchRole: async () => {},
  refreshUser: async () => {},
  isEnrolled: () => false,
  enrollInCourse: () => {},
  isAdminRole: () => false,
  hasPermission: () => false
});

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(() => {
    const saved = localStorage.getItem('pfw_user');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch {
        // ignore
      }
    }
    return INITIAL_USERS[2];
  });
  const [authReady, setAuthReady] = useState<boolean>(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const userRef = useRef<User | null>(user);
  const sessionRecoveryRef = useRef<boolean>(false);

  useEffect(() => {
    userRef.current = user;
    if (user) {
      localStorage.setItem('pfw_user', JSON.stringify(user));
    } else {
      localStorage.removeItem('pfw_user');
    }
  }, [user]);

  // Verify or obtain initial server Bearer token cleanly on mount
  useEffect(() => {
    let active = true;
    const initSession = async () => {
      try {
        const existingToken = getAuthToken();
        if (existingToken) {
          try {
            const res = await api.getMe();
            if (res?.user) {
              if (active) setUser(res.user);
              return;
            }
          } catch {
            setAuthToken(null);
          }
        }
        if (user) {
          try {
            const demo = await api.demoSwitch(user.role);
            if (demo?.token && demo?.user) {
              setAuthToken(demo.token);
              if (active) setUser(demo.user);
              return;
            }
          } catch {
            // Production or unauthenticated: clear stale user state so protected polling stops cleanly
          }
          if (active) setUser(null);
        }
      } finally {
        if (active) setAuthReady(true);
      }
    };
    initSession();
    return () => {
      active = false;
    };
  }, []);

  // Automatically recover (in dev) or sign out (in production) if a background poll hits an invalidated token (401)
  useEffect(() => {
    const handleSessionInvalid = async () => {
      if (sessionRecoveryRef.current) return;
      sessionRecoveryRef.current = true;
      setAuthToken(null);
      try {
        const currentUser = userRef.current;
        if (import.meta.env.DEV && currentUser) {
          try {
            const demo = await api.demoSwitch(currentUser.role);
            if (demo?.token && demo?.user) {
              setAuthToken(demo.token);
              setUser(demo.user);
              return;
            }
          } catch {
            // Fall through to clean logout
          }
        }
        setUser(null);
      } finally {
        setTimeout(() => {
          sessionRecoveryRef.current = false;
        }, 2000);
      }
    };
    window.addEventListener('pfw:session-invalid', handleSessionInvalid);
    return () => {
      window.removeEventListener('pfw:session-invalid', handleSessionInvalid);
    };
  }, []);

  const refreshUser = async () => {
    if (!getAuthToken()) return;
    try {
      const res = await api.getMe();
      if (res?.user) setUser(res.user);
    } catch {
      // ignore
    }
  };

  const login = async (
    emailOrPhone: string,
    password?: string,
    requestedRole?: UserRole,
    otpCode?: string,
    portal?: UserSession['portal']
  ): Promise<boolean> => {
    setAuthError(null);
    try {
      const res = await api.login(emailOrPhone, password, requestedRole, otpCode, portal);
      if (res.success && res.user) {
        setAuthToken(res.token);
        setUser(res.user);
        return true;
      }
      setAuthError('Authentication failed.');
      return false;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Login failed.';
      setAuthError(msg);
      return false;
    }
  };

  const register = async (data: Record<string, unknown>): Promise<boolean> => {
    setAuthError(null);
    try {
      const res = await api.register(data);
      if (res.success && res.user) {
        setAuthToken(res.token);
        setUser(res.user);
        return true;
      }
      return false;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Registration failed.';
      setAuthError(msg);
      return false;
    }
  };

  const logout = () => {
    if (getAuthToken()) {
      let deviceId: string | undefined;
      let pushTokenRef: string | undefined;
      try {
        deviceId = localStorage.getItem('pf_registered_device_id') || undefined;
        pushTokenRef = localStorage.getItem('pf_push_token_ref') || undefined;
      } catch {
        // ignore storage errors
      }
      api.logout({ deviceId, pushTokenRef }).catch(() => {});
    }
    setAuthToken(null);
    setAuthError(null);
    setUser(null);
  };

  const switchRole = async (newRole: UserRole) => {
    setAuthError(null);
    setAuthReady(false);
    try {
      const res = await api.demoSwitch(newRole);
      if (res?.token && res?.user) {
        setAuthToken(res.token);
        setUser(res.user);
        return;
      }
    } catch {
      // fallback if server unreachable
    } finally {
      setAuthReady(true);
    }
    const matched = INITIAL_USERS.find(u => u.role === newRole);
    if (matched) setUser(matched);
    else if (newRole === 'student') setUser(INITIAL_USERS[2]);
    else if (newRole === 'teacher') setUser(INITIAL_USERS[1]);
    else setUser(INITIAL_USERS[0]);
  };

  const isAdminRole = (r?: UserRole): boolean => {
    const check = r || user?.role;
    return !!check && ADMIN_ROLES.includes(check);
  };

  const hasPermission = (perm: string): boolean => {
    if (!user) return false;
    if (user.role === 'super_admin') return true;
    if (user.permissions?.includes('all_access')) return true;
    return user.permissions?.includes(perm) ?? false;
  };

  const isEnrolled = (courseId: string): boolean => {
    if (!user) return false;
    if (isAdminRole(user.role) || user.role === 'teacher') return true;
    return user.enrolledCourseIds?.includes(courseId) ?? false;
  };

  const enrollInCourse = (courseId: string) => {
    if (!user) return;
    if (!user.enrolledCourseIds.includes(courseId)) {
      setUser({
        ...user,
        enrolledCourseIds: [...user.enrolledCourseIds, courseId]
      });
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: !!user,
        authReady,
        role: user?.role || 'student',
        authError,
        login,
        register,
        logout,
        switchRole,
        refreshUser,
        isEnrolled,
        enrollInCourse,
        isAdminRole,
        hasPermission
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
