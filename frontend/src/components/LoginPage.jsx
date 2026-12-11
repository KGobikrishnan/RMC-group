import { useState } from 'react';
import {
  Lock,
  User,
  ArrowRight,
  ShieldCheck,
  Eye,
  EyeOff,
  AlertCircle,
  CheckCircle2,
  MapPin,
} from 'lucide-react';
import rmcLogo from '../assets/logo-rmc.png';
import loginArchBg from '../assets/login-arch-bg.jpg';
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
    } catch (error) {
      setError(error.message || 'Unable to connect to RMC server. Check if backend is active.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="min-h-[100dvh] w-full flex items-center justify-center p-0 sm:p-6 lg:p-10 relative overflow-hidden font-sans bg-slate-950 bg-cover bg-center"
      style={{ backgroundImage: `url(${loginArchBg})` }}
    >
      {/* Full-screen architectural photo scrim */}
      <div className="absolute inset-0 bg-gradient-to-br from-slate-950/80 via-[#072622]/75 to-slate-950/85 backdrop-blur-[3px] pointer-events-none" />

      {/* Main Split Container */}
      <div className="relative z-10 w-full max-w-5xl min-h-[100dvh] sm:min-h-[600px] bg-white sm:rounded-3xl sm:border sm:border-white/15 sm:shadow-[0_32px_80px_-12px_rgba(0,0,0,0.6)] overflow-hidden grid grid-cols-1 lg:grid-cols-12">
        {/* LEFT ARCHITECTURAL PHOTO PANEL */}
        <div
          className="lg:col-span-6 relative flex flex-col justify-between p-6 sm:p-10 min-h-[220px] lg:min-h-full bg-slate-900 bg-cover bg-center text-white"
          style={{ backgroundImage: `url(${loginArchBg})` }}
        >
          {/* Scrim for crisp white text contrast over photo */}
          <div className="absolute inset-0 bg-gradient-to-t from-[#061f1c]/95 via-[#072925]/60 to-[#061f1c]/70 pointer-events-none" />

          {/* Brand Header */}
          <div className="relative z-10 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="p-1.5 rounded-xl bg-white shadow-md shrink-0">
                <img
                  src={rmcLogo}
                  alt="RMC Group"
                  className="h-9 w-9 sm:h-11 sm:w-11 object-contain"
                  onError={(e) => {
                    e.target.onerror = null;
                    e.target.style.display = 'none';
                  }}
                />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-base sm:text-lg font-black tracking-tight text-white">RMC GROUP</span>
                  <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-200 border border-emerald-400/30">
                    ISO 9001:2015
                  </span>
                </div>
                <p className="text-[11px] text-slate-200 font-medium">
                  RM Construction &amp; Structural Consultancy
                </p>
              </div>
            </div>
          </div>

          {/* Editorial Architectural Copy */}
          <div className="relative z-10 mt-6 lg:mt-auto space-y-4">
            <div className="space-y-2">
              <h2 className="text-xl sm:text-3xl font-black leading-tight tracking-tight text-white drop-shadow-sm">
                From Footing Takeoff to Client Handover.
              </h2>
              <p className="text-xs sm:text-sm text-slate-200/90 leading-relaxed max-w-md">
                Engineering-grade civil BOQ, brand-wise cement &amp; mix master, and client-ready PDF proposals in one unified workspace.
              </p>
            </div>

            <div className="hidden lg:flex flex-wrap items-center gap-x-5 gap-y-2 pt-4 border-t border-white/20 text-[11px] text-slate-200 font-medium">
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                51-Item Civil BOQ &amp; BOM
              </span>
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                PostgreSQL Live Sync
              </span>
              <span className="flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-emerald-400" />
                Uthamapalayam, TN
              </span>
            </div>
          </div>
        </div>

        {/* RIGHT SIGN-IN FORM PANEL */}
        <div className="lg:col-span-6 p-6 sm:p-10 lg:p-12 flex flex-col justify-center bg-white flex-1">
          <div className="w-full max-w-sm mx-auto space-y-6">
            <div className="space-y-1.5">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#0f766e] bg-[#eaf6f4] border border-[#cce7e2] px-2.5 py-1 rounded-full">
                <ShieldCheck className="w-3.5 h-3.5" />
                Authorized Portal
              </span>
              <h1 className="text-2xl font-black text-[#17211f] tracking-tight pt-1">
                Sign in to Workspace
              </h1>
              <p className="text-xs text-[#667772]">
                Enter your engineering credentials to manage projects &amp; quotations.
              </p>
            </div>

            {error && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-[#293936] flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5 text-[#0f766e]" />
                  Username / Admin ID
                </label>
                <input
                  type="text"
                  required
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Enter username"
                  className="w-full px-4 py-3 rounded-xl bg-[#f5f5f7] border border-black/[0.1] focus:border-[#0f766e] focus:bg-white focus:ring-2 focus:ring-[#0f766e]/20 text-[#1d1d1f] font-medium placeholder-[#86868b] text-base sm:text-sm outline-none transition-all"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-[#293936] flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5 text-[#0f766e]" />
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
                    className="w-full px-4 py-3 pr-11 rounded-xl bg-[#f5f5f7] border border-black/[0.1] focus:border-[#0f766e] focus:bg-white focus:ring-2 focus:ring-[#0f766e]/20 text-[#1d1d1f] font-medium placeholder-[#86868b] text-base sm:text-sm outline-none transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#667772] hover:text-[#17211f] transition-colors"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full mt-2 py-3.5 px-4 rounded-xl font-extrabold text-sm bg-[#0f766e] hover:bg-[#115e59] text-white shadow-lg shadow-[#0f766e]/25 transition-all flex items-center justify-center gap-2 active:scale-[0.98] disabled:opacity-50"
              >
                {loading ? (
                  <span className="flex items-center gap-2">
                    <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    Authenticating...
                  </span>
                ) : (
                  <>
                    <span>Sign In to Dashboard</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>

            <div className="pt-5 border-t border-[#e2e9e6] text-center space-y-1 text-[11px] text-[#667772]">
              <p>RMC Group Civil Engineering Solutions • v1.0.0</p>
              <p>
                Developed by{' '}
                <a
                  href="https://navipromotions.in/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-bold text-[#0f766e] hover:underline"
                >
                  Navi Promotions, Theni
                </a>
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
