'use client';

import { useEffect, useState, type FormEvent } from 'react';
import * as Switch from '@radix-ui/react-switch';
import {
  Activity,
  CheckCircle2,
  Download,
  KeyRound,
  Link2,
  Lock,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Unplug,
  XCircle,
} from 'lucide-react';
import { useTradingStore } from '@/hooks/useTradingStore';
import { useAuth } from '@/contexts/AuthContext';
import {
  connectCTrader,
  deleteGdprAccount,
  disconnectCTrader,
  exportGdprData,
  fetchCTraderAccount,
  fetchCTraderStatus,
  fetchSecurityLogs,
  fetchSecurityStatus,
  setupTwoFactorAuth,
  updateTradingIpWhitelist,
  verifyTwoFactorSetup,
  type SecurityAuditLogRecord,
  type SecurityStatusSnapshot,
} from '@/lib/api';
import { queryClient } from '@/lib/queryClient';
import { marketWsClient, type FeedStatusSnapshot } from '@/lib/websocket';
import type { PendingOrder, Position } from '@/types/trading';
import { cn } from '@/lib/utils';

export function SettingsPanel() {
  const settings = useTradingStore((s) => s.settings);
  const theme = useTradingStore((s) => s.theme);
  const setTheme = useTradingStore((s) => s.setTheme);
  const updateSettings = useTradingStore((s) => s.updateSettings);
  const syncBrokerSnapshot = useTradingStore((s) => s.syncBrokerSnapshot);

  const [defaultLots, setDefaultLots] = useState(settings.defaultLots.toString());
  const [maxRisk, setMaxRisk] = useState(settings.maxRiskPercent.toString());
  const [wsUrl, setWsUrl] = useState(settings.wsUrl);
  const [apiUrl, setApiUrl] = useState(settings.apiUrl);
  const [savedNotice, setSavedNotice] = useState(false);

  // cTrader Open API live feed connection state (credentials kept in memory only)
  const [ctStatus, setCtStatus] = useState<FeedStatusSnapshot | null>(
    marketWsClient.getCTraderStatus()
  );
  const [ctEnv, setCtEnv] = useState<'demo' | 'live'>('demo');
  const [ctAccountId, setCtAccountId] = useState('49364330');
  const [ctClientId, setCtClientId] = useState('');
  const [ctClientSecret, setCtClientSecret] = useState('');
  const [ctAccessToken, setCtAccessToken] = useState('');
  const [ctRefreshToken, setCtRefreshToken] = useState('');
  const [ctSubmitting, setCtSubmitting] = useState(false);
  const [ctFeedback, setCtFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  // Security, 2FA, IP Whitelist & GDPR Compliance state
  const { user, isAuthenticated, refreshToken, logout } = useAuth();
  const [secStatus, setSecStatus] = useState<SecurityStatusSnapshot | null>(null);
  const [auditLogs, setAuditLogs] = useState<SecurityAuditLogRecord[]>([]);
  const [chainValid, setChainValid] = useState(true);
  const [totpSetup, setTotpSetup] = useState<{
    secret: string;
    otpauthUri: string;
  } | null>(null);
  const [totpVerifyCode, setTotpVerifyCode] = useState('');
  const [ipWhitelistText, setIpWhitelistText] = useState('');
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [secBusy, setSecBusy] = useState(false);
  const [secNotice, setSecNotice] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const loadSecurityTelemetry = async () => {
    try {
      const [status, logData] = await Promise.all([
        fetchSecurityStatus(),
        fetchSecurityLogs(12),
      ]);
      setSecStatus(status);
      setIpWhitelistText(status.ipWhitelist.join(', '));
      setAuditLogs(logData.logs);
      setChainValid(logData.chainValid);
    } catch {
      // Ignore initial security telemetry error
    }
  };

  useEffect(() => {
    void loadSecurityTelemetry();
  }, [isAuthenticated]);

  useEffect(() => {
    let active = true;
    void fetchCTraderStatus()
      .then((status: FeedStatusSnapshot) => {
        if (active) setCtStatus(status);
      })
      .catch(() => {
        // Ignore initial status error
      });

    const unsub = marketWsClient.onStatusChange((next) => {
      if (next) setCtStatus(next);
    });

    return () => {
      active = false;
      unsub();
    };
  }, []);

  const handleConnectCTrader = async (e: FormEvent) => {
    e.preventDefault();
    setCtFeedback(null);

    const parsedAccountId = Number.parseInt(ctAccountId.trim(), 10);
    if (!Number.isFinite(parsedAccountId) || parsedAccountId <= 0) {
      setCtFeedback({
        type: 'error',
        message: 'Enter a valid numeric cTrader Account ID (e.g. 49364330).',
      });
      return;
    }

    if (!ctClientId.trim() || !ctClientSecret.trim() || !ctAccessToken.trim()) {
      setCtFeedback({
        type: 'error',
        message: 'Client ID, Client Secret, and Access Token are required.',
      });
      return;
    }

    setCtSubmitting(true);
    try {
      const res = (await connectCTrader({
        clientId: ctClientId.trim(),
        clientSecret: ctClientSecret.trim(),
        accessToken: ctAccessToken.trim(),
        refreshToken: ctRefreshToken.trim() || undefined,
        accountId: parsedAccountId,
        env: ctEnv,
      })) as { status?: FeedStatusSnapshot };

      if (res.status) {
        setCtStatus(res.status);
      }

      // Clear secret fields from browser state after server handshake
      setCtClientSecret('');
      setCtAccessToken('');
      setCtRefreshToken('');

      const snap = (await fetchCTraderAccount()) as {
        connected: boolean;
        balance: number | null;
        leverage: number;
        positions: Position[];
        pendingOrders: PendingOrder[];
      };
      if (snap.connected) {
        syncBrokerSnapshot({
          balance: snap.balance,
          leverage: snap.leverage,
          positions: snap.positions,
          pendingOrders: snap.pendingOrders,
        });
      }

      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['xauusd', 'candles'] }),
        queryClient.invalidateQueries({ queryKey: ['ftmo', 'account'] }),
        queryClient.invalidateQueries({ queryKey: ['trading', 'positions'] }),
      ]);

      marketWsClient.reconnect();
      setCtFeedback({
        type: 'success',
        message: `Connected to cTrader ${ctEnv.toUpperCase()} (${parsedAccountId}) · Streaming live XAUUSD.`,
      });
    } catch (err) {
      setCtFeedback({
        type: 'error',
        message:
          err instanceof Error ? err.message : 'Unable to authenticate with cTrader Open API.',
      });
    } finally {
      setCtSubmitting(false);
    }
  };

  const handleDisconnectCTrader = async () => {
    setCtSubmitting(true);
    setCtFeedback(null);
    try {
      const res = (await disconnectCTrader()) as { status?: FeedStatusSnapshot };
      if (res.status) setCtStatus(res.status);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['xauusd', 'candles'] }),
        queryClient.invalidateQueries({ queryKey: ['ftmo', 'account'] }),
      ]);
      setCtFeedback({
        type: 'success',
        message: 'Disconnected cTrader Open API session. Reverted to spot reference feed.',
      });
    } catch (err) {
      setCtFeedback({
        type: 'error',
        message:
          err instanceof Error ? err.message : 'Failed to disconnect cTrader session.',
      });
    } finally {
      setCtSubmitting(false);
    }
  };

  const handleSave = (e: FormEvent) => {
    e.preventDefault();
    updateSettings({
      defaultLots: Math.max(0.01, Number.parseFloat(defaultLots) || 0.5),
      maxRiskPercent: Math.max(0.25, Number.parseFloat(maxRisk) || 2.0),
      wsUrl,
      apiUrl,
    });
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2500);
  };

  const handleSetup2FA = async () => {
    setSecNotice(null);
    setSecBusy(true);
    try {
      const data = await setupTwoFactorAuth();
      setTotpSetup(data);
    } catch (err) {
      setSecNotice({
        type: 'error',
        message:
          err instanceof Error
            ? err.message
            : 'Sign in first to enroll Two-Factor Authentication.',
      });
    } finally {
      setSecBusy(false);
    }
  };

  const handleVerify2FA = async (e: FormEvent) => {
    e.preventDefault();
    setSecNotice(null);
    setSecBusy(true);
    try {
      await verifyTwoFactorSetup(totpVerifyCode.trim());
      setTotpSetup(null);
      setTotpVerifyCode('');
      await refreshToken().catch(() => {});
      await loadSecurityTelemetry();
      setSecNotice({
        type: 'success',
        message: 'Two-Factor Authentication (TOTP) enabled for sign-ins and trades > $1,000.',
      });
    } catch (err) {
      setSecNotice({
        type: 'error',
        message: err instanceof Error ? err.message : 'Invalid 6-digit code.',
      });
    } finally {
      setSecBusy(false);
    }
  };

  const handleSaveIpWhitelist = async (e: FormEvent) => {
    e.preventDefault();
    setSecNotice(null);
    setSecBusy(true);
    try {
      const ips = ipWhitelistText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const res = await updateTradingIpWhitelist(ips);
      setIpWhitelistText(res.ipWhitelist.join(', '));
      await loadSecurityTelemetry();
      setSecNotice({
        type: 'success',
        message:
          res.ipWhitelist.length > 0
            ? `Trading restricted to ${res.ipWhitelist.length} whitelisted IP rule(s).`
            : 'IP whitelist cleared (trading allowed from all IPs).',
      });
    } catch (err) {
      setSecNotice({
        type: 'error',
        message:
          err instanceof Error ? err.message : 'Unable to save IP whitelist.',
      });
    } finally {
      setSecBusy(false);
    }
  };

  const handleExportGdpr = async () => {
    setSecNotice(null);
    setSecBusy(true);
    try {
      const bundle = await exportGdprData();
      const blob = new Blob([JSON.stringify(bundle, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `AurumDesk-GDPR-Export-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      await loadSecurityTelemetry();
      setSecNotice({
        type: 'success',
        message: 'GDPR personal data & audit archive downloaded.',
      });
    } catch (err) {
      setSecNotice({
        type: 'error',
        message: err instanceof Error ? err.message : 'Export failed.',
      });
    } finally {
      setSecBusy(false);
    }
  };

  const handleDeleteAccount = async () => {
    setSecNotice(null);
    setSecBusy(true);
    try {
      await deleteGdprAccount(deleteConfirmText.trim());
      setDeleteConfirmText('');
      await logout();
      setSecNotice({
        type: 'success',
        message: 'Account and associated PII have been permanently erased.',
      });
    } catch (err) {
      setSecNotice({
        type: 'error',
        message:
          err instanceof Error ? err.message : 'Unable to delete account.',
      });
    } finally {
      setSecBusy(false);
    }
  };

  const isLiveCTrader = Boolean(
    ctStatus?.connected && ctStatus?.accountAuthenticated
  );

  return (
    <div className="max-w-3xl space-y-6">
      {/* cTrader Open API Live Broker Feed */}
      <form
        onSubmit={handleConnectCTrader}
        className="rounded-xl border border-slate-200 dark:border-[#1E2430] bg-white dark:bg-[#101318] p-6 space-y-5"
      >
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 dark:border-[#1E2430] pb-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Link2 className="h-4 w-4 text-[#FFD700]" aria-hidden="true" />
              <span>cTrader Open API Live Feed (XAUUSD)</span>
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Connect your cTrader Open API application and Pepperstone Demo/Live account to stream real-time spot ticks, trendbars, and account balance.
            </p>
          </div>

          <div
            className={cn(
              'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold',
              isLiveCTrader
                ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                : 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
            )}
          >
            <Activity className="h-3 w-3" aria-hidden="true" />
            <span>
              {isLiveCTrader
                ? `cTrader ${ctStatus?.env.toUpperCase()} Live`
                : 'Spot Reference ($3,705)'}
            </span>
          </div>
        </div>

        {/* Live Telemetry Summary when connected or partially configured */}
        {ctStatus?.configured && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 rounded-lg border border-slate-200 dark:border-[#242B38] bg-slate-50 dark:bg-[#0B0E12] p-3 text-xs">
            <div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">Broker / Account</div>
              <div className="mt-0.5 font-mono font-semibold text-slate-900 dark:text-slate-100 truncate">
                {ctStatus.brokerName ?? ctStatus.env} #{ctStatus.accountId ?? '—'}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">Balance</div>
              <div className="mt-0.5 font-mono font-semibold text-[#D97706] dark:text-[#FFD700]">
                {ctStatus.balance !== null
                  ? `${ctStatus.balance.toLocaleString('en-US', { minimumFractionDigits: 2 })} ${ctStatus.currency}`
                  : '—'}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">Symbol Resolved</div>
              <div className="mt-0.5 font-mono font-semibold text-slate-900 dark:text-slate-100">
                {ctStatus.symbolName ?? 'XAUUSD'} {ctStatus.symbolId ? `(#${ctStatus.symbolId})` : ''}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">Leverage</div>
              <div className="mt-0.5 font-mono font-semibold text-slate-900 dark:text-slate-100">
                {ctStatus.leverage ? `1:${ctStatus.leverage}` : '—'}
              </div>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="ct-env"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
            >
              cTrader Environment
            </label>
            <select
              id="ct-env"
              value={ctEnv}
              onChange={(e) => setCtEnv(e.target.value === 'live' ? 'live' : 'demo')}
              className="w-full rounded-lg border border-slate-200 dark:border-[#242B38] bg-slate-50 dark:bg-[#0B0E12] px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:border-[#FFD700] focus:outline-none"
            >
              <option value="demo">Demo (wss://demo.ctraderapi.com:5036)</option>
              <option value="live">Live (wss://live.ctraderapi.com:5036)</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="ct-account-id"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
            >
              cTrader Account ID
            </label>
            <input
              id="ct-account-id"
              type="text"
              value={ctAccountId}
              onChange={(e) => setCtAccountId(e.target.value)}
              placeholder="49364330"
              className="w-full rounded-lg border border-slate-200 dark:border-[#242B38] bg-slate-50 dark:bg-[#0B0E12] px-3 py-2 font-mono text-xs text-slate-900 dark:text-slate-100 focus:border-[#FFD700] focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="ct-client-id"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Open API Client ID
            </label>
            <input
              id="ct-client-id"
              type="text"
              value={ctClientId}
              onChange={(e) => setCtClientId(e.target.value)}
              placeholder="App Client ID"
              autoComplete="off"
              className="w-full rounded-lg border border-slate-200 dark:border-[#242B38] bg-slate-50 dark:bg-[#0B0E12] px-3 py-2 font-mono text-xs text-slate-900 dark:text-slate-100 focus:border-[#FFD700] focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="ct-client-secret"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Open API Client Secret
            </label>
            <input
              id="ct-client-secret"
              type="password"
              value={ctClientSecret}
              onChange={(e) => setCtClientSecret(e.target.value)}
              placeholder="App Secret"
              autoComplete="off"
              className="w-full rounded-lg border border-slate-200 dark:border-[#242B38] bg-slate-50 dark:bg-[#0B0E12] px-3 py-2 font-mono text-xs text-slate-900 dark:text-slate-100 focus:border-[#FFD700] focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="ct-access-token"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
            >
              OAuth Access Token
            </label>
            <input
              id="ct-access-token"
              type="password"
              value={ctAccessToken}
              onChange={(e) => setCtAccessToken(e.target.value)}
              placeholder="Bearer Access Token"
              autoComplete="off"
              className="w-full rounded-lg border border-slate-200 dark:border-[#242B38] bg-slate-50 dark:bg-[#0B0E12] px-3 py-2 font-mono text-xs text-slate-900 dark:text-slate-100 focus:border-[#FFD700] focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="ct-refresh-token"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
            >
              OAuth Refresh Token (Optional)
            </label>
            <input
              id="ct-refresh-token"
              type="password"
              value={ctRefreshToken}
              onChange={(e) => setCtRefreshToken(e.target.value)}
              placeholder="Auto-refresh token"
              autoComplete="off"
              className="w-full rounded-lg border border-slate-200 dark:border-[#242B38] bg-slate-50 dark:bg-[#0B0E12] px-3 py-2 font-mono text-xs text-slate-900 dark:text-slate-100 focus:border-[#FFD700] focus:outline-none"
            />
          </div>
        </div>

        <div className="flex items-start gap-2 rounded-lg bg-slate-50 dark:bg-[#0B0E12] border border-slate-200 dark:border-[#242B38] px-3 py-2 text-[11px] text-slate-500 dark:text-slate-400">
          <ShieldCheck className="h-4 w-4 text-emerald-500 shrink-0 mt-0.5" aria-hidden="true" />
          <span>
            Credentials are transmitted securely to the server bridge only and are never saved in browser storage. For permanent auto-connect on boot, set CTRADER_CLIENT_ID, CTRADER_CLIENT_SECRET, CTRADER_ACCESS_TOKEN, CTRADER_REFRESH_TOKEN, and CTRADER_ACCOUNT_ID in Secrets.
          </span>
        </div>

        {(ctFeedback || ctStatus?.lastError) && (
          <div
            className={cn(
              'flex items-center gap-2 rounded-lg px-3 py-2 text-xs',
              ctFeedback?.type === 'success' && !ctStatus?.lastError
                ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                : 'bg-red-500/10 text-red-600 dark:text-red-400'
            )}
          >
            {ctFeedback?.type === 'success' && !ctStatus?.lastError ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : (
              <XCircle className="h-4 w-4 shrink-0" />
            )}
            <span>{ctFeedback?.message ?? ctStatus?.lastError}</span>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
          {ctStatus?.configured && (
            <button
              type="button"
              onClick={handleDisconnectCTrader}
              disabled={ctSubmitting}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-[#2a2a2a] px-3 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:border-red-500/40 hover:text-red-500 transition-colors disabled:opacity-50"
            >
              <Unplug className="h-3.5 w-3.5" />
              <span>Disconnect</span>
            </button>
          )}
          <button
            type="submit"
            disabled={ctSubmitting}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#FFD700] px-4 py-2 text-xs font-semibold text-[#090B0E] hover:bg-[#F5B800] transition-colors disabled:opacity-50"
          >
            {ctSubmitting && <RefreshCw className="h-3.5 w-3.5 animate-spin" />}
            <span>{isLiveCTrader ? 'Reconnect cTrader Feed' : 'Connect cTrader Feed'}</span>
          </button>
        </div>
      </form>

      <form
        onSubmit={handleSave}
        className="rounded-xl border border-slate-200 dark:border-[#1E2430] bg-white dark:bg-[#101318] p-6 space-y-6"
      >
        <div className="border-b border-slate-200 dark:border-[#1E2430] pb-4">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Execution &amp; Feed Preferences
          </h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Configure default XAUUSD risk sizing, WebSocket streams, and visual theme.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="default-lots"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Default Order Volume (Lots)
            </label>
            <input
              id="default-lots"
              type="number"
              step="0.01"
              value={defaultLots}
              onChange={(e) => setDefaultLots(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-[#242B38] bg-slate-50 dark:bg-[#0B0E12] px-3 py-2 font-mono text-sm tabular-nums text-slate-900 dark:text-slate-100 focus:border-[#FFD700] focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="max-risk"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Max Risk Per Trade (%)
            </label>
            <input
              id="max-risk"
              type="number"
              step="0.25"
              value={maxRisk}
              onChange={(e) => setMaxRisk(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-[#242B38] bg-slate-50 dark:bg-[#0B0E12] px-3 py-2 font-mono text-sm tabular-nums text-slate-900 dark:text-slate-100 focus:border-[#FFD700] focus:outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4">
          <div>
            <label
              htmlFor="ws-url"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
            >
              WebSocket Feed Endpoint
            </label>
            <input
              id="ws-url"
              type="text"
              value={wsUrl}
              onChange={(e) => setWsUrl(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-[#242B38] bg-slate-50 dark:bg-[#0B0E12] px-3 py-2 font-mono text-xs text-slate-900 dark:text-slate-100 focus:border-[#FFD700] focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="api-url"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
            >
              REST Market API Base URL
            </label>
            <input
              id="api-url"
              type="text"
              value={apiUrl}
              onChange={(e) => setApiUrl(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-[#242B38] bg-slate-50 dark:bg-[#0B0E12] px-3 py-2 font-mono text-xs text-slate-900 dark:text-slate-100 focus:border-[#FFD700] focus:outline-none"
            />
          </div>
        </div>

        {/* Toggle Switches */}
        <div className="space-y-4 pt-2 border-t border-slate-200 dark:border-[#1E2430]">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-xs font-medium text-slate-900 dark:text-slate-100">
                Dark Trading Theme
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Obsidian dark surface palette with #FFD700 bullion accents
              </div>
            </div>
            <Switch.Root
              checked={theme === 'dark'}
              onCheckedChange={(checked) => setTheme(checked ? 'dark' : 'light')}
              aria-label="Toggle dark trading theme"
              className={cn(
                'relative h-6 w-11 rounded-full transition-colors cursor-pointer',
                theme === 'dark' ? 'bg-[#FFD700]' : 'bg-slate-300'
              )}
            >
              <Switch.Thumb
                className={cn(
                  'block h-5 w-5 rounded-full bg-[#090B0E] transition-transform',
                  theme === 'dark' ? 'translate-x-5' : 'translate-x-0.5'
                )}
              />
            </Switch.Root>
          </div>

          <div className="flex items-center justify-between">
            <div>
              <div className="text-xs font-medium text-slate-900 dark:text-slate-100">
                Require Order Confirmation
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Prompt before routing market executions over 2.00 lots
              </div>
            </div>
            <Switch.Root
              checked={settings.confirmOrders}
              onCheckedChange={(checked) =>
                updateSettings({ confirmOrders: checked })
              }
              aria-label="Toggle order confirmation"
              className={cn(
                'relative h-6 w-11 rounded-full transition-colors cursor-pointer',
                settings.confirmOrders
                  ? 'bg-[#FFD700]'
                  : 'bg-slate-300 dark:bg-[#242B38]'
              )}
            >
              <Switch.Thumb
                className={cn(
                  'block h-5 w-5 rounded-full bg-white dark:bg-[#090B0E] transition-transform',
                  settings.confirmOrders ? 'translate-x-5' : 'translate-x-0.5'
                )}
              />
            </Switch.Root>
          </div>
        </div>

        <div className="flex items-center justify-between pt-2">
          <span className="text-xs text-emerald-600 dark:text-emerald-400">
            {savedNotice ? 'Preferences saved.' : ''}
          </span>
          <button
            type="submit"
            className="rounded-lg bg-[#FFD700] px-4 py-2 text-xs font-semibold text-[#090B0E] hover:bg-[#F5B800] transition-colors"
          >
            Save Preferences
          </button>
        </div>
      </form>

      {/* Security Hardening, 2FA, IP Whitelist & GDPR Compliance */}
      <div className="rounded-xl border border-slate-200 dark:border-[#1E2430] bg-white dark:bg-[#101318] p-6 space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 dark:border-[#1E2430] pb-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Lock className="h-4 w-4 text-[#FFD700]" aria-hidden="true" />
              <span>Security, 2FA &amp; GDPR Compliance</span>
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Manage mandatory trader 2FA, trading IP allowlists, immutable audit verification, and GDPR data portability/erasure.
            </p>
          </div>
          <span
            className={cn(
              'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold',
              chainValid
                ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                : 'bg-red-500/15 text-red-600 dark:text-red-400'
            )}
          >
            <ShieldCheck className="h-3 w-3" aria-hidden="true" />
            <span>
              {chainValid
                ? `Audit Chain Verified (${secStatus?.auditEntryCount ?? auditLogs.length})`
                : 'Audit Chain Alert'}
            </span>
          </span>
        </div>

        {secNotice && (
          <div
            role="status"
            className={cn(
              'flex items-center gap-2 rounded-lg px-3 py-2 text-xs',
              secNotice.type === 'success'
                ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                : 'bg-red-500/10 text-red-600 dark:text-red-400'
            )}
          >
            {secNotice.type === 'success' ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : (
              <XCircle className="h-4 w-4 shrink-0" />
            )}
            <span>{secNotice.message}</span>
          </div>
        )}

        {/* Two-Factor Authentication (TOTP) */}
        <div className="rounded-lg border border-slate-200 dark:border-[#242B38] bg-slate-50 dark:bg-[#0B0E12] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                <KeyRound className="h-3.5 w-3.5 text-[#FFD700]" />
                <span>Two-Factor Authentication (TOTP)</span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                Required for trader accounts and trades exceeding $1,000 notional when enabled.
              </p>
            </div>
            <span
              className={cn(
                'rounded px-2 py-0.5 font-mono text-[11px] font-semibold',
                user?.totpEnabled || secStatus?.totpEnabled
                  ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                  : 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
              )}
            >
              {user?.totpEnabled || secStatus?.totpEnabled
                ? '2FA Active'
                : isAuthenticated
                ? '2FA Not Enrolled'
                : 'Sign In to Enroll'}
            </span>
          </div>

          {!totpSetup ? (
            <button
              type="button"
              disabled={secBusy || !isAuthenticated || Boolean(user?.totpEnabled)}
              onClick={() => void handleSetup2FA()}
              className="rounded-lg border border-slate-200 dark:border-[#2a2a2a] bg-white dark:bg-[#101318] px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-[#FFD700] disabled:opacity-50"
            >
              {user?.totpEnabled ? 'Authenticator Configured' : 'Configure TOTP 2FA'}
            </button>
          ) : (
            <form onSubmit={handleVerify2FA} className="space-y-3 pt-1">
              <div className="rounded border border-slate-200 dark:border-[#242B38] bg-white dark:bg-[#101318] p-2.5 text-[11px] space-y-1">
                <div className="text-slate-500">Manual TOTP Secret (Base32):</div>
                <div className="font-mono font-semibold text-[#D97706] dark:text-[#FFD700] break-all">
                  {totpSetup.secret}
                </div>
                <div className="text-[10px] text-slate-400 break-all">
                  {totpSetup.otpauthUri}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  required
                  placeholder="Enter 6-digit code"
                  value={totpVerifyCode}
                  onChange={(e) =>
                    setTotpVerifyCode(e.target.value.replace(/\D/g, '').slice(0, 6))
                  }
                  className="w-40 rounded-lg border border-slate-200 dark:border-[#242B38] bg-white dark:bg-[#101318] px-3 py-1.5 font-mono text-xs text-slate-900 dark:text-slate-100 focus:border-[#FFD700] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={secBusy}
                  className="rounded-lg bg-[#FFD700] px-3 py-1.5 text-xs font-semibold text-[#090B0E] hover:bg-[#F5B800]"
                >
                  Verify &amp; Activate
                </button>
              </div>
            </form>
          )}
        </div>

        {/* Trading IP Whitelist */}
        <form
          onSubmit={handleSaveIpWhitelist}
          className="rounded-lg border border-slate-200 dark:border-[#242B38] bg-slate-50 dark:bg-[#0B0E12] p-4 space-y-2.5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label
              htmlFor="ip-whitelist-input"
              className="text-xs font-semibold text-slate-900 dark:text-slate-100"
            >
              Trading IP Whitelist (Comma-Separated IPs or CIDRs)
            </label>
            <span className="font-mono text-[11px] text-slate-500">
              Current IP: {secStatus?.clientIp ?? '127.0.0.1'}
            </span>
          </div>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              id="ip-whitelist-input"
              type="text"
              value={ipWhitelistText}
              onChange={(e) => setIpWhitelistText(e.target.value)}
              placeholder="e.g. 127.0.0.1, 203.0.113.10/32 (leave empty to allow all)"
              className="flex-1 rounded-lg border border-slate-200 dark:border-[#242B38] bg-white dark:bg-[#101318] px-3 py-1.5 font-mono text-xs text-slate-900 dark:text-slate-100 focus:border-[#FFD700] focus:outline-none"
            />
            <button
              type="submit"
              disabled={secBusy}
              className="rounded-lg border border-slate-200 dark:border-[#2a2a2a] bg-white dark:bg-[#101318] px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-[#FFD700]"
            >
              Save IP Rules
            </button>
          </div>
        </form>

        {/* Immutable Hash-Chained Audit Log */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
              Recent Immutable Security &amp; Trade Audit Events
            </span>
            <button
              type="button"
              onClick={() => void loadSecurityTelemetry()}
              className="text-[11px] font-medium text-[#B45309] dark:text-[#FFD700] hover:underline"
            >
              Refresh
            </button>
          </div>
          <div className="max-h-44 overflow-y-auto rounded-lg border border-slate-200 dark:border-[#242B38] bg-slate-50 dark:bg-[#0B0E12] divide-y divide-slate-200 dark:divide-[#1E2430] text-[11px]">
            {auditLogs.length === 0 ? (
              <div className="px-3 py-3 text-slate-500">
                No security or trade audit events recorded in this session yet.
              </div>
            ) : (
              auditLogs.map((entry) => (
                <div
                  key={entry.id}
                  className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 font-mono"
                >
                  <div className="flex items-center gap-2">
                    <span className="text-slate-400">#{entry.sequence}</span>
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      {entry.action}
                    </span>
                    <span className="text-slate-500">({entry.ip})</span>
                  </div>
                  <div className="flex items-center gap-2 text-[10px] text-slate-400">
                    <span>{entry.hash.slice(0, 12)}…</span>
                    <span>{entry.timestamp.slice(11, 19)}Z</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* GDPR Export & Right to Erasure */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-200 dark:border-[#1E2430]">
          <div className="rounded-lg border border-slate-200 dark:border-[#242B38] bg-slate-50 dark:bg-[#0B0E12] p-3.5 space-y-2">
            <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
              GDPR Article 20 · Data Export
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Download your account profile, security configuration, and audit trail in JSON format.
            </p>
            <button
              type="button"
              disabled={secBusy}
              onClick={() => void handleExportGdpr()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-[#2a2a2a] bg-white dark:bg-[#101318] px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-[#FFD700]"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Export My Data (JSON)</span>
            </button>
          </div>

          <div className="rounded-lg border border-red-500/25 bg-red-500/5 p-3.5 space-y-2">
            <div className="text-xs font-semibold text-red-600 dark:text-red-400">
              GDPR Article 17 · Right to Erasure
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Type <span className="font-mono font-semibold">DELETE</span> to permanently erase your signed-in account.
            </p>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={deleteConfirmText}
                onChange={(e) => setDeleteConfirmText(e.target.value)}
                placeholder="Type DELETE"
                className="w-28 rounded-lg border border-slate-200 dark:border-[#242B38] bg-white dark:bg-[#101318] px-2.5 py-1 font-mono text-xs text-slate-900 dark:text-slate-100 focus:border-red-500 focus:outline-none"
              />
              <button
                type="button"
                disabled={secBusy || deleteConfirmText.trim() !== 'DELETE' || !isAuthenticated}
                onClick={() => void handleDeleteAccount()}
                className="inline-flex items-center gap-1 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-40"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Delete Account</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
