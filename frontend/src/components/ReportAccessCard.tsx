import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Calendar,
  Download,
  ExternalLink,
  FileCheck2,
  RefreshCw,
} from 'lucide-react';
import { apiFetch, downloadAuthenticatedReportPdf } from '../api/client';
import { useToast } from '../context/ToastContext';
import { getFriendlyErrorMessage } from '../lib/errors';
import { ApprovedReportSummary } from '../types';
import { Button } from './ui/Button';

interface ReportAccessCardProps {
  report: ApprovedReportSummary;
  projectTitle: string;
  perspective: 'client' | 'employee';
  onRetried?: (updated: ApprovedReportSummary) => void;
}

export function ReportAccessCard({
  report,
  projectTitle,
  perspective,
  onRetried,
}: ReportAccessCardProps) {
  const { showToast } = useToast();
  const [downloading, setDownloading] = useState(false);
  const [retrying, setRetrying] = useState(false);

  async function handleDownload() {
    setDownloading(true);
    try {
      await downloadAuthenticatedReportPdf(report.id, projectTitle);
      showToast('PDF report downloaded.', 'success');
    } catch (err) {
      showToast(getFriendlyErrorMessage(err, 'load'), 'error');
    } finally {
      setDownloading(false);
    }
  }

  async function handleRetry() {
    setRetrying(true);
    try {
      const res = await apiFetch<{ report: ApprovedReportSummary }>(
        `/api/reports/${report.id}/retry`,
        { method: 'POST' }
      );
      showToast('PDF report generated successfully.', 'success');
      onRetried?.(res.report);
    } catch (err) {
      showToast(getFriendlyErrorMessage(err, 'save'), 'error');
    } finally {
      setRetrying(false);
    }
  }

  const isFailed = report.status === 'FAILED';

  return (
    <section
      aria-label="Approved Project Report"
      className="no-print rounded-2xl border border-emerald-500/25 bg-[#111827] p-5 shadow-lg zg-card-enter"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5 min-w-0">
          <span
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${
              isFailed
                ? 'border-red-500/30 bg-red-500/15 text-red-300'
                : 'border-emerald-500/30 bg-emerald-500/15 text-emerald-400'
            }`}
          >
            {isFailed ? (
              <AlertTriangle className="h-5 w-5" />
            ) : (
              <FileCheck2 className="h-5 w-5" />
            )}
          </span>

          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-base font-bold text-[#F8FAFC] truncate">
                {report.title}
              </h2>
              <span
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                  isFailed
                    ? 'border-red-500/30 bg-red-500/15 text-red-300'
                    : 'border-emerald-500/30 bg-emerald-500/15 text-emerald-300'
                }`}
              >
                {isFailed ? 'Report Generation Failed' : 'Approved'}
              </span>
              <span className="inline-flex items-center rounded-full border border-white/10 bg-[#0D1220] px-2.5 py-0.5 text-[11px] font-semibold text-[#22D3EE] tabular-nums">
                Report v{report.reportVersion}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#94A3B8]">
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5 text-[#64748B]" />
                Approved {new Date(report.approvedAt).toLocaleString()}
              </span>
              {report.brief?.approvedBy?.name && (
                <span>Approved by {report.brief.approvedBy.name}</span>
              )}
            </div>

            {isFailed && (
              <p className="text-xs text-red-200/90 pt-0.5">
                {report.errorMessage ||
                  'Report PDF could not be generated. Retry report generation below.'}
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {isFailed && perspective === 'employee' ? (
            <Button
              variant="danger"
              size="sm"
              loading={retrying}
              onClick={handleRetry}
            >
              {!retrying && <RefreshCw className="h-3.5 w-3.5" />}
              {retrying ? 'Retrying...' : 'Retry PDF Generation'}
            </Button>
          ) : (
            <>
              <Link
                to={`/reports/${report.id}/preview`}
                className="inline-flex h-8 items-center justify-center gap-1.5 rounded-lg border border-white/10 bg-[#161F33] px-3.5 text-xs font-semibold text-[#F8FAFC] hover:border-[#22D3EE]/50 hover:bg-[#1E293B] transition"
              >
                <ExternalLink className="h-3.5 w-3.5 text-[#22D3EE]" />
                Preview
              </Link>
              <Button
                variant="primary"
                size="sm"
                loading={downloading}
                onClick={handleDownload}
              >
                {!downloading && <Download className="h-3.5 w-3.5" />}
                {downloading ? 'Downloading...' : 'Download PDF'}
              </Button>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
