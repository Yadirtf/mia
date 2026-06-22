// store/authStore.js — Estado global de autenticación con Zustand
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { api } from '../services/api.js';

export const useAuthStore = create(
  persist(
    (set, get) => ({
      user: null,
      tenant: null,
      token: null,
      isAuthenticated: false,

      login: async ({ email, password }) => {
        const response = await api.post('/auth/login', { email, password });
        const { token, user, tenant } = response.data;

        // Configurar token para futuras peticiones
        api.defaults.headers.common['Authorization'] = `Bearer ${token}`;

        set({ token, user, tenant, isAuthenticated: true });
        return { user, tenant };
      },

      register: async ({ businessName, email, password, ownerName, industry }) => {
        const response = await api.post('/auth/register', {
          businessName, email, password, ownerName, industry,
        });
        const { token, user, tenant } = response.data;

        api.defaults.headers.common['Authorization'] = `Bearer ${token}`;
        set({ token, user, tenant, isAuthenticated: true });
        return { user, tenant };
      },

      logout: () => {
        delete api.defaults.headers.common['Authorization'];
        set({ user: null, tenant: null, token: null, isAuthenticated: false });
      },

      updateTenant: (tenantData) => {
        set(state => ({ tenant: { ...state.tenant, ...tenantData } }));
      },
    }),
    {
      name: 'mia-auth',
      partialize: (state) => ({ token: state.token, user: state.user, tenant: state.tenant, isAuthenticated: state.isAuthenticated }),
    }
  )
);
