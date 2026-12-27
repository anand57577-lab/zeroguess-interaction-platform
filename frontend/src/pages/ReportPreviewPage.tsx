import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Calendar,
  Download,
  ExternalLink,
  FileCheck2,
  RefreshCw,
} from 'lucide-react';
import { apiFetch, apiFetchBlob, downloadAuthenticatedReportPdf } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { getFriendlyErrorMessage } from '../lib/errors';
import { ApprovedReportSummary } from '../types';
import { Logo } from '../components/ui/Logo';
import { Button } from '../components/ui/Button';
import { ErrorState } from '../components/ui/States';

export function ReportPreviewPage() {
  const { reportId } = useParams<{ reportId: string }>();
  const { user } = useAuth();
  const { showToast } = useToast();

  const [report, setReport] = useState<ApprovedReportSummary | null>(null);
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);

  const isEmployee = user?.role === 'EMPLOYEE' || user?.role === 'DEMO_EMPLOYEE';
  const backToDashboard = isEmployee ? '/employee' : '/client';

  const loadReportAndPdf = useCallback(async () => {
    if (!reportId) return;
    setLoading(true);
    setErrorMsg(null);

    try {
      const metaRes = await apiFetch<{ report: ApprovedReportSummary }>(
        `/api/reports/${reportId}`
      );
      setReport(metaRes.report);

      const { blob } = await apiFetchBlob(`/api/reports/${reportId}/preview`);
      const nextUrl = URL.createObjectURL(blob);
      setPdfUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return nextUrl;
      });
    } catch (err) {
      const msg = getFriendlyErrorMessage(err, 'load');
      setErrorMsg(msg);
    } finally {
      setLoading(false);
    }
  }, [reportId]);

  useEffect(() => {
    void loadReportAndPdf();
    return () => {
      setPdfUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return null;
      });
    };
  }, [loadReportAndPdf]);

  async function handleDownload() {
    if (!report) return;
    setDownloading(true);
    try {
      await downloadAuthenticatedReportPdf(
        report.id,
        report.request?.title || report.title
      );
      showToast('PDF report downloaded.', 'success');
    } catch (err) {
      showToast(getFriendlyErrorMessage(err, 'load'), 'error');
    } finally {
      setDownloading(false);
    }
  }

  const backToRequest = report
    ? isEmployee
      ? `/employee/requests/${report.requestId}`
      : `/client/requests/${report.requestId}`
    : backToDashboard;

  return (
    <div className="min-h-screen bg-[#080B16] text-[#F8FAFC] flex flex-col">
      {/* Top Viewer Toolbar */}
      <header className="sticky top-0 z-30 border-b border-white/[0.08] bg-[#0D1220]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <Link to={backToDashboard} className="hidden sm:inline-flex">
              <Logo size="sm" />
            </Link>
            <span className="hidden sm:inline text-[#475569]">/</span>
            <Link
              to={backToRequest}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#111827] px-3 py-1.5 text-xs font-semibold text-[#CBD5E1] hover:border-white/25 hover:text-[#F8FAFC] transition"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Project
            </Link>
            {report && (
              <div className="min-w-0 hidden md:block pl-1">
                <div className="flex items-center gap-2">
                  <h1 className="font-display text-sm font-bold text-[#F8FAFC] truncate max-w-xs lg:max-w-md">
                    {report.title}
                  </h1>
                  <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                    <FileCheck2 className="h-3 w-3" />
                    Approved · v{report.reportVersion}
                  </span>
                </div>
                <p className="flex items-center gap-1.5 text-[11px] text-[#94A3B8]">
                  <Calendar className="h-3 w-3" />
                  Approved {new Date(report.approvedAt).toLocaleString()}
                </p>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2">
            {pdfUrl && (
              <a
                href={pdfUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/10 bg-[#111827] px-3 text-xs font-semibold text-[#CBD5E1] hover:border-white/25 hover:text-[#F8FAFC] transition"
              >
                <ExternalLink className="h-3.5 w-3.5 text-[#22D3EE]" />
                Open Raw PDF
              </a>
            )}
            <Button
              variant="primary"
              size="sm"
              loading={downloading}
              disabled={!report || loading}
              onClick={handleDownload}
            >
              {!downloading && <Download className="h-3.5 w-3.5" />}
              {downloading ? 'Downloading...' : 'Download PDF'}
            </Button>
          </div>
        </div>
      </header>

      {/* Dedicated PDF Viewer Surface */}
      <main className="flex-1 mx-auto w-full max-w-[1440px] p-3 sm:p-5 flex flex-col">
        {loading ? (
          <div className="flex-1 min-h-[75vh] rounded-2xl border border-white/10 bg-[#111827] flex flex-col items-center justify-center gap-3">
            <progress
              aria-label="Loading PDF report"
              className="zg-spinner"
              style={{ width: '28px', height: '28px' }}
            />
            <p className="text-sm font-medium text-[#CBD5E1]">
              Preparing authenticated PDF document viewer...
            </p>
          </div>
        ) : errorMsg || !pdfUrl ? (
          <div className="my-8 max-w-xl mx-auto w-full">
            <ErrorState
              title="Unable to display report"
              message={
                errorMsg ||
                'This approved report could not be loaded or you do not have permission to view it.'
              }
              onRetry={() => void loadReportAndPdf()}
            />
            <div className="mt-4 text-center">
              <Button variant="secondary" size="sm" onClick={() => void loadReportAndPdf()}>
                <RefreshCw className="h-3.5 w-3.5" />
                Reload Preview
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex-1 flex flex-col rounded-2xl border border-white/10 bg-[#111827] overflow-hidden shadow-2xl min-h-[calc(100vh-7.5rem)]">
            <iframe
              title={report ? `${report.title} PDF Preview` : 'PDF Report Preview'}
              src={pdfUrl}
              className="w-full flex-1 min-h-[calc(100vh-7.5rem)] bg-[#1E293B]"
            />
          </div>
        )}
      </main>
    </div>
  );
}
