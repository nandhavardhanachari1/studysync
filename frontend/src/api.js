import axios from 'axios';

const defaultApiUrl = `${window.location.protocol}//${window.location.hostname}:5002/api`;
const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || defaultApiUrl,
  headers: { 'Content-Type': 'application/json' },
  timeout: 20000
});

api.interceptors.request.use(config => {
  const token = localStorage.getItem('studyflow_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  response => response,
  error => {
    if (error.response?.status === 401) {
      localStorage.removeItem('studyflow_token');
      window.dispatchEvent(new Event('studyflow:unauthorized'));
    }
    return Promise.reject(error);
  }
);

export default api;
