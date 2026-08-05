import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Sparkles, Eye, EyeOff } from 'lucide-react';
import { login } from '../lib/api.js';
import { setSession, getHomeRouteForRole } from '../lib/auth.js';

export default function LoginPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(true);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const { token, user } = await login(email, password);
      setSession(token, user, remember);
      navigate(getHomeRouteForRole(user.role));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="grid min-h-screen grid-cols-1 bg-champagne-100 lg:grid-cols-2">
      <div className="relative hidden overflow-hidden lg:block">
        <div
          className="absolute inset-0 bg-cover bg-center"
          style={{
            backgroundImage:
              "linear-gradient(160deg, rgba(26,26,26,0.35), rgba(26,26,26,0.05)), url('https://images.unsplash.com/photo-1540555700478-4be289fbecef?q=80&w=1600&auto=format&fit=crop')",
          }}
        />
        <div className="relative flex h-full flex-col justify-between p-12 text-white">
          <div className="flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/15 backdrop-blur-sm">
              <Sparkles size={18} />
            </span>
            <span className="font-serif text-2xl font-semibold">Glow Medspa</span>
          </div>
          <div>
            <p className="font-serif text-4xl font-medium leading-tight">
              Where precision care meets effortless elegance.
            </p>
            <p className="mt-4 max-w-sm text-sm text-white/80">
              Manage every appointment, lead, and campaign for your medspa — all in one refined
              workspace.
            </p>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-center px-6 py-12">
        <form onSubmit={handleSubmit} className="w-full max-w-sm">
          <div className="mb-8 lg:hidden">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-rosegold-500 text-white">
              <Sparkles size={18} />
            </span>
          </div>

          <h1 className="font-serif text-3xl font-semibold text-ink">Welcome back</h1>
          <p className="mt-1 text-sm text-ink-400">Sign in to your admin workspace.</p>

          {error && (
            <p className="mt-5 rounded-xl bg-red-50 px-3 py-2.5 text-sm text-red-600">{error}</p>
          )}

          <div className="mt-7">
            <label className="mb-1.5 block text-sm font-medium text-ink-600" htmlFor="email">
              Email
            </label>
            <input
              id="email"
              type="email"
              required
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-xl border border-champagne-300 bg-white/70 px-3.5 py-2.5 text-sm text-ink outline-none transition focus:border-rosegold-500 focus:ring-2 focus:ring-rosegold-100"
            />
          </div>

          <div className="mt-4">
            <label className="mb-1.5 block text-sm font-medium text-ink-600" htmlFor="password">
              Password
            </label>
            <div className="relative">
              <input
                id="password"
                type={showPassword ? 'text' : 'password'}
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-xl border border-champagne-300 bg-white/70 px-3.5 py-2.5 pr-10 text-sm text-ink outline-none transition focus:border-rosegold-500 focus:ring-2 focus:ring-rosegold-100"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-400 hover:text-ink"
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          <label className="mt-5 flex select-none items-center gap-2 text-sm text-ink-600">
            <input
              type="checkbox"
              checked={remember}
              onChange={(e) => setRemember(e.target.checked)}
              className="h-4 w-4 rounded border-champagne-300 text-rosegold-500 focus:ring-rosegold-300"
            />
            Remember me
          </label>

          <button
            type="submit"
            disabled={loading}
            className="mt-7 w-full rounded-xl bg-ink py-2.5 text-sm font-medium text-white transition hover:bg-ink-600 disabled:opacity-60"
          >
            {loading ? 'Signing in…' : 'Sign in'}
          </button>
        </form>
      </div>
    </div>
  );
}
