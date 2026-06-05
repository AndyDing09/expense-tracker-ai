'use client';

import { useState, useEffect } from 'react';
import { Expense } from '../types/expense';
import { TEMPLATES } from '../lib/exportTemplates';
import { ExportRecord, getExportHistory, addExportRecord, clearExportHistory } from '../lib/exportHistory';
import { formatCurrency } from '../lib/utils';
import {
  X, Download, Mail, Cloud, Clock, Trash2, Send,
  Link2, Copy, Check, RefreshCw, Zap, Globe,
  AlertCircle, FileText, Code, Calendar,
} from 'lucide-react';

// ─── Types ────────────────────────────────────────────────────────────────────

type HubTab = 'templates' | 'integrations' | 'automation' | 'history';

interface CloudService {
  id: string;
  name: string;
  tagline: string;
  color: string;
  initial: string;
}

interface ScheduleConfig {
  enabled: boolean;
  frequency: 'daily' | 'weekly' | 'monthly';
  dayOfWeek: number;
  hour: number;
  templateId: string;
}

// ─── Constants ────────────────────────────────────────────────────────────────

const CLOUD_SERVICES: CloudService[] = [
  { id: 'google-drive', name: 'Google Drive', tagline: 'Sync to a Drive folder', color: '#4285F4', initial: 'G' },
  { id: 'google-sheets', name: 'Google Sheets', tagline: 'Append to a live spreadsheet', color: '#0F9D58', initial: 'S' },
  { id: 'dropbox', name: 'Dropbox', tagline: 'Back up to your Dropbox', color: '#0061FE', initial: 'D' },
  { id: 'onedrive', name: 'OneDrive', tagline: 'Sync with Microsoft OneDrive', color: '#0078D4', initial: 'O' },
];

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const SERVICES_KEY = 'expense_connected_services';
const SCHEDULE_KEY = 'expense_export_schedule';
const DEFAULT_SCHEDULE: ScheduleConfig = {
  enabled: false, frequency: 'weekly', dayOfWeek: 1, hour: 9, templateId: 'monthly-summary',
};

// ─── Helpers ──────────────────────────────────────────────────────────────────

function relativeTime(iso: string): string {
  const ms = Date.now() - new Date(iso).getTime();
  const m = Math.floor(ms / 60000);
  const h = Math.floor(ms / 3600000);
  const d = Math.floor(ms / 86400000);
  if (m < 1) return 'just now';
  if (m < 60) return `${m}m ago`;
  if (h < 24) return `${h}h ago`;
  return `${d}d ago`;
}

function nextRunLabel(cfg: ScheduleConfig): string {
  const suffix = cfg.hour < 12 ? 'AM' : 'PM';
  const h = cfg.hour % 12 || 12;
  const time = `${h}:00 ${suffix}`;
  if (cfg.frequency === 'daily') return `Every day at ${time}`;
  if (cfg.frequency === 'weekly') return `Every ${DAYS[cfg.dayOfWeek]} at ${time}`;
  return `1st of every month at ${time}`;
}

function downloadBlob(content: string, filename: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

// ─── Spinner ──────────────────────────────────────────────────────────────────

function Spinner({ className = '' }: { className?: string }) {
  return (
    <div className={`border-2 border-current border-t-transparent rounded-full animate-spin ${className}`} />
  );
}

// ─── Toggle ───────────────────────────────────────────────────────────────────

function Toggle({ on, onChange }: { on: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      type="button"
      onClick={() => onChange(!on)}
      className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${on ? 'bg-indigo-600' : 'bg-gray-200'}`}
    >
      <span
        className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${on ? 'translate-x-6' : 'translate-x-1'}`}
      />
    </button>
  );
}

// ─── Main component ────────────────────────────────────────────────────────────

interface Props {
  expenses: Expense[];
  isOpen: boolean;
  onClose: () => void;
}

export default function ExportHub({ expenses, isOpen, onClose }: Props) {
  const [tab, setTab] = useState<HubTab>('templates');
  const [history, setHistory] = useState<ExportRecord[]>([]);
  const [connected, setConnected] = useState<Set<string>>(new Set());
  const [connecting, setConnecting] = useState<string | null>(null);
  const [syncing, setSyncing] = useState<string | null>(null);
  const [exportingId, setExportingId] = useState<string | null>(null);
  const [successId, setSuccessId] = useState<string | null>(null);

  // Email
  const [emailAddr, setEmailAddr] = useState('');
  const [emailSubject, setEmailSubject] = useState('My Expense Report');
  const [emailTemplateId, setEmailTemplateId] = useState('full-backup');
  const [emailStatus, setEmailStatus] = useState<'idle' | 'sending' | 'sent'>('idle');

  // Share
  const [shareLink, setShareLink] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  // Schedule
  const [schedule, setSchedule] = useState<ScheduleConfig>(DEFAULT_SCHEDULE);
  const [scheduleSaved, setScheduleSaved] = useState(false);

  // History confirm
  const [confirmClear, setConfirmClear] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setHistory(getExportHistory());
    try {
      const svcs = JSON.parse(localStorage.getItem(SERVICES_KEY) ?? '[]') as string[];
      setConnected(new Set(svcs));
      const s = localStorage.getItem(SCHEDULE_KEY);
      if (s) setSchedule(JSON.parse(s));
    } catch { /* ignore */ }
  }, [isOpen]);

  // ── Handlers ────────────────────────────────────────────────────────────────

  function handleDownload(templateId: string) {
    if (exportingId) return;
    const template = TEMPLATES.find((t) => t.id === templateId)!;
    setExportingId(templateId);
    setTimeout(() => {
      const { content, filename, mimeType, format } = template.generate(expenses);
      const ext = format === 'json' ? '.json' : '.csv';
      downloadBlob(content, filename + ext, mimeType);
      addExportRecord({
        timestamp: new Date().toISOString(),
        templateId: template.id,
        templateName: template.name,
        templateIcon: template.icon,
        format,
        destination: 'download',
        destinationLabel: 'Downloaded',
        recordCount: expenses.length,
        totalAmount: expenses.reduce((s, e) => s + e.amount, 0),
        status: 'completed',
        filename,
      });
      setHistory(getExportHistory());
      setExportingId(null);
      setSuccessId(templateId);
      setTimeout(() => setSuccessId(null), 2000);
    }, 700);
  }

  function handleConnect(serviceId: string) {
    if (connecting) return;
    setConnecting(serviceId);
    setTimeout(() => {
      const next = new Set(connected);
      next.add(serviceId);
      setConnected(next);
      localStorage.setItem(SERVICES_KEY, JSON.stringify([...next]));
      setConnecting(null);
    }, 2000);
  }

  function handleDisconnect(serviceId: string) {
    const next = new Set(connected);
    next.delete(serviceId);
    setConnected(next);
    localStorage.setItem(SERVICES_KEY, JSON.stringify([...next]));
  }

  function handleCloudSync(serviceId: string, templateId: string) {
    if (syncing) return;
    const template = TEMPLATES.find((t) => t.id === templateId)!;
    setSyncing(serviceId);
    setTimeout(() => {
      const svc = CLOUD_SERVICES.find((s) => s.id === serviceId)!;
      addExportRecord({
        timestamp: new Date().toISOString(),
        templateId: template.id,
        templateName: template.name,
        templateIcon: template.icon,
        format: template.defaultFormat,
        destination: serviceId,
        destinationLabel: svc.name,
        recordCount: expenses.length,
        totalAmount: expenses.reduce((s, e) => s + e.amount, 0),
        status: 'completed',
        filename: template.id,
      });
      setHistory(getExportHistory());
      setSyncing(null);
    }, 2200);
  }

  function handleSendEmail() {
    if (!emailAddr.trim() || emailStatus !== 'idle') return;
    const template = TEMPLATES.find((t) => t.id === emailTemplateId)!;
    setEmailStatus('sending');
    setTimeout(() => {
      addExportRecord({
        timestamp: new Date().toISOString(),
        templateId: template.id,
        templateName: template.name,
        templateIcon: template.icon,
        format: template.defaultFormat,
        destination: 'email',
        destinationLabel: emailAddr.trim(),
        recordCount: expenses.length,
        totalAmount: expenses.reduce((s, e) => s + e.amount, 0),
        status: 'completed',
        filename: template.id,
      });
      setHistory(getExportHistory());
      setEmailStatus('sent');
    }, 1800);
  }

  function handleGenerateLink() {
    const hash = Math.random().toString(36).slice(2, 10);
    const link = `https://expenses.app/share/${hash}`;
    setShareLink(link);
    navigator.clipboard.writeText(link).catch(() => { /* silent */ });
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  }

  function handleSaveSchedule(updated: ScheduleConfig) {
    setSchedule(updated);
    localStorage.setItem(SCHEDULE_KEY, JSON.stringify(updated));
    setScheduleSaved(true);
    setTimeout(() => setScheduleSaved(false), 2000);
  }

  function handleClearHistory() {
    clearExportHistory();
    setHistory([]);
    setConfirmClear(false);
  }

  if (!isOpen) return null;

  const TABS: { id: HubTab; label: string; icon: React.ReactNode; badge?: number }[] = [
    { id: 'templates', label: 'Templates', icon: <FileText className="h-3.5 w-3.5" /> },
    { id: 'integrations', label: 'Integrations', icon: <Globe className="h-3.5 w-3.5" />, badge: connected.size || undefined },
    { id: 'automation', label: 'Automation', icon: <Zap className="h-3.5 w-3.5" />, badge: schedule.enabled ? 1 : undefined },
    { id: 'history', label: 'History', icon: <Clock className="h-3.5 w-3.5" />, badge: history.length || undefined },
  ];

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/30 backdrop-blur-[1px]" onClick={onClose} />

      {/* Drawer */}
      <div className="relative flex flex-col w-full sm:w-[560px] bg-white shadow-2xl overflow-hidden">

        {/* Header */}
        <div className="shrink-0 px-6 pt-5 pb-0">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <div className="bg-gradient-to-br from-indigo-500 via-violet-500 to-purple-600 text-white p-2.5 rounded-xl shadow-sm">
                <Cloud className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-base font-bold text-gray-900 leading-none">Export Hub</h2>
                <p className="text-xs text-gray-400 mt-0.5">
                  {expenses.length} records · {connected.size} service{connected.size !== 1 ? 's' : ''} connected
                </p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-1.5 text-gray-400 hover:text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Tab bar */}
          <div className="flex border-b border-gray-100 -mx-6 px-4">
            {TABS.map((t) => (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={`flex items-center gap-1.5 px-3 py-3 text-xs font-semibold border-b-2 transition-colors ${
                  tab === t.id
                    ? 'border-indigo-500 text-indigo-600'
                    : 'border-transparent text-gray-500 hover:text-gray-700'
                }`}
              >
                {t.icon}
                {t.label}
                {t.badge ? (
                  <span className="bg-indigo-100 text-indigo-600 text-[10px] font-bold px-1.5 py-0.5 rounded-full leading-none">
                    {t.badge}
                  </span>
                ) : null}
              </button>
            ))}
          </div>
        </div>

        {/* Scrollable content */}
        <div className="flex-1 overflow-y-auto">

          {/* ── TEMPLATES TAB ─────────────────────────────────────────────── */}
          {tab === 'templates' && (
            <div className="p-6 space-y-5">
              <div>
                <p className="text-sm font-bold text-gray-900">Export Templates</p>
                <p className="text-xs text-gray-400 mt-0.5">Pre-configured reports for different use cases</p>
              </div>

              {expenses.length === 0 ? (
                <div className="flex flex-col items-center py-12 text-gray-400">
                  <AlertCircle className="h-8 w-8 mb-3 text-gray-300" />
                  <p className="text-sm font-medium text-gray-500">No expenses to export yet</p>
                  <p className="text-xs mt-1">Add some expenses and come back here</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {TEMPLATES.map((template) => {
                    const isExporting = exportingId === template.id;
                    const isSuccess = successId === template.id;
                    return (
                      <div
                        key={template.id}
                        className="flex items-center gap-4 p-4 bg-white border border-gray-200 rounded-xl hover:border-gray-300 transition-colors group"
                      >
                        {/* Left accent bar */}
                        <div
                          className="w-1 self-stretch rounded-full shrink-0 opacity-70"
                          style={{ backgroundColor: template.accentColor }}
                        />

                        <span className="text-2xl shrink-0">{template.icon}</span>

                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-sm font-semibold text-gray-900">{template.name}</span>
                            <span className={`text-[10px] font-bold uppercase px-1.5 py-0.5 rounded ${template.badgeClass}`}>
                              {template.defaultFormat}
                            </span>
                          </div>
                          <p className="text-xs text-gray-400 mt-0.5 leading-snug">{template.description}</p>
                          <p className="text-[11px] text-gray-300 mt-1">{expenses.length} records · {formatCurrency(expenses.reduce((s, e) => s + e.amount, 0))}</p>
                        </div>

                        <button
                          onClick={() => handleDownload(template.id)}
                          disabled={!!exportingId}
                          className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-all shrink-0 ${
                            isSuccess
                              ? 'bg-emerald-100 text-emerald-700'
                              : isExporting
                              ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
                              : 'bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm'
                          }`}
                        >
                          {isExporting ? (
                            <><Spinner className="w-3.5 h-3.5" /> Building…</>
                          ) : isSuccess ? (
                            <><Check className="h-3.5 w-3.5" /> Done!</>
                          ) : (
                            <><Download className="h-3.5 w-3.5" /> Generate</>
                          )}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* ── INTEGRATIONS TAB ──────────────────────────────────────────── */}
          {tab === 'integrations' && (
            <div className="p-6 space-y-8">

              {/* Email section */}
              <section>
                <div className="flex items-center gap-2 mb-4">
                  <Mail className="h-4 w-4 text-gray-400" />
                  <p className="text-sm font-bold text-gray-900">Send via Email</p>
                </div>
                {emailStatus === 'sent' ? (
                  <div className="flex flex-col items-center py-8 text-center">
                    <div className="w-12 h-12 bg-emerald-100 rounded-full flex items-center justify-center mb-3">
                      <Check className="h-6 w-6 text-emerald-600" />
                    </div>
                    <p className="text-sm font-semibold text-gray-900">Email sent!</p>
                    <p className="text-xs text-gray-400 mt-1">Report delivered to {emailAddr}</p>
                    <button
                      onClick={() => { setEmailStatus('idle'); setEmailAddr(''); }}
                      className="mt-4 text-xs text-indigo-600 hover:underline"
                    >
                      Send another
                    </button>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div>
                      <label className="block text-xs text-gray-500 mb-1.5">Recipient email</label>
                      <input
                        type="email"
                        value={emailAddr}
                        onChange={(e) => setEmailAddr(e.target.value)}
                        placeholder="colleague@company.com"
                        className="w-full text-sm border border-gray-200 rounded-lg px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-indigo-300 focus:border-indigo-400"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-gray-500 mb-1.5">Subject</label>
                      <input
                        type="text"
                        value={emailSubject}
                        onChange={(e) => setEmailSubject(e.target.value)}
                        className="w-full text-sm border border-gray-200 rounded-lg px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-indigo-300 focus:border-indigo-400"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-gray-500 mb-1.5">Attach template</label>
                      <select
                        value={emailTemplateId}
                        onChange={(e) => setEmailTemplateId(e.target.value)}
                        className="w-full text-sm border border-gray-200 rounded-lg px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-indigo-300 focus:border-indigo-400 bg-white"
                      >
                        {TEMPLATES.map((t) => (
                          <option key={t.id} value={t.id}>{t.icon} {t.name}</option>
                        ))}
                      </select>
                    </div>
                    <button
                      onClick={handleSendEmail}
                      disabled={!emailAddr.trim() || emailStatus === 'sending'}
                      className="flex items-center justify-center gap-2 w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-semibold rounded-xl transition-colors"
                    >
                      {emailStatus === 'sending' ? (
                        <><Spinner className="w-4 h-4" /> Sending…</>
                      ) : (
                        <><Send className="h-4 w-4" /> Send Report</>
                      )}
                    </button>
                  </div>
                )}
              </section>

              {/* Cloud services */}
              <section>
                <div className="flex items-center gap-2 mb-4">
                  <Cloud className="h-4 w-4 text-gray-400" />
                  <p className="text-sm font-bold text-gray-900">Cloud Storage</p>
                </div>
                <div className="space-y-3">
                  {CLOUD_SERVICES.map((svc) => {
                    const isConnected = connected.has(svc.id);
                    const isConnecting = connecting === svc.id;
                    const isSyncing = syncing === svc.id;
                    return (
                      <div
                        key={svc.id}
                        className={`flex items-center gap-4 p-4 rounded-xl border transition-colors ${
                          isConnected ? 'border-emerald-200 bg-emerald-50/50' : 'border-gray-200 bg-white'
                        }`}
                      >
                        {/* Service icon */}
                        <div
                          className="w-9 h-9 rounded-xl flex items-center justify-center text-white text-sm font-black shrink-0 shadow-sm"
                          style={{ backgroundColor: svc.color }}
                        >
                          {svc.initial}
                        </div>

                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-semibold text-gray-900">{svc.name}</span>
                            {isConnected && (
                              <span className="flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-100 px-1.5 py-0.5 rounded-full">
                                <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full" />
                                Connected
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-gray-400 mt-0.5">{svc.tagline}</p>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {isConnected ? (
                            <>
                              <button
                                onClick={() => handleCloudSync(svc.id, emailTemplateId)}
                                disabled={!!syncing}
                                className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 bg-emerald-100 hover:bg-emerald-200 rounded-lg transition-colors disabled:opacity-50"
                              >
                                {isSyncing ? <Spinner className="w-3 h-3" /> : <RefreshCw className="h-3 w-3" />}
                                {isSyncing ? 'Syncing…' : 'Sync'}
                              </button>
                              <button
                                onClick={() => handleDisconnect(svc.id)}
                                className="text-xs text-gray-400 hover:text-gray-600 px-2 py-1.5 rounded-lg hover:bg-gray-100 transition-colors"
                              >
                                Disconnect
                              </button>
                            </>
                          ) : (
                            <button
                              onClick={() => handleConnect(svc.id)}
                              disabled={!!connecting}
                              className="flex items-center gap-1.5 px-3 py-1.5 bg-gray-900 hover:bg-gray-700 disabled:opacity-50 text-white text-xs font-semibold rounded-lg transition-colors"
                            >
                              {isConnecting ? <><Spinner className="w-3 h-3" /> Connecting…</> : 'Connect'}
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* Share link */}
              <section>
                <div className="flex items-center gap-2 mb-4">
                  <Link2 className="h-4 w-4 text-gray-400" />
                  <p className="text-sm font-bold text-gray-900">Share Link</p>
                </div>
                <p className="text-xs text-gray-400 mb-3">Generate a private link to share your expense data with anyone.</p>
                {shareLink ? (
                  <div className="space-y-2">
                    <div className="flex items-center gap-2 p-3 bg-gray-50 border border-gray-200 rounded-xl">
                      <code className="flex-1 text-xs text-gray-600 font-mono truncate">{shareLink}</code>
                      <button
                        onClick={() => {
                          navigator.clipboard.writeText(shareLink).catch(() => { /* silent */ });
                          setCopied(true);
                          setTimeout(() => setCopied(false), 2000);
                        }}
                        className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors shrink-0 ${
                          copied ? 'bg-emerald-100 text-emerald-700' : 'bg-gray-200 hover:bg-gray-300 text-gray-700'
                        }`}
                      >
                        {copied ? <><Check className="h-3 w-3" /> Copied!</> : <><Copy className="h-3 w-3" /> Copy</>}
                      </button>
                    </div>
                    <button onClick={() => { setShareLink(null); setCopied(false); }} className="text-xs text-gray-400 hover:text-gray-600">
                      Revoke & generate new link
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={handleGenerateLink}
                    className="flex items-center gap-2 px-4 py-2.5 bg-gray-900 hover:bg-gray-700 text-white text-sm font-semibold rounded-xl transition-colors"
                  >
                    <Link2 className="h-4 w-4" />
                    Generate Share Link
                  </button>
                )}
              </section>
            </div>
          )}

          {/* ── AUTOMATION TAB ────────────────────────────────────────────── */}
          {tab === 'automation' && (
            <div className="p-6 space-y-6">
              <div>
                <p className="text-sm font-bold text-gray-900">Scheduled Exports</p>
                <p className="text-xs text-gray-400 mt-0.5">Configure automatic recurring exports delivered to your chosen destination</p>
              </div>

              {/* Enable toggle */}
              <div className="flex items-center justify-between p-4 bg-gray-50 rounded-xl border border-gray-200">
                <div>
                  <p className="text-sm font-semibold text-gray-900">Enable Schedule</p>
                  <p className="text-xs text-gray-400 mt-0.5">
                    {schedule.enabled ? nextRunLabel(schedule) : 'No active schedule'}
                  </p>
                </div>
                <Toggle
                  on={schedule.enabled}
                  onChange={(v) => handleSaveSchedule({ ...schedule, enabled: v })}
                />
              </div>

              {/* Config fields */}
              <div className={`space-y-4 transition-opacity ${schedule.enabled ? 'opacity-100' : 'opacity-40 pointer-events-none'}`}>
                {/* Frequency */}
                <div>
                  <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">Frequency</label>
                  <div className="grid grid-cols-3 gap-2">
                    {(['daily', 'weekly', 'monthly'] as const).map((f) => (
                      <button
                        key={f}
                        onClick={() => setSchedule((s) => ({ ...s, frequency: f }))}
                        className={`py-2 rounded-lg text-xs font-semibold capitalize border-2 transition-all ${
                          schedule.frequency === f
                            ? 'border-indigo-500 bg-indigo-50 text-indigo-700'
                            : 'border-gray-200 text-gray-500 hover:border-gray-300'
                        }`}
                      >
                        {f}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Day of week (if weekly) */}
                {schedule.frequency === 'weekly' && (
                  <div>
                    <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">Day of Week</label>
                    <select
                      value={schedule.dayOfWeek}
                      onChange={(e) => setSchedule((s) => ({ ...s, dayOfWeek: Number(e.target.value) }))}
                      className="w-full text-sm border border-gray-200 rounded-lg px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-indigo-300 bg-white"
                    >
                      {DAYS.map((d, i) => <option key={d} value={i}>{d}</option>)}
                    </select>
                  </div>
                )}

                {/* Time */}
                <div>
                  <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">Time</label>
                  <select
                    value={schedule.hour}
                    onChange={(e) => setSchedule((s) => ({ ...s, hour: Number(e.target.value) }))}
                    className="w-full text-sm border border-gray-200 rounded-lg px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-indigo-300 bg-white"
                  >
                    {Array.from({ length: 24 }, (_, i) => {
                      const suffix = i < 12 ? 'AM' : 'PM';
                      const h = i % 12 || 12;
                      return <option key={i} value={i}>{h}:00 {suffix}</option>;
                    })}
                  </select>
                </div>

                {/* Template */}
                <div>
                  <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">Report Template</label>
                  <select
                    value={schedule.templateId}
                    onChange={(e) => setSchedule((s) => ({ ...s, templateId: e.target.value }))}
                    className="w-full text-sm border border-gray-200 rounded-lg px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-indigo-300 bg-white"
                  >
                    {TEMPLATES.map((t) => <option key={t.id} value={t.id}>{t.icon} {t.name}</option>)}
                  </select>
                </div>

                {/* Next run preview */}
                {schedule.enabled && (
                  <div className="flex items-center gap-3 p-3 bg-indigo-50 border border-indigo-100 rounded-xl">
                    <Calendar className="h-4 w-4 text-indigo-400 shrink-0" />
                    <div>
                      <p className="text-xs font-semibold text-indigo-900">Next scheduled run</p>
                      <p className="text-xs text-indigo-600 mt-0.5">{nextRunLabel(schedule)}</p>
                    </div>
                  </div>
                )}

                <button
                  onClick={() => handleSaveSchedule(schedule)}
                  className={`flex items-center justify-center gap-2 w-full py-2.5 text-sm font-semibold rounded-xl transition-all ${
                    scheduleSaved
                      ? 'bg-emerald-100 text-emerald-700'
                      : 'bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm'
                  }`}
                >
                  {scheduleSaved ? <><Check className="h-4 w-4" /> Saved!</> : 'Save Schedule'}
                </button>
              </div>
            </div>
          )}

          {/* ── HISTORY TAB ───────────────────────────────────────────────── */}
          {tab === 'history' && (
            <div className="p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-bold text-gray-900">Export History</p>
                  <p className="text-xs text-gray-400 mt-0.5">{history.length} export{history.length !== 1 ? 's' : ''} recorded</p>
                </div>
                {history.length > 0 && (
                  confirmClear ? (
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-gray-500">Sure?</span>
                      <button onClick={handleClearHistory} className="text-xs font-semibold text-red-600 hover:text-red-700">Yes, clear</button>
                      <button onClick={() => setConfirmClear(false)} className="text-xs text-gray-400 hover:text-gray-600">Cancel</button>
                    </div>
                  ) : (
                    <button
                      onClick={() => setConfirmClear(true)}
                      className="flex items-center gap-1.5 text-xs text-gray-400 hover:text-red-500 transition-colors"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Clear all
                    </button>
                  )
                )}
              </div>

              {history.length === 0 ? (
                <div className="flex flex-col items-center py-16 text-gray-300">
                  <Clock className="h-10 w-10 mb-3" />
                  <p className="text-sm text-gray-400 font-medium">No exports yet</p>
                  <p className="text-xs text-gray-300 mt-1">Generate a template to see history here</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {history.map((record) => {
                    const isCloud = !['download', 'email'].includes(record.destination);
                    return (
                      <div key={record.id} className="flex items-start gap-3 p-3.5 bg-gray-50 rounded-xl border border-gray-100">
                        <span className="text-xl shrink-0 mt-0.5">{record.templateIcon}</span>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-sm font-semibold text-gray-900">{record.templateName}</span>
                            <span className={`text-[10px] font-bold uppercase px-1.5 py-0.5 rounded ${
                              record.format === 'json' ? 'bg-violet-100 text-violet-700' : 'bg-emerald-100 text-emerald-700'
                            }`}>
                              {record.format}
                            </span>
                          </div>
                          <div className="flex items-center gap-2 mt-1 text-xs text-gray-400 flex-wrap">
                            <span className="flex items-center gap-1">
                              {record.destination === 'download' ? (
                                <Download className="h-3 w-3" />
                              ) : record.destination === 'email' ? (
                                <Mail className="h-3 w-3" />
                              ) : (
                                <Cloud className="h-3 w-3" />
                              )}
                              {record.destinationLabel}
                            </span>
                            <span>·</span>
                            <span>{record.recordCount} records</span>
                            <span>·</span>
                            <span>{formatCurrency(record.totalAmount)}</span>
                            <span>·</span>
                            <span className="text-gray-300">{relativeTime(record.timestamp)}</span>
                          </div>
                        </div>
                        <span className={`text-[10px] font-bold px-2 py-1 rounded-full shrink-0 ${
                          record.status === 'completed' ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-600'
                        }`}>
                          {record.status}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
