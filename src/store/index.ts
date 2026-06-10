import { create } from 'zustand';

export type UserRole = 'admin' | 'department' | 'collector' | 'disposal' | 'manager';

export interface User {
  id: number;
  username: string;
  name: string;
  role: UserRole;
  departmentId?: number | null;
  phone?: string;
}

interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
}

interface AuthState {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  login: (username: string, password: string) => Promise<void>;
  logout: () => void;
  setToken: (token: string) => void;
}

export const api = async <T = unknown>(
  url: string,
  options: RequestInit = {}
): Promise<T> => {
  const token = localStorage.getItem('token');
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>),
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  const res = await fetch(`/api${url}`, {
    ...options,
    headers,
  });
  const json = await res.json().catch(() => ({ success: false, error: '请求失败' }));
  if (!res.ok || !json.success) {
    throw new Error(json.error || `请求失败: ${res.status}`);
  }
  return json.data as T;
};

const useAuthStore = create<AuthState>((set) => ({
  user: null,
  token: localStorage.getItem('token'),
  isAuthenticated: !!localStorage.getItem('token'),

  login: async (username: string, password: string) => {
    const data = await api<{ token: string; user: User }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    });
    localStorage.setItem('token', data.token);
    const user: User = {
      id: data.user.id,
      username: data.user.username,
      name: data.user.name,
      role: (data.user.role as UserRole) || 'department',
      departmentId: data.user.departmentId ?? null,
      phone: data.user.phone,
    };
    set({ user, token: data.token, isAuthenticated: true });
  },

  logout: () => {
    localStorage.removeItem('token');
    set({ user: null, token: null, isAuthenticated: false });
  },

  setToken: (token: string) => {
    localStorage.setItem('token', token);
    set({ token, isAuthenticated: true });
  },
}));

export default useAuthStore;
