import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  FileCheck2,
  HelpCircle,
  Lock,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Logo } from '../components/ui/Logo';
import { AiOrb } from '../components/ui/AiOrb';

export function LandingPage() {
  const { user } = useAuth();
  const dashboardPath = user
    ? user.role === 'EMPLOYEE' || user.role === 'DEMO_EMPLOYEE'
      ? '/employee'
      : '/client'
    : '/register';

  return (
    <div className="min-h-screen bg-[#080B16] text-[#F8FAFC] flex flex-col">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-white/[0.08] bg-[#080B16]/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link to="/" className="focus-visible:rounded-lg">
            <Logo />
          </Link>

          <nav aria-label="Primary" className="flex items-center gap-3">
            {user ? (
              <Link
                to={dashboardPath}
                className="inline-flex items-center gap-2 rounded-lg bg-gradient-to-r from-[#8B5CF6] to-[#3B82F6] px-4 py-2 text-sm font-semibold text-white shadow-sm hover:brightness-110 transition"
              >
                Open Workspace
                <ArrowRight className="h-4 w-4" />
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="rounded-lg px-3.5 py-2 text-sm font-medium text-[#CBD5E1] hover:text-[#F8FAFC] hover:bg-white/[0.05] transition"
                >
                  Sign in
                </Link>
                <Link
                  to="/register"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-[#8B5CF6] to-[#3B82F6] px-4 py-2 text-sm font-semibold text-white shadow-sm hover:brightness-110 transition"
                >
                  Get Started
                </Link>
              </>
            )}
          </nav>
        </div>
      </header>

      <main className="flex-1 zg-grid-bg">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:py-24 sm:px-6 lg:px-8 space-y-20">
          {/* Hero */}
          <section className="mx-auto max-w-3xl text-center zg-page-enter">
            <div className="inline-flex items-center gap-2.5 rounded-full border border-white/10 bg-[#111827] px-3.5 py-1.5 text-xs font-medium text-[#CBD5E1]">
              <AiOrb size="sm" />
              <span>Evidence-backed scope &amp; requirement workspace</span>
            </div>

            <h1 className="mt-7 font-display text-4xl sm:text-5xl lg:text-[54px] font-extrabold tracking-tight text-[#F8FAFC] leading-[1.1]">
              Turn ambiguous requests into{' '}
              <span className="bg-gradient-to-r from-[#8B5CF6] via-[#60A5FA] to-[#22D3EE] bg-clip-text text-transparent">
                verified project briefs
              </span>
            </h1>

            <p className="mt-6 text-base sm:text-lg text-[#94A3B8] leading-relaxed max-w-2xl mx-auto">
              Clients describe goals in everyday language. Delivery teams need exact scope,
              timelines, and acceptance criteria. ZeroGuess separates confirmed facts from
              assumptions before engineering begins.
            </p>

            <div className="mt-9 flex flex-wrap items-center justify-center gap-3.5">
              <Link
                to={dashboardPath}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#8B5CF6] to-[#3B82F6] px-6 py-3 text-sm font-semibold text-white shadow-lg hover:brightness-110 active:scale-[0.98] transition"
              >
                {user ? 'Go to Workspace' : 'Start Free Demo'}
                <ArrowRight className="h-4 w-4" />
              </Link>
              {!user && (
                <Link
                  to="/login"
                  className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-[#111827] px-6 py-3 text-sm font-semibold text-[#F8FAFC] hover:bg-[#161F33] hover:border-white/25 transition"
                >
                  Sign in with Demo Account
                </Link>
              )}
            </div>
          </section>

          {/* 3-Bucket Architecture */}
          <section aria-labelledby="pillars-heading">
            <div className="mb-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#22D3EE]">
                  Requirement Classification
                </p>
                <h2
                  id="pillars-heading"
                  className="mt-1.5 font-display text-2xl sm:text-3xl font-bold text-[#F8FAFC]"
                >
                  Every statement grounded in source evidence
                </h2>
              </div>
              <div className="inline-flex items-center gap-1.5 text-xs text-[#94A3B8]">
                <Lock className="h-3.5 w-3.5 text-[#8B5CF6]" />
                <span>Original client text remains immutable</span>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              <article className="rounded-2xl border border-emerald-500/20 bg-[#111827] p-6 transition hover:border-emerald-500/35">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-emerald-500/25 bg-emerald-500/10 text-emerald-400">
                  <CheckCircle2 className="h-5 w-5" />
                </div>
                <h3 className="mt-4 font-display text-lg font-bold text-[#F8FAFC]">
                  Confirmed Requirements
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#94A3B8]">
                  Only explicitly stated deliverables and constraints — each item is linked back to
                  its verbatim quotation from the client’s original submission.
                </p>
              </article>

              <article className="rounded-2xl border border-amber-500/20 bg-[#111827] p-6 transition hover:border-amber-500/35">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-amber-500/25 bg-amber-500/10 text-amber-400">
                  <AlertTriangle className="h-5 w-5" />
                </div>
                <h3 className="mt-4 font-display text-lg font-bold text-[#F8FAFC]">
                  Unclear Expectations
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#94A3B8]">
                  Subjective phrases such as “modern” or “quickly” are isolated with the exact
                  quote and an explanation of why the wording introduces delivery risk.
                </p>
              </article>

              <article className="rounded-2xl border border-orange-500/20 bg-[#111827] p-6 transition hover:border-orange-500/35">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-orange-500/25 bg-orange-500/10 text-orange-400">
                  <HelpCircle className="h-5 w-5" />
                </div>
                <h3 className="mt-4 font-display text-lg font-bold text-[#F8FAFC]">
                  Missing Decisions
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#94A3B8]">
                  Unmentioned scope areas — payments, hosting, integrations, and budgets — are
                  flagged alongside targeted clarification questions for the client.
                </p>
              </article>
            </div>
          </section>

          {/* Workflow Loop */}
          <section className="rounded-2xl border border-white/10 bg-[#111827] p-7 sm:p-9">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#22D3EE]">
              <FileCheck2 className="h-4 w-4" />
              <span>Structured Collaboration Workflow</span>
            </div>

            <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {[
                {
                  step: '01',
                  title: 'Client submits request',
                  desc: 'Natural-language project goals are captured and stored as an immutable source record.',
                },
                {
                  step: '02',
                  title: 'Requirement extraction',
                  desc: 'Confirmed facts, ambiguities, and missing decisions are structured with source citations.',
                },
                {
                  step: '03',
                  title: 'Clarification & review',
                  desc: 'Project managers refine requirements, send selected questions, and re-analyze answers.',
                },
                {
                  step: '04',
                  title: 'Approval & brief export',
                  desc: 'Finalized specifications, risk checks, and version history are approved for delivery.',
                },
              ].map((item) => (
                <div
                  key={item.step}
                  className="rounded-xl border border-white/[0.06] bg-[#0D1220] p-5"
                >
                  <span className="inline-flex items-center rounded-md bg-[#8B5CF6]/15 border border-[#8B5CF6]/25 px-2 py-0.5 text-[11px] font-bold text-[#C4B5FD] tabular-nums">
                    STEP {item.step}
                  </span>
                  <h3 className="mt-3 font-display text-base font-bold text-[#F8FAFC]">
                    {item.title}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#94A3B8]">{item.desc}</p>
                </div>
              ))}
            </div>
          </section>
        </div>
      </main>

      <footer className="border-t border-white/[0.06] bg-[#080B16] py-6">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 sm:px-6 lg:px-8 text-xs text-[#64748B]">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-[#22D3EE]" />
            <span>ZeroGuess Requirement &amp; Scope Intelligence Platform</span>
          </div>
          <span>Client &amp; Delivery Team Workspace</span>
        </div>
      </footer>
    </div>
  );
}
