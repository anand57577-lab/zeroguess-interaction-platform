import { FormEvent, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Eye, EyeOff, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { getFriendlyErrorMessage } from '../lib/errors';
import { Logo } from '../components/ui/Logo';
import { Button } from '../components/ui/Button';

export function LoginPage() {
  const { login } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const employeeDemoCredentials = import.meta.env.DEV
    ? { email: 'employee@zeroguess.dev', password: 'Password123!' }
    : import.meta.env.VITE_DEMO_EMPLOYEE_EMAIL &&
      import.meta.env.VITE_DEMO_EMPLOYEE_PASSWORD
    ? {
        email: import.meta.env.VITE_DEMO_EMPLOYEE_EMAIL,
        password: import.meta.env.VITE_DEMO_EMPLOYEE_PASSWORD,
      }
    : null;

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const user = await login(email, password);
      showToast(`Welcome back, ${user.name}.`, 'success');
      navigate(
        user.role === 'EMPLOYEE' || user.role === 'DEMO_EMPLOYEE' ? '/employee' : '/client'
      );
    } catch (err) {
      const friendly = getFriendlyErrorMessage(err, 'auth');
      setErrorMsg(friendly);
      showToast(friendly, 'error');
    } finally {
      setSubmitting(false);
    }
  }

  function fillDemo(role: 'CLIENT' | 'EMPLOYEE') {
    setErrorMsg(null);
    if (role === 'CLIENT') {
      setEmail('client@zeroguess.dev');
      setPassword('Password123!');
    } else if (employeeDemoCredentials) {
      setEmail(employeeDemoCredentials.email);
      setPassword(employeeDemoCredentials.password);
    }
  }

  return (
    <div className="min-h-screen bg-[#080B16] text-[#F8FAFC] zg-grid-bg flex flex-col justify-center px-4 py-12">
      <div className="mx-auto w-full max-w-md zg-page-enter">
        <div className="mb-8 flex justify-center">
          <Link to="/" className="focus-visible:rounded-lg">
            <Logo />
          </Link>
        </div>

        <div className="rounded-2xl border border-white/10 bg-[#111827] p-7 sm:p-8 shadow-2xl">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-[#22D3EE]">
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>Workspace Access</span>
          </div>
          <h1 className="mt-2 font-display text-2xl font-bold text-[#F8FAFC]">
            Sign in to ZeroGuess
          </h1>
          <p className="mt-1 text-sm text-[#94A3B8]">
            Review project requirements, answer clarifications, and manage approved briefs.
          </p>

          {errorMsg && (
            <div
              role="alert"
              className="mt-5 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-xs font-medium text-red-200"
            >
              {errorMsg}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label htmlFor="email" className="block text-xs font-semibold text-[#CBD5E1]">
                Work Email
              </label>
              <input
                id="email"
                name="email"
                type="email"
                required
                autoComplete="email"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (errorMsg) setErrorMsg(null);
                }}
                placeholder="you@company.com"
                className="mt-1.5 block w-full h-11 rounded-xl border border-white/10 bg-[#0D1220] px-3.5 text-sm text-[#F8FAFC] placeholder-[#64748B] focus:border-[#8B5CF6] focus:outline-none transition"
              />
            </div>

            <div>
              <label htmlFor="password" className="block text-xs font-semibold text-[#CBD5E1]">
                Password
              </label>
              <div className="relative mt-1.5">
                <input
                  id="password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (errorMsg) setErrorMsg(null);
                  }}
                  placeholder="••••••••"
                  className="block w-full h-11 rounded-xl border border-white/10 bg-[#0D1220] pl-3.5 pr-11 text-sm text-[#F8FAFC] placeholder-[#64748B] focus:border-[#8B5CF6] focus:outline-none transition"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-pressed={showPassword}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-white/[0.06] transition cursor-pointer"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            <Button
              type="submit"
              variant="primary"
              size="lg"
              loading={submitting}
              className="w-full mt-2"
            >
              {submitting ? 'Signing in...' : 'Sign in'}
              {!submitting && <ArrowRight className="h-4 w-4" />}
            </Button>
          </form>

          <div className="mt-6 border-t border-white/[0.08] pt-5">
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#64748B]">
              Demo Credentials
            </p>
            <div
              className={`mt-3 grid gap-2.5 ${
                employeeDemoCredentials ? 'grid-cols-2' : 'grid-cols-1'
              }`}
            >
              <button
                type="button"
                onClick={() => fillDemo('CLIENT')}
                className="rounded-xl border border-white/10 bg-[#0D1220] px-3 py-2.5 text-xs font-semibold text-[#CBD5E1] hover:border-[#8B5CF6]/50 hover:text-[#F8FAFC] hover:bg-[#161F33] transition cursor-pointer"
              >
                Fill Client Demo
              </button>
              {employeeDemoCredentials && (
                <button
                  type="button"
                  onClick={() => fillDemo('EMPLOYEE')}
                  className="rounded-xl border border-white/10 bg-[#0D1220] px-3 py-2.5 text-xs font-semibold text-[#CBD5E1] hover:border-[#22D3EE]/50 hover:text-[#F8FAFC] hover:bg-[#161F33] transition cursor-pointer"
                >
                  Fill Employee Demo
                </button>
              )}
            </div>
          </div>

          <p className="mt-6 text-center text-xs text-[#94A3B8]">
            Don’t have a client account?{' '}
            <Link
              to="/register"
              className="font-semibold text-[#22D3EE] hover:text-[#67E8F9] transition"
            >
              Create account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
