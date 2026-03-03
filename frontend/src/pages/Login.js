import React, { useState } from 'react';
import axios from 'axios';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL || 'http://localhost:5000';

function Login({ onLogin }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [loginUrl, setLoginUrl] = useState('');

  const handleEVELogin = async () => {
    try {
      setLoading(true);
      setError('');
      
      const response = await axios.get(`${BACKEND_URL}/auth/login`);
      setLoginUrl(response.data.loginUrl);
      
      // Redirect to EVE Online login
      window.location.href = response.data.loginUrl;
    } catch (err) {
      setError('Failed to initiate EVE SSO login');
      console.error('Login error:', err);
    } finally {
      setLoading(false);
    }
  };

  // Check for callback code in URL
  React.useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const code = params.get('code');

    if (code) {
      handleCallback(code);
    }
  }, []);

  const handleCallback = async (code) => {
    try {
      setLoading(true);
      setError('');

      const response = await axios.post(`${BACKEND_URL}/auth/callback`, { code });
      
      onLogin(response.data.token, response.data.user);
      window.history.replaceState({}, document.title, window.location.pathname);
    } catch (err) {
      setError('Failed to complete login. Please try again.');
      console.error('Callback error:', err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <main>
      <div className="container" style={{ maxWidth: '500px', margin: '0 auto', marginTop: '100px' }}>
        <h2 style={{ textAlign: 'center' }}>Ship Request Portal</h2>
        <p style={{ textAlign: 'center', color: '#a0b0d0', marginBottom: '30px' }}>
          Login with your EVE Online account to request ships
        </p>

        {error && <div className="message error">{error}</div>}

        <button 
          onClick={handleEVELogin}
          disabled={loading}
          style={{ width: '100%', marginBottom: '20px' }}
        >
          {loading ? 'Loading...' : 'Login with EVE Online SSO'}
        </button>

        <p style={{ fontSize: '12px', color: '#666', textAlign: 'center' }}>
          This portal requires an EVE Online account. You will be redirected to the official EVE Online login page.
        </p>
      </div>
    </main>
  );
}

export default Login;
