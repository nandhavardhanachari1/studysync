import React from 'react'; import { createRoot } from 'react-dom/client'; import { AuthProvider, useAuth } from './context/AuthContext'; import AuthScreen from './components/AuthScreen'; import Dashboard from './pages/Dashboard'; import './styles.css';
function App(){const {user,loading}=useAuth();if(loading)return <div className="loading-screen">Loading StudyFlow...</div>;return user?<Dashboard/>:<AuthScreen/>;}
createRoot(document.getElementById('root')).render(<React.StrictMode><AuthProvider><App/></AuthProvider></React.StrictMode>);
