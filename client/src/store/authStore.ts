import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { User } from '../types';
import api from '../lib/api';
import { initSocket, disconnectSocket } from '../lib/socket';

interface AuthStore {
  user: User | null;
  accessToken: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (username: string, email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  setToken: (token: string, user: User) => void;
  updateUser: (data: Partial<User>) => void;
  checkAuth: () => Promise<void>;
}

export const useAuthStore = create<AuthStore>()(
  persist(
    (set, get) => ({
      user: null,
      accessToken: null,
      isAuthenticated: false,
      isLoading: false,

      login: async (email, password) => {
        set({ isLoading: true });
        try {
          const { data } = await api.post('/auth/login', { email, password });
          const { accessToken, user } = data;
          localStorage.setItem('accessToken', accessToken);
          initSocket(accessToken);
          set({ user, accessToken, isAuthenticated: true, isLoading: false });
        } catch (err) {
          set({ isLoading: false });
          throw err;
        }
      },

      register: async (username, email, password) => {
        set({ isLoading: true });
        try {
          const { data } = await api.post('/auth/register', { username, email, password });
          const { accessToken, user } = data;
          localStorage.setItem('accessToken', accessToken);
          initSocket(accessToken);
          set({ user, accessToken, isAuthenticated: true, isLoading: false });
        } catch (err) {
          set({ isLoading: false });
          throw err;
        }
      },

      logout: async () => {
        try { await api.post('/auth/logout'); } catch {}
        localStorage.removeItem('accessToken');
        disconnectSocket();
        set({ user: null, accessToken: null, isAuthenticated: false });
      },

      setToken: (token, user) => {
        localStorage.setItem('accessToken', token);
        initSocket(token);
        set({ accessToken: token, user, isAuthenticated: true });
      },

      updateUser: (data) =>
        set((s) => ({ user: s.user ? { ...s.user, ...data } : s.user })),

      checkAuth: async () => {
        const token = localStorage.getItem('accessToken');
        if (!token) return set({ isAuthenticated: false, isLoading: false });
        set({ isLoading: true });
        try {
          const { data } = await api.get('/auth/me');
          initSocket(token);
          set({ user: data.user, accessToken: token, isAuthenticated: true, isLoading: false });
        } catch {
          localStorage.removeItem('accessToken');
          set({ user: null, accessToken: null, isAuthenticated: false, isLoading: false });
        }
      },
    }),
    {
      name: 'nexchat-auth',
      partialize: (s) => ({
        user: s.user,
        accessToken: s.accessToken,
        isAuthenticated: s.isAuthenticated,
      }),
    }
  )
);

