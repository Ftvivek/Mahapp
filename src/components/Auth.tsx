import React, { useState } from 'react';
import { API_URL } from '../config';


interface AuthProps {
  onLogin: () => void;
}

const AuthView: React.FC<AuthProps> = ({ onLogin }) => {
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  
  // Form State
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  
  // UI State
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    setIsLoading(true);

    const endpoint = mode === 'login' ? 'login' : 'signup';
    const url = `${API_URL}/api/${endpoint}`;

    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          email, 
          password,
          ...(mode === 'signup' ? { name } : {}) // Only send name if signing up
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Something went wrong');
      }

      if (mode === 'signup') {
        // Signup Successful -> Switch to login
        setSuccessMsg('Account created! Please sign in.');
        setMode('login');
        setPassword(''); // Clear password for safety
      } else {
        // Login Successful
        localStorage.setItem('auth_token', data.token); // Save the JWT
        localStorage.setItem('user_data', JSON.stringify(data.user)); // Save user info
        onLogin(); // Tell App.tsx to switch to Dashboard
      }

    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  const toggleMode = () => {
    setMode(mode === 'login' ? 'signup' : 'login');
    setError('');
    setSuccessMsg('');
    setPassword('');
  };

  return (
    <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-white rounded-3xl shadow-2xl overflow-hidden border border-slate-200 flex flex-col">
        <div className="p-10 bg-gradient-to-br from-blue-700 to-indigo-800 text-white text-center">
          <h1 className="text-4xl font-black tracking-tighter mb-2">MahaCon</h1>
          <p className="text-blue-100 opacity-90 text-sm uppercase tracking-widest font-bold">Business Suite v3.0</p>
        </div>
        
        <div className="p-10 space-y-8">
          <div className="text-center">
            <h2 className="text-2xl font-black text-slate-900">{mode === 'login' ? 'Welcome Back' : 'Create Account'}</h2>
            <p className="text-slate-500 text-sm mt-1">
              {mode === 'login' ? 'Enter your credentials to access.' : 'Start managing your business today.'}
            </p>
          </div>

          {error && (
            <div className="p-3 bg-red-50 border border-red-200 text-red-600 text-xs font-bold rounded-xl text-center">
              {error}
            </div>
          )}

          {successMsg && (
            <div className="p-3 bg-green-50 border border-green-200 text-green-600 text-xs font-bold rounded-xl text-center">
              {successMsg}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            {mode === 'signup' && (
              <div className="space-y-1.5 animate-in slide-in-from-top-2 fade-in duration-300">
                <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">Full Name</label>
                <input 
                  type="text" 
                  required 
                  className="w-full p-4 bg-slate-50 border border-slate-300 rounded-2xl text-sm text-slate-900 placeholder-slate-400 focus:ring-4 focus:ring-blue-100 focus:border-blue-600 focus:bg-white transition-all outline-none"
                  placeholder="John Doe"
                  value={name}
                  onChange={e => setName(e.target.value)}
                />
              </div>
            )}

            <div className="space-y-1.5">
              <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">Email Address</label>
              <input 
                type="email" 
                required 
                className="w-full p-4 bg-slate-50 border border-slate-300 rounded-2xl text-sm text-slate-900 placeholder-slate-400 focus:ring-4 focus:ring-blue-100 focus:border-blue-600 focus:bg-white transition-all outline-none"
                placeholder="name@company.com"
                value={email}
                onChange={e => setEmail(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">Password</label>
              <input 
                type="password" 
                required 
                className="w-full p-4 bg-slate-50 border border-slate-300 rounded-2xl text-sm text-slate-900 placeholder-slate-400 focus:ring-4 focus:ring-blue-100 focus:border-blue-600 focus:bg-white transition-all outline-none"
                placeholder="••••••••"
                value={password}
                onChange={e => setPassword(e.target.value)}
              />
            </div>

            <button 
              type="submit"
              disabled={isLoading}
              className={`w-full py-4 bg-blue-600 text-white font-black rounded-2xl shadow-xl shadow-blue-200 hover:bg-blue-700 hover:-translate-y-0.5 active:translate-y-0 transition-all uppercase tracking-widest text-sm ${isLoading ? 'opacity-70 cursor-not-allowed' : ''}`}
            >
              {isLoading ? 'Processing...' : (mode === 'login' ? 'Sign In' : 'Sign Up')}
            </button>
          </form>

          <div className="text-center">
            <button 
              onClick={toggleMode}
              className="text-sm font-bold text-blue-600 hover:text-blue-800 transition-colors"
            >
              {mode === 'login' ? "Don't have an account? Create one" : "Already have an account? Sign in"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AuthView;