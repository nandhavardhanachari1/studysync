const defaultSocketUrl = `${window.location.protocol}//${window.location.hostname}:5002`;
export const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || import.meta.env.VITE_API_URL?.replace(/\/api\/?$/, '') || defaultSocketUrl;
