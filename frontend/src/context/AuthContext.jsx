
import { createContext, useContext, useEffect, useState } from 'react';
import api from '../api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const handleUnauthorized = () => setUser(null);
    window.addEventListener('studyflow:unauthorized', handleUnauthorized);

    const token = localStorage.getItem('studyflow_token');

    if (!token) {
      setLoading(false);
      return () => window.removeEventListener('studyflow:unauthorized', handleUnauthorized);
    }

    api.get('/auth/me')
      .then((response) => {
        setUser(response.data.user);
      })
      .catch(() => {
        localStorage.removeItem('studyflow_token');
        setUser(null);
      })
      .finally(() => {
        setLoading(false);
      });

    return () => window.removeEventListener('studyflow:unauthorized', handleUnauthorized);
  }, []);

  const login = async (email, password) => {
    const response = await api.post('/auth/login', { email, password });

    localStorage.setItem('studyflow_token', response.data.token);
    setUser(response.data.user);
  };

  const register = async (name, email, password) => {
    const response = await api.post('/auth/register', {
      name,
      email,
      password
    });

    localStorage.setItem('studyflow_token', response.data.token);
    setUser(response.data.user);
  };

  const logout = () => {
    localStorage.removeItem('studyflow_token');
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
