import { useState } from 'react';
import { 
  Lock, 
  User, 
  ArrowRight, 
  ShieldCheck, 
  Eye, 
  EyeOff, 
  AlertCircle
} from 'lucide-react';
import rmcLogo from '../assets/logo-rmc.png';
import { loginUser } from '../api/rmcApi';

export function LoginPage({ onLoginSuccess }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const data = await loginUser(username, password);
      if (data.success) {
        sessionStorage.setItem('rmc_auth_token', data.token);
        sessionStorage.setItem('rmc_user', JSON.stringify(data.user));
        if (onLoginSuccess) {
          onLoginSuccess(data.user, data.token);
        }
      } else {
        setError(data.error || 'Invalid credentials. Please verify your login.');
      }
    } catch {
      setError('Unable to connect to RMC server. Check if backend is active.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-shell min-h-screen w-full flex items-center justify-center bg-[#f5f7f6] relative overflow-hidden font-sans p-4 sm:p-8">
      {/* Dynamic Background Architectural Mesh & Glow */}
      <div className="absolute inset-0 bg-[radial-gradient(#cbd5d1_1px,transparent_1px)] [background-size:24px_24px] opacity-40 pointer-events-none" />
      <div className="absolute -top-40 -right-40 w-96 h-96 bg-teal-600/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute -bottom-40 -left-40 w-96 h-96 bg-cyan-500/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-emerald-600/5 rounded-full blur-[120px] pointer-events-none" />

      {/* Login Card */}
      <div className="login-card relative w-full max-w-md bg-white/95 backdrop-blur-xl border border-slate-200 rounded-3xl p-8 shadow-2xl shadow-slate-300/60 z-10">
        {/* Top Logo and Branding */}
        <div className="text-center space-y-3 mb-8">
          <div className="inline-flex p-3.5 rounded-[20px] bg-gradient-to-br from-[#102d32] via-[#0c5d58] to-[#0c8274] border border-white/20 shadow-lg shadow-teal-900/20">
            <img 
              src={rmcLogo} 
              alt="RMC Group" 
              className="h-12 w-auto object-contain drop-shadow-md"
              onError={(e) => {
                e.target.onerror = null;
                e.target.style.display = 'none';
              }} 
            />
          </div>
          <div>
            <h1 className="text-[27px] font-extrabold tracking-[-0.045em] text-slate-900 flex items-center justify-center gap-2">
              RMC GROUP
              <span className="text-[10px] uppercase font-bold tracking-widest px-2 py-0.5 rounded-full bg-teal-50 text-teal-700 border border-teal-100">
                Workspace
              </span>
            </h1>
            <p className="text-xs text-slate-500 mt-1 font-medium">
              Civil estimates, materials and client quotations
            </p>
          </div>
        </div>

        {/* Error Alert */}
        {error && (
          <div className="mb-5 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Login Form */}
        <form onSubmit={handleSubmit} className="space-y-4 text-left">
          {/* Username Input */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
              <User className="w-3.5 h-3.5 text-teal-600" />
              Username / Admin ID
            </label>
            <div className="relative">
              <input 
                type="text"
                required
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Enter username"
                className="w-full px-4 py-2.5 rounded-xl bg-slate-50 border border-slate-300 focus:border-teal-600 focus:bg-white focus:ring-2 focus:ring-teal-600/20 text-slate-900 font-semibold placeholder-slate-400 text-sm outline-none transition-all shadow-sm"
              />
            </div>
          </div>

          {/* Password Input */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 text-teal-600" />
              Password
            </label>
            <div className="relative">
              <input 
                type={showPassword ? 'text' : 'password'}
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password"
                className="w-full px-4 py-2.5 pr-10 rounded-xl bg-slate-50 border border-slate-300 focus:border-teal-600 focus:bg-white focus:ring-2 focus:ring-teal-600/20 text-slate-900 font-semibold placeholder-slate-400 text-sm outline-none transition-all shadow-sm"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* Security note */}
          <div className="flex items-center justify-between text-xs pt-1">
            <span className="text-slate-500 text-[11px] flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5 text-teal-600" />
              RMC Structural Enterprise Portal
            </span>
            <span className="text-slate-400 text-[11px]">v1.0.0</span>
          </div>

          {/* Submit Button */}
          <button
            type="submit"
            disabled={loading}
            className="w-full mt-2 py-3 px-4 rounded-xl font-bold text-sm bg-teal-700 hover:bg-teal-800 text-white shadow-md shadow-teal-700/20 transition-all flex items-center justify-center gap-2 active:scale-[0.98] disabled:opacity-50"
          >
            {loading ? (
              <span className="flex items-center gap-2">
                <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                Authenticating...
              </span>
            ) : (
              <>
                Sign In to Dashboard
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </form>

        {/* Footer info */}
        <div className="mt-8 pt-5 border-t border-slate-800/80 text-center">
          <p className="text-[11px] text-slate-500">
            Authorized Personnel Only • RMC Group Civil Engineering Solutions
          </p>
        </div>
      </div>
    </div>
  );
}

