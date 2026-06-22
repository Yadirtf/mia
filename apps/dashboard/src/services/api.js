// services/api.js — Cliente axios configurado para la API de MIA
import axios from 'axios';
import toast from 'react-hot-toast';

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:3001/api/v1',
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Interceptor de respuesta — manejo global de errores
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const message = error.response?.data?.error || error.message || 'Error de conexión';

    if (error.response?.status === 401) {
      // Token expirado — redirigir al login
      localStorage.removeItem('mia-auth');
      window.location.href = '/login';
      return Promise.reject(error);
    }

    if (error.response?.status >= 500) {
      toast.error('Error del servidor. Intenta de nuevo.');
    }

    return Promise.reject(error);
  }
);

// Inicializar token si ya existe en el store
const stored = localStorage.getItem('mia-auth');
if (stored) {
  try {
    const { state } = JSON.parse(stored);
    if (state?.token) {
      api.defaults.headers.common['Authorization'] = `Bearer ${state.token}`;
    }
  } catch {}
}
