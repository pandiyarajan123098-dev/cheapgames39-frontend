import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { motion } from 'framer-motion';
import { toast } from 'sonner';

const Login = () => {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [formData, setFormData] = useState({ email: '', password: '' });
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await login(formData.email, formData.password);
      toast.success('Login successful!');
      navigate('/');
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Login failed');
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0f0f0f] flex items-center justify-center px-6">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-md"
      >
        <div className="text-center mb-8">
          <h1 className="text-5xl font-bold tracking-tighter uppercase mb-2" style={{ fontFamily: 'Rajdhani, sans-serif' }} data-testid="login-page-title">
            <span className="text-[#B50000]">Login</span>
          </h1>
          <p className="text-gray-400">Welcome back to CheapGames39</p>
        </div>

        <form onSubmit={handleSubmit} className="bg-[#1a1a1a] border border-white/10 rounded-2xl p-8" data-testid="login-form">
          <div className="space-y-6">
            <div>
              <label className="block text-sm text-gray-400 mb-2">Email</label>
              <input
                type="email"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                required
                className="w-full bg-[#141414] border border-white/10 rounded-lg px-4 py-3 text-white placeholder:text-gray-600 focus:border-[#B50000] focus:ring-1 focus:ring-[#B50000] outline-none transition-all"
                placeholder="your@email.com"
                data-testid="login-email-input"
              />
            </div>
            <div>
              <label className="block text-sm text-gray-400 mb-2">Password</label>
              <input
                type="password"
                value={formData.password}
                onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                required
                className="w-full bg-[#141414] border border-white/10 rounded-lg px-4 py-3 text-white placeholder:text-gray-600 focus:border-[#B50000] focus:ring-1 focus:ring-[#B50000] outline-none transition-all"
                placeholder="••••••••"
                data-testid="login-password-input"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full mt-8 bg-[#B50000] hover:bg-[#FF0000] disabled:opacity-50 text-white rounded-full py-4 font-bold text-lg tracking-wide transition-all duration-300 hover:shadow-[0_0_30px_rgba(255,0,0,0.6)]"
            data-testid="login-submit-button"
          >
            {loading ? 'Logging in...' : 'Login'}
          </button>

          <p className="text-center text-gray-400 mt-6">
            Don't have an account? <Link to="/signup" className="text-[#B50000] hover:text-[#FF0000] font-semibold" data-testid="signup-link-from-login">Sign Up</Link>
          </p>
        </form>
      </motion.div>
    </div>
  );
};

export default Login;