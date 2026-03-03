import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import Login from './pages/Login';
import PlayerDashboard from './pages/PlayerDashboard';
import AdminDashboard from './pages/AdminDashboard';
import './App.css';

function App() {
  const [token, setToken] = useState(localStorage.getItem('token'));
  const [user, setUser] = useState(JSON.parse(localStorage.getItem('user') || '{}'));

  const handleLogin = (token, userData) => {
    localStorage.setItem('token', token);
    localStorage.setItem('user', JSON.stringify(userData));
    setToken(token);
    setUser(userData);
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setToken(null);
    setUser({});
  };

  const isAdmin = user.eve_character_id?.toString() === process.env.REACT_APP_ADMIN_ID?.toString();

  return (
    <Router>
      <div className="App">
        <nav className="navbar">
          <div className="nav-content">
            <h1 className="logo">⚓ Ship Request Portal</h1>
            {token && (
              <div className="nav-right">
                <span className="user-info">{user.character_name}</span>
                <span className="corp-info">{user.corporation_name}</span>
                <button onClick={handleLogout} className="logout-btn">Logout</button>
              </div>
            )}
          </div>
        </nav>

        <Routes>
          <Route 
            path="/" 
            element={token ? (isAdmin ? <Navigate to="/admin" /> : <Navigate to="/dashboard" />) : <Login onLogin={handleLogin} />}
          />
          <Route
            path="/dashboard"
            element={token ? <PlayerDashboard token={token} user={user} /> : <Navigate to="/" />}
          />
          <Route
            path="/admin"
            element={token && isAdmin ? <AdminDashboard token={token} user={user} /> : <Navigate to="/" />}
          />
        </Routes>
      </div>
    </Router>
  );
}

export default App;
