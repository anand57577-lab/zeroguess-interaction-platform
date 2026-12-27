import { FormEvent, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Eye, EyeOff, UserPlus } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { getFriendlyErrorMessage } from '../lib/errors';
import { Logo } from '../components/ui/Logo';
import { Button } from '../components/ui/Button';

export function RegisterPage() {
  const { register } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [name, setName] = useState('');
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
      await register(name, email, password);
      showToast('Account created successfully.', 'success');
      navigate('/client');
    } catch (err) {
      const friendly = getFriendlyErrorMessage(err, 'register');
      setErrorMsg(friendly);
      showToast(friendly, 'error');
    } finally {
      setSubmitting(false);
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
            <UserPlus className="h-3.5 w-3.5" />
            <span>Client Onboarding</span>
          </div>
          <h1 className="mt-2 font-display text-2xl font-bold text-[#F8FAFC]">
            Create your account
          </h1>
          <p className="mt-1 text-sm text-[#94A3B8]">
            Submit project requests, respond to clarifications, and access approved briefs.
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
              <label htmlFor="name" className="block text-xs font-semibold text-[#CBD5E1]">
                Full Name
              </label>
              <input
                id="name"
                name="name"
                type="text"
                required
                minLength={2}
                autoComplete="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Jordan Lee"
                className="mt-1.5 block w-full h-11 rounded-xl border border-white/10 bg-[#0D1220] px-3.5 text-sm text-[#F8FAFC] placeholder-[#64748B] focus:border-[#8B5CF6] focus:outline-none transition"
              />
            </div>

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
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@company.com"
                className="mt-1.5 block w-full h-11 rounded-xl border border-white/10 bg-[#0D1220] px-3.5 text-sm text-[#F8FAFC] placeholder-[#64748B] focus:border-[#8B5CF6] focus:outline-none transition"
              />
            </div>

            <div>
              <label htmlFor="password" className="block text-xs font-semibold text-[#CBD5E1]">
                Password
              </label>
              <p id="password-hint" className="mt-0.5 text-[11px] text-[#64748B]">
                Minimum 8 characters.
              </p>
              <div className="relative mt-1.5">
                <input
                  id="password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={8}
                  autoComplete="new-password"
                  aria-describedby="password-hint"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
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
              {submitting ? 'Creating account...' : 'Create Account'}
              {!submitting && <ArrowRight className="h-4 w-4" />}
            </Button>
          </form>

          <p className="mt-6 text-center text-xs text-[#94A3B8]">
            Already have an account?{' '}
            <Link
              to="/login"
              className="font-semibold text-[#22D3EE] hover:text-[#67E8F9] transition"
            >
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
