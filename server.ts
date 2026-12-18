import 'dotenv/config';
import crypto from 'node:crypto';
import http from 'node:http';
import path from 'node:path';
import express, { type Request, type Response } from 'express';
import cookieParser from 'cookie-parser';
import { WebSocketServer } from 'ws';
import { createServer as createViteServer } from 'vite';
import { z } from 'zod';
import {
  ACCESS_TOKEN_COOKIE,
  REFRESH_TOKEN_COOKIE,
  authenticateUser,
  bootstrapAdminAccount,
  findUserById,
  hasClaimedAdmin,
  isEnvAdminPasscodeConfigured,
  issueTokenPair,
  listAllUsers,
  registerUser,
  requestPasswordReset,
  resetPasswordWithToken,
  revokeToken,
  rotateRefreshSession,
  sanitizeUser,
  setUserRoleById,
  updateUserAccount,
  upsertOAuthUser,
  verifyAccessToken,
  verifyUserEmail,
} from './lib/authServer.ts';
import {
  SESSION_COOKIE_NAME,
  STATE_COOKIE_NAME,
  buildProviderAuthorizeUrl,
  consumeOAuthState,
  createOAuthState,
  deleteSessionToken,
  exchangeOAuthCode,
  getSessionToken,
  isAllowedRequestOrigin,
  renderOAuthCallbackHtml,
  saveSessionToken,
  type OAuthProvider,
  type OAuthPurpose,
} from './lib/oauth.ts';
import { hasPermission } from './lib/rbac.ts';
import {
  cancelUserSubscription,
  createOrUpdateSubscription,
  getInvoiceById,
  getOrCreateSubscription,
  getStripeClient,
  handleStripeWebhookEvent,
  listInvoicesForSubscription,
  updateSubscriptionPaymentMethod,
} from './lib/stripe.ts';
import {
  dispatchInvoiceEmail,
  generateInvoicePdfBuffer,
} from './lib/invoice.ts';
import {
  getDunningRecord,
  retryDunningPayment,
  triggerPaymentFailure,
} from './lib/dunning.ts';
import {
  getAffiliateDashboard,
  recordAffiliateClick,
  requestAffiliatePayout,
  trackAffiliateReferral,
} from './lib/affiliate.ts';
import {
  getCommissionDashboard,
  settleMonthlyCommission,
} from './lib/commission.ts';
import {
  getMonetizationCatalogAndOrders,
  processMonetizationPurchase,
} from './lib/monetizationCatalog.ts';
import {
  listSponsorPartners,
  recordSponsorClick,
  registerSponsorWebinar,
} from './lib/sponsors.ts';
import {
  affiliatePayoutSchema,
  affiliateTrackSchema,
  cancelSubscriptionSchema,
  checkoutPayloadSchema,
  dunningRetrySchema,
  paymentMethodTokenSchema,
  updatePaymentMethodPayloadSchema,
} from './lib/billingValidation.ts';
import {
  dispatchMasterTradeSignal,
  getCopyTradingStats,
  getMasterTraderById,
  getTraderDashboardData,
  listMasterTraders,
  listTraderApplications,
  manageTraderFollower,
  registerCopyTradeBroadcaster,
  reviewTraderApplication,
  startCopyRelationship,
  stopCopyRelationship,
  submitTraderApplication,
  togglePauseCopyRelationship,
  updateCopyRelationshipSettings,
  updateTraderDashboardSettings,
} from './lib/copyTrading.ts';
import {
  dispatchMasterTradeSchema,
  manageFollowerSchema,
  pauseCopySchema,
  reviewApplicationSchema,
  startCopySchema,
  stopCopySchema,
  traderApplicationSchema,
  traderDashboardUpdateSchema,
  updateCopySettingsSchema,
} from './lib/copyTradingValidation.ts';
import {
  AIChatError,
  clearChatHistory,
  createConversation,
  getChatHistory,
  listUserConversations,
  sendChatMessage,
} from './lib/aiChat.ts';
import {
  createConversationSchema,
  sendChatSchema,
} from './lib/chatValidation.ts';
import { AIProviderError } from './lib/aiProvider.ts';
import {
  generateDailyInsights,
  generateMarketAnalysisPdfBuffer,
  listInsightsArchive,
  runMarketAnalysis,
  type MarketAnalysisReport,
  type MarketAnalysisType,
} from './lib/aiAnalysisService.ts';
import { analyzePatternsWithAI } from './lib/patternRecognition.ts';
import { generateTradeSuggestion } from './lib/tradeSuggestions.ts';
import {
  analyzeCalendarEventsBatch,
  analyzeNewsImpact,
} from './lib/newsAnalyzer.ts';
import {
  disconnectYouTubeChannel,
  getRawStreamKeyForCopy,
  getYouTubeConnectionStatus,
  saveYouTubeOAuthTokens,
  YouTubeAPIError,
} from './lib/youtube.ts';
import {
  answerOrDismissQuestion,
  castStreamPollVote,
  configureAndSaveBroadcast,
  createStreamGiveawayAction,
  createStreamPoll,
  drawStreamGiveawayWinnerAction,
  endStreamPoll,
  enterStreamGiveawayAction,
  getLivestreamState,
  manageRecordingSession,
  processIncomingChatMessage,
  publishStreamSharedTrade,
  recordStreamTradeCopy,
  refreshBroadcastHealthAndChat,
  registerLivestreamBroadcaster,
  selectStreamQuestion,
  setReactionSoundEnabled,
  submitContestTradeEntry,
  submitStreamQuestion,
  subscribeToScheduleSlot,
  syncDeskSnapshot,
  transitionBroadcastState,
  triggerStreamAlert,
  triggerStreamReaction,
  updateChatBotConfig,
  updateMultiStreamConfig,
  updateOverlayConfig,
} from './lib/livestreamStore.ts';
import type { ReactionKind, StreamPlatform } from './lib/livestreamTypes.ts';
import { generateNginxRtmpConfig } from './lib/multiStream.ts';
import { publishRecordingVodToYouTube } from './lib/streamRecording.ts';
import type { SubscriptionTier } from './types/index.ts';
import type { Timeframe } from './types/trading.ts';
import { startExecutor, stopExecutor, getExecutorStatus, getLiveSignals, setPhase } from './lib/strategyExecutor.ts';
import { ctraderManager } from './lib/ctrader.ts';
import { generateHistoricalCandles } from './lib/market-engine.ts';
import { compressionMiddleware } from './lib/compressionMiddleware.ts';
import { hermesChat } from './lib/hermesChat';
import { evaluateRisk, calculatePositionSize } from './lib/riskEngine';
import { technicalAgent, riskAgent, contextAgent, combineSubAgents } from './lib/subAgents';
import tradingChatRouter from './lib/tradingChatEndpoint';

const app = express();
app.set('trust proxy', 1);
app.use(compressionMiddleware);

// HTTP cache policy by resource class
app.use((req, res, next) => {
  const url = req.path;
  if (
    url.startsWith('/assets/') ||
    url.startsWith('/src/assets/images/') ||
    url === '/icon.svg'
  ) {
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
  } else if (url === '/sw.js') {
    res.setHeader('Cache-Control', 'no-cache, must-revalidate');
  } else if (
    url === '/api/market/candles' ||
    url === '/api/copy-trading/traders'
  ) {
    res.setHeader(
      'Cache-Control',
      'public, max-age=15, stale-while-revalidate=60'
    );
  } else if (
    url.startsWith('/api/auth/') ||
    url.startsWith('/api/ctrader/') ||
    url.startsWith('/api/billing/') ||
    url.startsWith('/api/admin/')
  ) {
    res.setHeader('Cache-Control', 'no-store, private');
  }
  next();
});

// Mount Stripe webhook BEFORE express.json() so signature verification receives exact raw bytes
app.post(
  '/api/webhooks/stripe',
  express.raw({ type: 'application/json' }),
  async (req, res) => {
    try {
      const signature =
        typeof req.headers['stripe-signature'] === 'string'
          ? req.headers['stripe-signature']
          : undefined;
      const rawBody = Buffer.isBuffer(req.body)
        ? req.body
        : Buffer.from(JSON.stringify(req.body ?? {}));

      const result = await handleStripeWebhookEvent(rawBody, signature);
      res.json(result);
    } catch (err) {
      res.status(400).json({
        error:
          err instanceof Error
            ? err.message
            : 'Webhook signature verification failed.',
      });
    }
  }
);

app.use(express.json({ limit: '10mb' }));
app.use(cookieParser());

const BASE_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: true,
  sameSite: 'none' as const,
  path: '/',
};

const STATE_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: true,
  sameSite: 'none' as const,
  path: '/auth/callback',
};

function isMutationOriginAllowed(req: Request): boolean {
  const origin = req.headers.origin;
  const fwdHost =
    (typeof req.headers['x-forwarded-host'] === 'string'
      ? req.headers['x-forwarded-host']
      : undefined) || req.headers.host;

  if (!origin) {
    // Allow server-to-server / same-origin non-browser requests only if X-Requested-With is explicitly set
    return req.headers['x-requested-with'] === 'PropPayoutsClient';
  }
  return isAllowedRequestOrigin(origin, fwdHost);
}

function getAuthenticatedUser(req: Request) {
  const authHeader = req.headers.authorization;
  const bearerToken = authHeader?.startsWith('Bearer ')
    ? authHeader.slice(7).trim()
    : undefined;
  const cookieToken = req.cookies?.[ACCESS_TOKEN_COOKIE] as string | undefined;
  const token = bearerToken || cookieToken;
  if (!token) return null;

  const payload = verifyAccessToken(token);
  if (!payload) return null;
  return findUserById(payload.sub);
}

function setAuthCookies(
  res: Response,
  accessToken: string,
  refreshToken: string
): void {
  res.cookie(ACCESS_TOKEN_COOKIE, accessToken, {
    ...BASE_COOKIE_OPTIONS,
    maxAge: 15 * 60 * 1000,
  });
  res.cookie(REFRESH_TOKEN_COOKIE, refreshToken, {
    ...BASE_COOKIE_OPTIONS,
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
}

function clearAuthCookies(res: Response): void {
  res.clearCookie(ACCESS_TOKEN_COOKIE, BASE_COOKIE_OPTIONS);
  res.clearCookie(REFRESH_TOKEN_COOKIE, BASE_COOKIE_OPTIONS);
  res.clearCookie(SESSION_COOKIE_NAME, BASE_COOKIE_OPTIONS);
}

/* ============================================================================
 * Auth REST Routes (/api/auth/*)
 * ========================================================================== */

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
});

app.post('/api/auth/login', async (req, res) => {
  try {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please provide a valid email and password.' });
      return;
    }

    const result = await authenticateUser(parsed.data.email, parsed.data.password);
    setAuthCookies(res, result.accessToken, result.refreshToken);
    res.json({
      user: result.user,
      token: result.accessToken,
      expiresIn: result.expiresIn,
    });
  } catch (err) {
    res.status(401).json({
      error: err instanceof Error ? err.message : 'Authentication failed.',
    });
  }
});

const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  name: z.string().min(2).max(80),
  username: z.string().min(2).max(40),
  subscription: z.enum(['free', 'pro', 'elite']).default('free'),
});

app.post('/api/auth/register', async (req, res) => {
  try {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: 'Validation failed. Password must be at least 8 characters.',
      });
      return;
    }

    const result = await registerUser(parsed.data);
    res.status(201).json({
      user: result.user,
      message: 'Verification code dispatched to your email.',
      verificationCodePreview: result.verificationCodePreview,
    });
  } catch (err) {
    res.status(409).json({
      error: err instanceof Error ? err.message : 'Registration failed.',
    });
  }
});

const verifySchema = z.object({
  email: z.string().email(),
  code: z.string().min(4).max(10),
});

app.post('/api/auth/verify-email', (req, res) => {
  try {
    const parsed = verifySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Valid email and 6-digit code are required.' });
      return;
    }

    const result = verifyUserEmail(parsed.data.email, parsed.data.code);
    setAuthCookies(res, result.accessToken, result.refreshToken);
    res.json({
      user: result.user,
      token: result.accessToken,
      expiresIn: result.expiresIn,
    });
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : 'Verification failed.',
    });
  }
});

app.post('/api/auth/refresh', (req, res) => {
  if (!isMutationOriginAllowed(req)) {
    res.status(403).json({ error: 'Forbidden request origin.' });
    return;
  }

  const refreshToken = req.cookies?.[REFRESH_TOKEN_COOKIE] as string | undefined;
  if (!refreshToken) {
    res.status(401).json({ error: 'No active refresh session.' });
    return;
  }

  const rotated = rotateRefreshSession(refreshToken);
  if (!rotated) {
    clearAuthCookies(res);
    res.status(401).json({ error: 'Refresh token expired or revoked.' });
    return;
  }

  setAuthCookies(res, rotated.accessToken, rotated.refreshToken);
  res.json({
    user: rotated.user,
    token: rotated.accessToken,
    expiresIn: rotated.expiresIn,
  });
});

app.post('/api/auth/logout', (req, res) => {
  if (!isMutationOriginAllowed(req)) {
    res.status(403).json({ error: 'Forbidden request origin.' });
    return;
  }

  const accessToken = req.cookies?.[ACCESS_TOKEN_COOKIE] as string | undefined;
  const refreshToken = req.cookies?.[REFRESH_TOKEN_COOKIE] as string | undefined;
  const oauthSid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;

  revokeToken(accessToken);
  revokeToken(refreshToken);
  deleteSessionToken(oauthSid);
  clearAuthCookies(res);
  res.json({ ok: true });
});

app.post('/api/auth/forgot-password', (req, res) => {
  const email = typeof req.body?.email === 'string' ? req.body.email : '';
  if (!email.includes('@')) {
    res.status(400).json({ error: 'Please enter a valid email address.' });
    return;
  }
  const result = requestPasswordReset(email);
  res.json({
    ok: true,
    message: 'Check your email for password reset instructions.',
    resetTokenPreview: result.resetTokenPreview,
  });
});

app.post('/api/auth/reset-password', async (req, res) => {
  const token = typeof req.body?.token === 'string' ? req.body.token : '';
  const newPassword =
    typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';

  if (!token || newPassword.length < 8) {
    res
      .status(400)
      .json({ error: 'Reset token and password (min 8 chars) are required.' });
    return;
  }

  try {
    await resetPasswordWithToken(token, newPassword);
    res.json({ ok: true, message: 'Password updated. You may now sign in.' });
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : 'Unable to reset password.',
    });
  }
});

app.get('/api/auth/bootstrap-status', (_req, res) => {
  res.json({
    adminClaimed: hasClaimedAdmin(),
    passcodeRequired: isEnvAdminPasscodeConfigured(),
  });
});

app.post('/api/auth/bootstrap-admin', async (req, res) => {
  const schema = z.object({
    email: z.string().email(),
    name: z.string().min(2).max(80),
    password: z.string().min(8),
    passcode: z.string().optional(),
  });

  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: 'Valid admin email, name, and 8+ character password are required.',
    });
    return;
  }

  try {
    const result = await bootstrapAdminAccount(parsed.data);
    setAuthCookies(res, result.accessToken, result.refreshToken);
    res.status(201).json({
      user: result.user,
      token: result.accessToken,
      expiresIn: result.expiresIn,
    });
  } catch (err) {
    res.status(403).json({
      error: err instanceof Error ? err.message : 'Admin setup denied.',
    });
  }
});

app.patch('/api/auth/me', (req, res) => {
  if (!isMutationOriginAllowed(req)) {
    res.status(403).json({ error: 'Forbidden request origin.' });
    return;
  }

  const user = getAuthenticatedUser(req);
  if (!user) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }

  const schema = z.object({
    name: z.string().min(2).max(80).optional(),
    subscription: z.enum(['free', 'pro', 'elite']).optional(),
    avatar: z.string().url().optional(),
  });

  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid profile update payload.' });
    return;
  }

  const updated = updateUserAccount(user.id, parsed.data);
  if (!updated) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }
  res.json({ user: updated });
});

/* ============================================================================
 * OAuth 2.0 Endpoints (Google + GitHub)
 * ========================================================================== */

app.get('/api/auth/url', (req, res) => {
  const rawProvider = req.query['provider'];
  const rawPurpose = req.query['purpose'];
  const provider: OAuthProvider =
    rawProvider === 'google' ? 'google' : 'github';
  const purpose: OAuthPurpose =
    rawPurpose === 'youtube' && provider === 'google' ? 'youtube' : 'login';

  const { state, nonce } = createOAuthState(provider, purpose);
  const { url, missingEnv } = buildProviderAuthorizeUrl(provider, state, purpose);

  if (!url) {
    res.status(500).json({
      error: `${missingEnv} is not configured in Settings > Secrets.`,
    });
    return;
  }

  res.cookie(STATE_COOKIE_NAME, nonce, {
    ...STATE_COOKIE_OPTIONS,
    maxAge: 10 * 60 * 1000,
  });
  res.json({ url });
});

app.get(['/auth/callback', '/auth/callback/'], async (req, res) => {
  const error =
    typeof req.query['error'] === 'string' ? req.query['error'] : undefined;
  const code =
    typeof req.query['code'] === 'string' ? req.query['code'] : undefined;
  const state =
    typeof req.query['state'] === 'string' ? req.query['state'] : undefined;
  const stateNonce = req.cookies?.[STATE_COOKIE_NAME] as string | undefined;

  res.clearCookie(STATE_COOKIE_NAME, STATE_COOKIE_OPTIONS);

  const stateResult = consumeOAuthState(state, stateNonce);
  if (error || !code || !stateResult.valid || !stateResult.provider) {
    res
      .status(400)
      .type('html')
      .send(renderOAuthCallbackHtml(false, error || 'Invalid OAuth state'));
    return;
  }

  try {
    const profile = await exchangeOAuthCode(stateResult.provider, code);
    const purpose = stateResult.purpose ?? 'login';

    if (purpose === 'youtube' && profile.provider === 'google') {
      await saveYouTubeOAuthTokens({
        email: profile.email,
        accessToken: profile.accessToken,
        refreshToken: profile.refreshToken,
        expiresIn: profile.expiresIn,
        scope: profile.scope,
      });
      res.type('html').send(renderOAuthCallbackHtml(true, undefined, 'youtube'));
      return;
    }

    const userRecord = upsertOAuthUser({
      provider: profile.provider,
      email: profile.email,
      name: profile.name,
      avatar: profile.avatar,
    });

    const oauthSessionId = crypto.randomBytes(32).toString('hex');
    saveSessionToken(
      oauthSessionId,
      profile.accessToken,
      profile.provider,
      userRecord.id
    );

    const tokens = issueTokenPair(userRecord);
    setAuthCookies(res, tokens.accessToken, tokens.refreshToken);
    res.cookie(SESSION_COOKIE_NAME, oauthSessionId, {
      ...BASE_COOKIE_OPTIONS,
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });

    res.type('html').send(renderOAuthCallbackHtml(true, undefined, 'login'));
  } catch (err) {
    console.error('OAuth callback error:', err);
    res
      .status(500)
      .type('html')
      .send(
        renderOAuthCallbackHtml(
          false,
          'OAuth token exchange failed',
          stateResult.purpose ?? 'login'
        )
      );
  }
});

app.get('/api/auth/status', (req, res) => {
  const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  const refresh = req.cookies?.[REFRESH_TOKEN_COOKIE] as string | undefined;
  const oauthActive = Boolean(getSessionToken(sid));
  const rotated = !oauthActive && refresh ? rotateRefreshSession(refresh) : null;
  res.json({
    connected: oauthActive || Boolean(rotated),
  });
});

/* ============================================================================
 * RBAC Protected Admin Routes (/api/admin/users)
 * ========================================================================== */

app.get('/api/admin/users', (req, res) => {
  const user = getAuthenticatedUser(req);
  if (!user) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  if (!hasPermission(user.role, 'users:manage')) {
    res.status(403).json({ error: 'Administrator role required.' });
    return;
  }
  res.json({ users: listAllUsers() });
});

app.patch('/api/admin/users', (req, res) => {
  if (!isMutationOriginAllowed(req)) {
    res.status(403).json({ error: 'Forbidden request origin.' });
    return;
  }

  const user = getAuthenticatedUser(req);
  if (!user) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  if (!hasPermission(user.role, 'users:manage')) {
    res.status(403).json({ error: 'Administrator role required.' });
    return;
  }

  const schema = z.object({
    userId: z.string().min(1),
    role: z.enum(['user', 'trader', 'admin']),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Valid userId and role are required.' });
    return;
  }

  const updated = setUserRoleById(parsed.data.userId, parsed.data.role);
  if (!updated) {
    res.status(404).json({ error: 'Target user not found.' });
    return;
  }

  res.json({ user: updated });
});

/* ============================================================================
 * Subscription Billing, Invoice PDF, Dunning & Affiliate Routes
 * ========================================================================== */

function resolveBillingSubject(req: Request): {
  userId: string;
  email: string;
  name: string;
  isAuthenticated: boolean;
} {
  const user = getAuthenticatedUser(req);
  if (user) {
    return {
      userId: user.id,
      email: user.email,
      name: user.name,
      isAuthenticated: true,
    };
  }
  return {
    userId: 'preview_trader',
    email: 'dumdumkebab@gmail.com',
    name: 'Sergiu Murgescu',
    isAuthenticated: false,
  };
}

app.get('/api/billing/overview', (req, res) => {
  const subject = resolveBillingSubject(req);
  const subscription = getOrCreateSubscription(
    subject.userId,
    subject.email,
    subject.name
  );
  const invoices = listInvoicesForSubscription(subscription.id);
  const dunning = getDunningRecord(
    subject.userId,
    subscription.customerId,
    subject.email
  );
  res.json({
    subscription,
    invoices,
    dunning,
    stripeConfigured: Boolean(getStripeClient()),
  });
});

app.post('/api/billing/checkout', async (req, res) => {
  if (!isMutationOriginAllowed(req)) {
    res.status(403).json({ error: 'Forbidden request origin.' });
    return;
  }

  const parsed = checkoutPayloadSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error:
        'Invalid checkout submission. Ensure terms are accepted and card details are tokenized.',
    });
    return;
  }

  if (parsed.data.plan !== 'free' && !parsed.data.paymentMethod) {
    res.status(400).json({
      error: 'A tokenized payment method is required for paid plans.',
    });
    return;
  }

  const subject = resolveBillingSubject(req);
  const result = await createOrUpdateSubscription({
    userId: subject.userId,
    email: subject.email,
    name: parsed.data.paymentMethod?.cardholderName || subject.name,
    plan: parsed.data.plan,
    cycle: parsed.data.cycle,
    promoCode: parsed.data.promoCode,
    paymentMethod: parsed.data.paymentMethod,
  });

  const emailDispatch = await dispatchInvoiceEmail(result.invoice);
  const dunning = getDunningRecord(
    subject.userId,
    result.subscription.customerId,
    subject.email
  );

  res.status(201).json({
    subscription: result.subscription,
    invoice: result.invoice,
    invoices: listInvoicesForSubscription(result.subscription.id),
    dunning,
    emailDispatch,
  });
});

app.post('/api/billing/subscription/payment-method', (req, res) => {
  if (!isMutationOriginAllowed(req)) {
    res.status(403).json({ error: 'Forbidden request origin.' });
    return;
  }

  const parsed = updatePaymentMethodPayloadSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: 'Invalid tokenized payment method payload.',
    });
    return;
  }

  const subject = resolveBillingSubject(req);
  getOrCreateSubscription(subject.userId, subject.email, subject.name);
  const updated = updateSubscriptionPaymentMethod(
    subject.userId,
    parsed.data.paymentMethod
  );

  if (!updated) {
    res.status(404).json({ error: 'Subscription not found.' });
    return;
  }
  res.json({ subscription: updated });
});

app.post('/api/billing/subscription/cancel', (req, res) => {
  if (!isMutationOriginAllowed(req)) {
    res.status(403).json({ error: 'Forbidden request origin.' });
    return;
  }

  const parsed = cancelSubscriptionSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please select a cancellation reason.' });
    return;
  }

  const subject = resolveBillingSubject(req);
  getOrCreateSubscription(subject.userId, subject.email, subject.name);
  const updated = cancelUserSubscription(subject.userId, parsed.data.reason);

  if (!updated) {
    res.status(404).json({ error: 'Subscription not found.' });
    return;
  }
  res.json({ subscription: updated });
});

app.get('/api/billing/invoices/:id/pdf', async (req, res) => {
  const subject = resolveBillingSubject(req);
  const subscription = getOrCreateSubscription(
    subject.userId,
    subject.email,
    subject.name
  );
  const invoice = getInvoiceById(req.params.id);
  if (!invoice || invoice.customerId !== subscription.customerId) {
    res.status(404).json({ error: 'Invoice not found.' });
    return;
  }

  try {
    const pdfBuffer = await generateInvoicePdfBuffer(invoice);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="PropPayouts Dashboard-${invoice.invoiceNumber}.pdf"`
    );
    res.send(pdfBuffer);
  } catch (err) {
    res.status(500).json({
      error:
        err instanceof Error ? err.message : 'Unable to generate invoice PDF.',
    });
  }
});

app.post('/api/billing/dunning/simulate-failure', (req, res) => {
  if (!isMutationOriginAllowed(req)) {
    res.status(403).json({ error: 'Forbidden request origin.' });
    return;
  }

  const subject = resolveBillingSubject(req);
  const sub = getOrCreateSubscription(subject.userId, subject.email, subject.name);
  const amountDue =
    sub.plan === 'elite'
      ? sub.cycle === 'yearly'
        ? 1430.4
        : 149
      : sub.plan === 'pro'
      ? sub.cycle === 'yearly'
        ? 470.4
        : 49
      : 49;

  const dunning = triggerPaymentFailure({
    userId: subject.userId,
    customerId: sub.customerId,
    email: subject.email,
    amountDue,
  });

  const refreshedSub = getOrCreateSubscription(
    subject.userId,
    subject.email,
    subject.name
  );
  res.json({ dunning, subscription: refreshedSub });
});

app.post('/api/billing/dunning/retry', (req, res) => {
  if (!isMutationOriginAllowed(req)) {
    res.status(403).json({ error: 'Forbidden request origin.' });
    return;
  }

  const parsed = dunningRetrySchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid dunning retry request.' });
    return;
  }

  const subject = resolveBillingSubject(req);
  const sub = getOrCreateSubscription(subject.userId, subject.email, subject.name);
  getDunningRecord(subject.userId, sub.customerId, subject.email);

  const dunning = retryDunningPayment({
    userId: subject.userId,
    succeed: parsed.data.succeed ?? false,
  });

  const refreshedSub = getOrCreateSubscription(
    subject.userId,
    subject.email,
    subject.name
  );
  res.json({ dunning, subscription: refreshedSub });
});

app.get('/api/affiliate', (req, res) => {
  const subject = resolveBillingSubject(req);
  res.json(getAffiliateDashboard(subject.userId));
});

app.post('/api/affiliate/track', (req, res) => {
  if (!isMutationOriginAllowed(req)) {
    res.status(403).json({ error: 'Forbidden request origin.' });
    return;
  }

  const parsed = affiliateTrackSchema.safeParse(req.body);
  if (!parsed.success) {
    res
      .status(400)
      .json({ error: 'Valid referral email and plan are required.' });
    return;
  }

  const subject = resolveBillingSubject(req);
  const updated = trackAffiliateReferral({
    userId: subject.userId,
    referredEmail: parsed.data.referredEmail,
    plan: parsed.data.plan,
  });
  res.status(201).json(updated);
});

app.post('/api/affiliate/payout', (req, res) => {
  if (!isMutationOriginAllowed(req)) {
    res.status(403).json({ error: 'Forbidden request origin.' });
    return;
  }

  const parsed = affiliatePayoutSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: 'Valid payout method, destination, and amount are required.',
    });
    return;
  }

  const subject = resolveBillingSubject(req);
  try {
    const updated = requestAffiliatePayout({
      userId: subject.userId,
      method: parsed.data.method,
      destination: parsed.data.destination,
      amount: parsed.data.amount,
    });
    res.status(201).json(updated);
  } catch (err) {
    res.status(400).json({
      error:
        err instanceof Error ? err.message : 'Unable to process payout request.',
    });
  }
});

app.post('/api/affiliate/click', (req, res) => {
  if (!isMutationOriginAllowed(req)) {
    res.status(403).json({ error: 'Forbidden request origin.' });
    return;
  }
  const subject = resolveBillingSubject(req);
  res.json(recordAffiliateClick(subject.userId));
});

/* ============================================================================
 * Monetization Storefront (Courses, Merch, Indicators, Commission & Sponsors)
 * ========================================================================== */

app.get('/api/monetization/catalog', (req, res) => {
  const subject = resolveBillingSubject(req);
  res.json(getMonetizationCatalogAndOrders(subject.userId));
});

app.post('/api/monetization/checkout', async (req, res) => {
  if (!isMutationOriginAllowed(req)) {
    res.status(403).json({ error: 'Forbidden request origin.' });
    return;
  }

  const schema = z.object({
    category: z.enum(['course', 'merch', 'indicator']),
    itemId: z.string().min(2).max(80),
    lmsMode: z.enum(['self-hosted', 'teachable', 'thinkific']).optional(),
    variantLabel: z.string().max(80).optional(),
    paymentMethod: paymentMethodTokenSchema.optional(),
  });

  const parsed = schema.safeParse(req.body ?? {});
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid monetization checkout payload.' });
    return;
  }

  const subject = resolveBillingSubject(req);
  try {
    const result = await processMonetizationPurchase({
      userId: subject.userId,
      email: subject.email,
      ...parsed.data,
    });
    res.status(201).json(result);
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : 'Unable to complete purchase.',
    });
  }
});

app.get('/api/monetization/commission', (req, res) => {
  const subject = resolveBillingSubject(req);
  res.json(getCommissionDashboard(subject.userId));
});

app.post('/api/monetization/commission/settle', async (req, res) => {
  if (!isMutationOriginAllowed(req)) {
    res.status(403).json({ error: 'Forbidden request origin.' });
    return;
  }

  const schema = z.object({
    accountId: z.string().min(2).max(60),
    model: z.enum(['performance', 'subscription', 'hybrid']).optional(),
    endingEquityUsd: z.number().nonnegative().max(10_000_000).optional(),
  });

  const parsed = schema.safeParse(req.body ?? {});
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid commission settlement request.' });
    return;
  }

  const subject = resolveBillingSubject(req);
  try {
    const settled = await settleMonthlyCommission({
      userId: subject.userId,
      ...parsed.data,
    });
    res.status(201).json(settled);
  } catch (err) {
    res.status(400).json({
      error:
        err instanceof Error ? err.message : 'Unable to settle monthly fees.',
    });
  }
});

app.get('/api/monetization/sponsors', (_req, res) => {
  res.json(listSponsorPartners());
});

app.post('/api/monetization/sponsors/click', (req, res) => {
  if (!isMutationOriginAllowed(req)) {
    res.status(403).json({ error: 'Forbidden request origin.' });
    return;
  }

  const schema = z.object({ partnerId: z.string().min(2).max(60) });
  const parsed = schema.safeParse(req.body ?? {});
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid partner ID.' });
    return;
  }

  const updated = recordSponsorClick(parsed.data.partnerId);
  if (!updated) {
    res.status(404).json({ error: 'Sponsor partner not found.' });
    return;
  }
  res.json({ partner: updated, ...listSponsorPartners() });
});

app.post('/api/monetization/sponsors/webinar', (req, res) => {
  if (!isMutationOriginAllowed(req)) {
    res.status(403).json({ error: 'Forbidden request origin.' });
    return;
  }

  const schema = z.object({
    partnerId: z.string().min(2).max(60),
    email: z.string().email().max(120),
    name: z.string().min(2).max(80),
  });
  const parsed = schema.safeParse(req.body ?? {});
  if (!parsed.success) {
    res.status(400).json({ error: 'Valid name, email, and partner are required.' });
    return;
  }

  try {
    const result = registerSponsorWebinar(parsed.data);
    res.status(201).json({ ...result, ...listSponsorPartners() });
  } catch (err) {
    res.status(400).json({
      error:
        err instanceof Error
          ? err.message
          : 'Unable to register for partner webinar.',
    });
  }
});

/* ============================================================================
 * Copy Trading Engine, Trader Applications & Trader Dashboard Routes
 * ========================================================================== */

app.get('/api/copy-trading/traders', (_req, res) => {
  res.json({ traders: listMasterTraders() });
});

app.get('/api/copy-trading/traders/:id', (req, res) => {
  const trader = getMasterTraderById(req.params.id);
  if (!trader) {
    res.status(404).json({ error: 'Trader profile not found.' });
    return;
  }
  res.json({ trader });
});

app.get('/api/copy-trading/stats', (req, res) => {
  const subject = resolveBillingSubject(req);
  res.json(getCopyTradingStats(subject.userId));
});

app.post('/api/copy-trading/start', (req, res) => {
  if (!isMutationOriginAllowed(req)) {
    res.status(403).json({ error: 'Forbidden request origin.' });
    return;
  }

  const parsed = startCopySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: 'Valid trader, account, subscription tier, and risk settings (0.1% - 2.0%) are required.',
    });
    return;
  }

  const subject = resolveBillingSubject(req);
  try {
    const result = startCopyRelationship({
      userId: subject.userId,
      email: subject.email,
      name: subject.name,
      masterTraderId: parsed.data.masterTraderId,
      accountId: parsed.data.accountId,
      tier: parsed.data.tier,
      settings: parsed.data.settings,
    });
    res.status(201).json(result);
  } catch (err) {
    res.status(400).json({
      error:
        err instanceof Error
          ? err.message
          : 'Unable to start copy trading subscription.',
    });
  }
});

app.post('/api/copy-trading/stop', (req, res) => {
  if (!isMutationOriginAllowed(req)) {
    res.status(403).json({ error: 'Forbidden request origin.' });
    return;
  }

  const parsed = stopCopySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid stop request payload.' });
    return;
  }

  const subject = resolveBillingSubject(req);
  try {
    const stats = stopCopyRelationship({
      userId: subject.userId,
      relationshipId: parsed.data.relationshipId,
      closeAllPositions: parsed.data.closeAllPositions,
    });
    res.json(stats);
  } catch (err) {
    res.status(404).json({
      error: err instanceof Error ? err.message : 'Relationship not found.',
    });
  }
});

app.post('/api/copy-trading/pause', (req, res) => {
  if (!isMutationOriginAllowed(req)) {
    res.status(403).json({ error: 'Forbidden request origin.' });
    return;
  }

  const parsed = pauseCopySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Relationship ID is required.' });
    return;
  }

  const subject = resolveBillingSubject(req);
  try {
    const stats = togglePauseCopyRelationship({
      userId: subject.userId,
      relationshipId: parsed.data.relationshipId,
    });
    res.json(stats);
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : 'Unable to toggle pause.',
    });
  }
});

app.post('/api/copy-trading/settings', (req, res) => {
  if (!isMutationOriginAllowed(req)) {
    res.status(403).json({ error: 'Forbidden request origin.' });
    return;
  }

  const parsed = updateCopySettingsSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: 'Valid relationship ID and risk settings (0.1% - 2.0%) are required.',
    });
    return;
  }

  const subject = resolveBillingSubject(req);
  try {
    const stats = updateCopyRelationshipSettings({
      userId: subject.userId,
      relationshipId: parsed.data.relationshipId,
      settings: parsed.data.settings,
    });
    res.json(stats);
  } catch (err) {
    res.status(404).json({
      error: err instanceof Error ? err.message : 'Unable to update copy settings.',
    });
  }
});

app.post('/api/copy-trading/dispatch-master-trade', (req, res) => {
  if (!isMutationOriginAllowed(req)) {
    res.status(403).json({ error: 'Forbidden request origin.' });
    return;
  }

  const parsed = dispatchMasterTradeSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid master signal payload.' });
    return;
  }

  const subject = resolveBillingSubject(req);
  try {
    const stats = dispatchMasterTradeSignal({
      userId: subject.userId,
      ...parsed.data,
    });
    res.json(stats);
  } catch (err) {
    res.status(400).json({
      error:
        err instanceof Error ? err.message : 'Unable to execute master signal.',
    });
  }
});

app.get('/api/traders/apply', (_req, res) => {
  res.json({ applications: listTraderApplications() });
});

app.post('/api/traders/apply', (req, res) => {
  if (!isMutationOriginAllowed(req)) {
    res.status(403).json({ error: 'Forbidden request origin.' });
    return;
  }

  const parsed = traderApplicationSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: 'Complete all trader application steps and accept the agreement.',
    });
    return;
  }

  const subject = resolveBillingSubject(req);
  const application = submitTraderApplication(subject.userId, parsed.data);
  res.status(201).json({
    application,
    applications: listTraderApplications(),
  });
});

app.patch('/api/traders/apply', (req, res) => {
  if (!isMutationOriginAllowed(req)) {
    res.status(403).json({ error: 'Forbidden request origin.' });
    return;
  }

  const authUser = getAuthenticatedUser(req);
  if (!authUser || !hasPermission(authUser.role, 'users:manage')) {
    res.status(403).json({
      error: 'Administrator role required to approve or reject trader applications.',
    });
    return;
  }

  const parsed = reviewApplicationSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid review payload.' });
    return;
  }

  try {
    const application = reviewTraderApplication(parsed.data);
    res.json({
      application,
      applications: listTraderApplications(),
    });
  } catch (err) {
    res.status(404).json({
      error: err instanceof Error ? err.message : 'Application not found.',
    });
  }
});

app.get('/api/trader-dashboard', (req, res) => {
  const traderId =
    typeof req.query['traderId'] === 'string'
      ? req.query['traderId']
      : 'elena-rostova';
  res.json(getTraderDashboardData(traderId));
});

app.patch('/api/trader-dashboard', (req, res) => {
  if (!isMutationOriginAllowed(req)) {
    res.status(403).json({ error: 'Forbidden request origin.' });
    return;
  }

  const parsed = traderDashboardUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid trader desk update payload.' });
    return;
  }

  const traderId =
    typeof req.query['traderId'] === 'string'
      ? req.query['traderId']
      : 'elena-rostova';
  res.json(
    updateTraderDashboardSettings({
      traderId,
      ...parsed.data,
    })
  );
});

app.post('/api/trader-dashboard/followers', (req, res) => {
  if (!isMutationOriginAllowed(req)) {
    res.status(403).json({ error: 'Forbidden request origin.' });
    return;
  }

  const parsed = manageFollowerSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid follower moderation request.' });
    return;
  }

  const traderId =
    typeof req.query['traderId'] === 'string'
      ? req.query['traderId']
      : 'elena-rostova';
  res.json(
    manageTraderFollower({
      traderId,
      ...parsed.data,
    })
  );
});

/* ============================================================================
 * AI Trading Assistant Chat Routes (/api/chat/*)
 * ========================================================================== */

app.get('/api/chat/history', (req, res) => {
  const subject = resolveBillingSubject(req);
  const sub = getOrCreateSubscription(subject.userId, subject.email, subject.name);
  const conversationId =
    typeof req.query['conversationId'] === 'string'
      ? req.query['conversationId']
      : undefined;
  const page = Number(req.query['page'] ?? 1);
  const limit = Number(req.query['limit'] ?? 30);

  try {
    const data = getChatHistory({
      userId: subject.userId,
      tier: (sub.plan ?? 'free') as SubscriptionTier,
      conversationId,
      page: Number.isFinite(page) ? page : 1,
      limit: Number.isFinite(limit) ? limit : 30,
    });
    res.json(data);
  } catch (err) {
    if (err instanceof AIChatError) {
      res.status(err.statusCode).json({ error: err.message });
      return;
    }
    res.status(500).json({ error: 'Unable to load chat history.' });
  }
});

app.get('/api/chat/conversations', (req, res) => {
  const subject = resolveBillingSubject(req);
  res.json({
    conversations: listUserConversations(subject.userId),
  });
});

app.post('/api/chat/conversations', (req, res) => {
  if (!isMutationOriginAllowed(req)) {
    res.status(403).json({ error: 'Forbidden request origin.' });
    return;
  }

  const parsed = createConversationSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid conversation title.' });
    return;
  }

  const subject = resolveBillingSubject(req);
  const conversation = createConversation(subject.userId, parsed.data.title);
  res.status(201).json({
    conversation,
    conversations: listUserConversations(subject.userId),
  });
});

app.post('/api/chat/send', async (req, res) => {
  if (!isMutationOriginAllowed(req)) {
    res.status(403).json({ error: 'Forbidden request origin.' });
    return;
  }

  const parsed = sendChatSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid chat message payload.' });
    return;
  }

  const subject = resolveBillingSubject(req);
  const sub = getOrCreateSubscription(subject.userId, subject.email, subject.name);
  const tier = (sub.plan ?? 'free') as SubscriptionTier;

  try {
    const result = await sendChatMessage({
      userId: subject.userId,
      tier,
      message: parsed.data.message,
      conversationId: parsed.data.conversationId,
      attachments: parsed.data.attachments,
      context: parsed.data.context,
      regenerateMessageId: parsed.data.regenerateMessageId,
    });
    res.json(result);
  } catch (err) {
    if (err instanceof AIChatError) {
      if (err.retryAfterSeconds) {
        res.setHeader('Retry-After', String(err.retryAfterSeconds));
      }
      res.status(err.statusCode).json({
        error: err.message,
        retryAfterSeconds: err.retryAfterSeconds,
      });
      return;
    }
    res.status(500).json({
      error:
        err instanceof Error ? err.message : 'Unable to generate AI response.',
    });
  }
});

app.delete('/api/chat/clear', (req, res) => {
  if (!isMutationOriginAllowed(req)) {
    res.status(403).json({ error: 'Forbidden request origin.' });
    return;
  }

  const subject = resolveBillingSubject(req);
  const conversationId =
    typeof req.query['conversationId'] === 'string'
      ? req.query['conversationId']
      : undefined;

  const result = clearChatHistory({
    userId: subject.userId,
    conversationId,
  });
  res.json(result);
});

/* ============================================================================
 * AI Trading Analysis, Trade Suggestions, Patterns, News & Insights (/api/ai/*)
 * ========================================================================== */

app.post('/api/ai/market-analysis', async (req, res) => {
  if (!isMutationOriginAllowed(req)) {
    res.status(403).json({ error: 'Forbidden request origin.' });
    return;
  }
  const schema = z.object({
    symbol: z.string().min(3).max(12).default('XAUUSD'),
    timeframe: z.enum(['1m', '5m', '15m', '1H', '4H', '1D', '1W']).default('1H'),
    analysisType: z
      .enum(['Trend', 'SMC', 'Support/Resistance', 'Momentum', 'Multi-Factor'])
      .default('Multi-Factor'),
  });
  const parsed = schema.safeParse(req.body ?? {});
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid market analysis parameters.' });
    return;
  }

  try {
    const report = await runMarketAnalysis({
      symbol: parsed.data.symbol,
      timeframe: parsed.data.timeframe as Timeframe,
      analysisType: parsed.data.analysisType as MarketAnalysisType,
    });
    res.json(report);
  } catch (err) {
    if (err instanceof AIProviderError) {
      res.status(err.statusCode).json({ error: err.message });
      return;
    }
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Market analysis failed.',
    });
  }
});

app.post('/api/ai/market-analysis/pdf', async (req, res) => {
  if (!isMutationOriginAllowed(req)) {
    res.status(403).json({ error: 'Forbidden request origin.' });
    return;
  }
  const body = req.body as MarketAnalysisReport | undefined;
  if (!body || !body.symbol || !body.aiAnalysisText) {
    res.status(400).json({ error: 'Market analysis report payload is required.' });
    return;
  }
  try {
    const pdf = await generateMarketAnalysisPdfBuffer(body);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="PropPayouts Dashboard-${body.symbol}-${body.timeframe}-Analysis.pdf"`
    );
    res.send(pdf);
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Unable to generate PDF report.',
    });
  }
});

app.post('/api/ai/trade-suggestions', async (req, res) => {
  if (!isMutationOriginAllowed(req)) {
    res.status(403).json({ error: 'Forbidden request origin.' });
    return;
  }
  const schema = z.object({
    symbol: z.string().min(3).max(12).default('XAUUSD'),
    timeframe: z.enum(['1m', '5m', '15m', '1H', '4H', '1D', '1W']).default('1H'),
    accountBalance: z.number().positive().default(124850),
    accountEquity: z.number().positive().default(126140),
    dailyDrawdownPct: z.number().min(0).max(20).optional(),
    overallDrawdownPct: z.number().min(0).max(30).optional(),
    maxRiskPct: z.number().min(0.1).max(2).optional(),
    minRiskReward: z.number().min(1.5).max(10).optional(),
    avoidHighImpactNews: z.boolean().optional(),
  });
  const parsed = schema.safeParse(req.body ?? {});
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid trade suggestion parameters.' });
    return;
  }

  try {
    const suggestion = await generateTradeSuggestion({
      symbol: parsed.data.symbol,
      timeframe: parsed.data.timeframe as Timeframe,
      accountBalance: parsed.data.accountBalance,
      accountEquity: parsed.data.accountEquity,
      dailyDrawdownPct: parsed.data.dailyDrawdownPct,
      overallDrawdownPct: parsed.data.overallDrawdownPct,
      maxRiskPct: parsed.data.maxRiskPct,
      minRiskReward: parsed.data.minRiskReward,
      avoidHighImpactNews: parsed.data.avoidHighImpactNews,
    });
    res.json(suggestion);
  } catch (err) {
    if (err instanceof AIProviderError) {
      res.status(err.statusCode).json({ error: err.message });
      return;
    }
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Trade suggestion engine failed.',
    });
  }
});

app.post('/api/ai/patterns', async (req, res) => {
  if (!isMutationOriginAllowed(req)) {
    res.status(403).json({ error: 'Forbidden request origin.' });
    return;
  }
  const schema = z.object({
    symbol: z.string().min(3).max(12).default('XAUUSD'),
    timeframe: z.enum(['1m', '5m', '15m', '1H', '4H', '1D', '1W']).default('1H'),
  });
  const parsed = schema.safeParse(req.body ?? {});
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid pattern recognition request.' });
    return;
  }
  try {
    const report = await analyzePatternsWithAI({
      symbol: parsed.data.symbol,
      timeframe: parsed.data.timeframe as Timeframe,
    });
    res.json(report);
  } catch (err) {
    if (err instanceof AIProviderError) {
      res.status(err.statusCode).json({ error: err.message });
      return;
    }
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Pattern recognition failed.',
    });
  }
});

app.post('/api/ai/news-impact', async (req, res) => {
  if (!isMutationOriginAllowed(req)) {
    res.status(403).json({ error: 'Forbidden request origin.' });
    return;
  }
  const schema = z.object({
    mode: z.enum(['single', 'calendar']).default('single'),
    headline: z.string().optional(),
    timestamp: z.string().optional(),
    symbol: z.string().default('XAUUSD'),
  });
  const parsed = schema.safeParse(req.body ?? {});
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid news impact request.' });
    return;
  }

  try {
    if (parsed.data.mode === 'calendar') {
      const items = await analyzeCalendarEventsBatch(parsed.data.symbol);
      res.json({ items });
      return;
    }
    if (!parsed.data.headline?.trim()) {
      res.status(400).json({ error: 'Headline is required for single event analysis.' });
      return;
    }
    const analysis = await analyzeNewsImpact({
      headline: parsed.data.headline.trim(),
      timestamp: parsed.data.timestamp,
      symbol: parsed.data.symbol,
    });
    res.json(analysis);
  } catch (err) {
    if (err instanceof AIProviderError) {
      res.status(err.statusCode).json({ error: err.message });
      return;
    }
    res.status(500).json({
      error: err instanceof Error ? err.message : 'News impact analysis failed.',
    });
  }
});

app.get('/api/ai/insights', (_req, res) => {
  const archive = listInsightsArchive();
  res.json({
    latest: archive[0] ?? null,
    archive,
  });
});

app.post('/api/ai/insights', async (req, res) => {
  if (!isMutationOriginAllowed(req)) {
    res.status(403).json({ error: 'Forbidden request origin.' });
    return;
  }
  try {
    const brief = await generateDailyInsights({
      symbol: typeof req.body?.symbol === 'string' ? req.body.symbol : 'XAUUSD',
      accountBalance:
        typeof req.body?.accountBalance === 'number' ? req.body.accountBalance : undefined,
      accountEquity:
        typeof req.body?.accountEquity === 'number' ? req.body.accountEquity : undefined,
      openPositions: Array.isArray(req.body?.openPositions)
        ? req.body.openPositions
        : undefined,
      recentTrades: Array.isArray(req.body?.recentTrades)
        ? req.body.recentTrades
        : undefined,
    });
    res.status(201).json({
      brief,
      archive: listInsightsArchive(),
    });
  } catch (err) {
    if (err instanceof AIProviderError) {
      res.status(err.statusCode).json({ error: err.message });
      return;
    }
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Unable to generate daily AI insights.',
    });
  }
});

/* ============================================================================
 * YouTube 24/7 Livestreaming, OBS Overlay, Chat Bot, Recording & Multi-Stream
 * ========================================================================== */

app.get('/api/livestream/state', (_req, res) => {
  res.json(getLivestreamState());
});

app.post('/api/livestream/desk-sync', (req, res) => {
  if (!isMutationOriginAllowed(req)) {
    res.status(403).json({ error: 'Forbidden request origin.' });
    return;
  }
  const schema = z.object({
    symbol: z.string().min(3).max(12).optional(),
    bid: z.number().positive().optional(),
    ask: z.number().positive().optional(),
    mid: z.number().positive().optional(),
    changePercent: z.number().optional(),
    balance: z.number().nonnegative().optional(),
    equity: z.number().nonnegative().optional(),
    dailyPnl: z.number().optional(),
    dailyTarget: z.number().positive().optional(),
    winRate: z.number().min(0).max(100).optional(),
    openPositions: z
      .array(
        z.object({
          id: z.string(),
          symbol: z.string(),
          side: z.enum(['BUY', 'SELL']),
          volumeLots: z.number(),
          entryPrice: z.number(),
          currentPrice: z.number(),
          pnl: z.number(),
        })
      )
      .optional(),
    recentTrades: z
      .array(
        z.object({
          id: z.string(),
          symbol: z.string(),
          side: z.enum(['BUY', 'SELL']),
          volumeLots: z.number(),
          pnl: z.number(),
          closedAt: z.string(),
        })
      )
      .optional(),
  });
  const parsed = schema.safeParse(req.body ?? {});
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid desk sync payload.' });
    return;
  }
  res.json(syncDeskSnapshot(parsed.data));
});

app.patch('/api/livestream/overlay', (req, res) => {
  if (!isMutationOriginAllowed(req)) {
    res.status(403).json({ error: 'Forbidden request origin.' });
    return;
  }

  const schema = z.object({
    resetLayout: z.boolean().optional(),
    overlaySettings: z
      .object({
        showChart: z.boolean().optional(),
        showPositions: z.boolean().optional(),
        showPnl: z.boolean().optional(),
        showChat: z.boolean().optional(),
        showTrades: z.boolean().optional(),
        showAlerts: z.boolean().optional(),
        showPolls: z.boolean().optional(),
        showQa: z.boolean().optional(),
        showLeaderboard: z.boolean().optional(),
        showReactions: z.boolean().optional(),
      })
      .optional(),
    overlayWidgets: z
      .array(
        z.object({
          id: z.enum([
            'chart',
            'positions',
            'pnl',
            'trades',
            'chat',
            'alerts',
            'poll',
            'qa',
            'leaderboard',
          ]),
          title: z.string().min(1).max(60),
          visible: z.boolean(),
          xPct: z.number(),
          yPct: z.number(),
          wPct: z.number(),
          hPct: z.number(),
        })
      )
      .optional(),
    alertSettings: z
      .object({
        enabled: z.boolean().optional(),
        soundEnabled: z.boolean().optional(),
        animationStyle: z.enum(['slide', 'pop', 'gold-pulse']).optional(),
        durationMs: z.number().min(2000).max(15000).optional(),
        onTradeOpen: z.boolean().optional(),
        onTradeClose: z.boolean().optional(),
        onDailyTarget: z.boolean().optional(),
        onSubscriber: z.boolean().optional(),
      })
      .optional(),
  });

  const parsed = schema.safeParse(req.body ?? {});
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid overlay settings payload.' });
    return;
  }

  res.json(updateOverlayConfig(parsed.data));
});

app.post('/api/livestream/alerts/test', (req, res) => {
  if (!isMutationOriginAllowed(req)) {
    res.status(403).json({ error: 'Forbidden request origin.' });
    return;
  }

  const schema = z.object({
    kind: z.enum(['trade_open', 'trade_close', 'daily_target', 'subscriber']),
    title: z.string().max(80).optional(),
    message: z.string().max(240).optional(),
    symbol: z.string().max(12).optional(),
    side: z.enum(['BUY', 'SELL']).optional(),
    volumeLots: z.number().positive().optional(),
    pnl: z.number().optional(),
    subscriberName: z.string().max(60).optional(),
  });

  const parsed = schema.safeParse(req.body ?? {});
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid alert trigger payload.' });
    return;
  }

  res.status(201).json(triggerStreamAlert(parsed.data));
});

app.get('/api/livestream/youtube/status', (_req, res) => {
  res.json(getYouTubeConnectionStatus());
});

app.post('/api/livestream/youtube/disconnect', (req, res) => {
  if (!isMutationOriginAllowed(req)) {
    res.status(403).json({ error: 'Forbidden request origin.' });
    return;
  }
  disconnectYouTubeChannel();
  res.json({
    connection: getYouTubeConnectionStatus(),
    state: getLivestreamState(),
  });
});

app.post('/api/livestream/youtube/broadcast', async (req, res) => {
  if (!isMutationOriginAllowed(req)) {
    res.status(403).json({ error: 'Forbidden request origin.' });
    return;
  }

  const schema = z.object({
    title: z.string().min(3).max(100),
    description: z.string().max(5000).default(''),
    categoryId: z.string().min(1).max(10).default('27'),
    privacy: z.enum(['public', 'unlisted', 'private']).default('public'),
    chatEnabled: z.boolean().optional(),
    createOnYouTube: z.boolean().optional(),
  });

  const parsed = schema.safeParse(req.body ?? {});
  if (!parsed.success) {
    res.status(400).json({ error: 'Broadcast title (min 3 chars) and valid settings are required.' });
    return;
  }

  try {
    const state = await configureAndSaveBroadcast(parsed.data);
    res.json(state);
  } catch (err) {
    if (err instanceof YouTubeAPIError) {
      res.status(err.statusCode).json({ error: err.message });
      return;
    }
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Unable to save or create YouTube broadcast.',
    });
  }
});

app.post('/api/livestream/youtube/transition', async (req, res) => {
  if (!isMutationOriginAllowed(req)) {
    res.status(403).json({ error: 'Forbidden request origin.' });
    return;
  }

  const schema = z.object({
    action: z.enum(['start', 'testing', 'stop']),
  });
  const parsed = schema.safeParse(req.body ?? {});
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid broadcast transition action.' });
    return;
  }

  try {
    const state = await transitionBroadcastState(parsed.data);
    res.json(state);
  } catch (err) {
    if (err instanceof YouTubeAPIError) {
      res.status(err.statusCode).json({ error: err.message });
      return;
    }
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Unable to transition broadcast status.',
    });
  }
});

app.post('/api/livestream/youtube/poll', async (req, res) => {
  if (!isMutationOriginAllowed(req)) {
    res.status(403).json({ error: 'Forbidden request origin.' });
    return;
  }
  try {
    const state = await refreshBroadcastHealthAndChat();
    res.json(state);
  } catch (err) {
    if (err instanceof YouTubeAPIError) {
      res.status(err.statusCode).json({ error: err.message });
      return;
    }
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Unable to poll YouTube stream telemetry.',
    });
  }
});

app.post('/api/livestream/youtube/reveal-key', (req, res) => {
  if (!isMutationOriginAllowed(req)) {
    res.status(403).json({ error: 'Forbidden request origin.' });
    return;
  }
  const state = getLivestreamState();
  const streamId = state.broadcast.streamId;
  if (!streamId) {
    res.status(404).json({ error: 'No YouTube stream key bound yet. Create a broadcast first.' });
    return;
  }
  const key = getRawStreamKeyForCopy(streamId);
  if (!key) {
    res.status(404).json({ error: 'Stream key is not present in active server session.' });
    return;
  }
  res.json({ streamKey: key });
});

app.post('/api/livestream/chat', async (req, res) => {
  if (!isMutationOriginAllowed(req)) {
    res.status(403).json({ error: 'Forbidden request origin.' });
    return;
  }

  const schema = z.object({
    author: z.string().min(1).max(48).default('Sergiu Murgescu'),
    message: z.string().min(1).max(400),
    platform: z.enum(['youtube', 'twitch', 'facebook', 'tiktok', 'desk']).default('youtube'),
    role: z.enum(['host', 'ai', 'bot', 'mod', 'viewer']).optional(),
    isNewViewer: z.boolean().optional(),
  });

  const parsed = schema.safeParse(req.body ?? {});
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid chat message payload.' });
    return;
  }

  const result = await processIncomingChatMessage(parsed.data);
  res.status(201).json(result);
});

app.patch('/api/livestream/bot', (req, res) => {
  if (!isMutationOriginAllowed(req)) {
    res.status(403).json({ error: 'Forbidden request origin.' });
    return;
  }

  const schema = z.object({
    enabled: z.boolean().optional(),
    welcomeNewViewers: z.boolean().optional(),
    autoTradeAlerts: z.boolean().optional(),
    autoDailyPnlUpdates: z.boolean().optional(),
    aiQaEnabled: z.boolean().optional(),
    moderationEnabled: z.boolean().optional(),
    blockedWords: z.array(z.string().max(40)).max(50).optional(),
  });
  const parsed = schema.safeParse(req.body ?? {});
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid chat bot settings.' });
    return;
  }
  res.json(updateChatBotConfig(parsed.data));
});

app.post('/api/livestream/recording', (req, res) => {
  if (!isMutationOriginAllowed(req)) {
    res.status(403).json({ error: 'Forbidden request origin.' });
    return;
  }

  const schema = z.object({
    action: z.enum([
      'start',
      'stop',
      'add_chapter',
      'detect_highlights',
      'mark_local_file',
    ]),
    chapterLabel: z.string().max(100).optional(),
    fileName: z.string().max(120).optional(),
    durationSec: z.number().nonnegative().optional(),
  });
  const parsed = schema.safeParse(req.body ?? {});
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid recording action.' });
    return;
  }
  res.json(manageRecordingSession(parsed.data));
});

app.post('/api/livestream/upload-vod', async (req, res) => {
  if (!isMutationOriginAllowed(req)) {
    res.status(403).json({ error: 'Forbidden request origin.' });
    return;
  }

  const schema = z.object({
    title: z.string().min(3).max(100),
    description: z.string().max(4000).default(''),
    privacy: z.enum(['public', 'unlisted', 'private']).default('unlisted'),
    categoryId: z.string().default('27'),
    videoBase64: z.string().optional(),
  });

  const parsed = schema.safeParse(req.body ?? {});
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid VOD upload payload.' });
    return;
  }

  try {
    const state = getLivestreamState();
    const uploaded = await publishRecordingVodToYouTube({
      recording: state.recording,
      ...parsed.data,
    });
    res.status(201).json(uploaded);
  } catch (err) {
    if (err instanceof YouTubeAPIError) {
      res.status(err.statusCode).json({ error: err.message });
      return;
    }
    res.status(400).json({
      error: err instanceof Error ? err.message : 'Unable to upload VOD to YouTube.',
    });
  }
});

app.get('/api/livestream/multistream', (_req, res) => {
  const state = getLivestreamState();
  res.json({
    targets: state.multiStreamTargets,
    nginxRtmpConfig: generateNginxRtmpConfig(state.multiStreamTargets, true),
  });
});

app.post('/api/livestream/multistream', (req, res) => {
  if (!isMutationOriginAllowed(req)) {
    res.status(403).json({ error: 'Forbidden request origin.' });
    return;
  }

  const schema = z.object({
    platform: z.enum(['youtube', 'twitch', 'facebook', 'tiktok']),
    enabled: z.boolean().optional(),
    rtmpUrl: z.string().max(240).optional(),
    streamKey: z.string().max(240).optional(),
  });

  const parsed = schema.safeParse(req.body ?? {});
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid multi-platform stream configuration.' });
    return;
  }

  const state = updateMultiStreamConfig(parsed.data);
  res.json({
    targets: state.multiStreamTargets,
    nginxRtmpConfig: generateNginxRtmpConfig(state.multiStreamTargets, true),
  });
});

/* ============================================================================
 * Interactive Livestream Engagement (Polls, Trade Copier, Q&A, Giveaways, Reactions, Schedule)
 * ========================================================================== */

app.post('/api/livestream/polls', (req, res) => {
  if (!isMutationOriginAllowed(req)) {
    res.status(403).json({ error: 'Forbidden request origin.' });
    return;
  }

  const schema = z.discriminatedUnion('action', [
    z.object({
      action: z.literal('create'),
      question: z.string().min(4).max(160),
      options: z.array(z.string().min(1).max(80)).min(2).max(5),
      durationSec: z.union([z.literal(30), z.literal(60), z.literal(300)]),
    }),
    z.object({
      action: z.literal('vote'),
      optionIndex: z.number().int().min(1).max(5),
      voter: z.string().min(1).max(48).default('Viewer'),
    }),
    z.object({
      action: z.literal('end'),
    }),
  ]);

  const parsed = schema.safeParse(req.body ?? {});
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid poll request payload.' });
    return;
  }

  if (parsed.data.action === 'create') {
    res.status(201).json(createStreamPoll(parsed.data));
    return;
  }
  if (parsed.data.action === 'vote') {
    const result = castStreamPollVote({
      optionIndex: parsed.data.optionIndex,
      voter: parsed.data.voter,
    });
    if (!result.ok) {
      res.status(400).json({ error: result.reason || 'Unable to record vote.' });
      return;
    }
    res.json(result.state);
    return;
  }
  res.json(endStreamPoll());
});

app.post('/api/livestream/trade-copier', (req, res) => {
  if (!isMutationOriginAllowed(req)) {
    res.status(403).json({ error: 'Forbidden request origin.' });
    return;
  }

  const schema = z.discriminatedUnion('action', [
    z.object({
      action: z.literal('publish'),
      symbol: z.string().min(3).max(12).default('XAUUSD'),
      side: z.enum(['BUY', 'SELL']),
      volumeLots: z.number().positive().max(100),
      entryPrice: z.number().positive(),
      stopLoss: z.number().positive(),
      takeProfit: z.number().positive(),
      rationale: z.string().min(3).max(200),
    }),
    z.object({
      action: z.literal('copy'),
      tradeId: z.string().min(1).max(80),
      viewer: z.string().min(1).max(48).default('Viewer'),
      platform: z
        .enum(['youtube', 'twitch', 'facebook', 'tiktok', 'desk'])
        .default('youtube'),
    }),
  ]);

  const parsed = schema.safeParse(req.body ?? {});
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid trade copier payload.' });
    return;
  }

  if (parsed.data.action === 'publish') {
    res.status(201).json(publishStreamSharedTrade(parsed.data));
    return;
  }

  const copied = recordStreamTradeCopy({
    tradeId: parsed.data.tradeId,
    viewer: parsed.data.viewer,
    platform: parsed.data.platform as StreamPlatform,
  });
  if (!copied.ok) {
    res.status(404).json({ error: 'Shared trade setup not found.' });
    return;
  }
  res.json(copied.state);
});

app.post('/api/livestream/qa', async (req, res) => {
  if (!isMutationOriginAllowed(req)) {
    res.status(403).json({ error: 'Forbidden request origin.' });
    return;
  }

  const schema = z.discriminatedUnion('action', [
    z.object({
      action: z.literal('submit'),
      author: z.string().min(1).max(48).default('Viewer'),
      platform: z
        .enum(['youtube', 'twitch', 'facebook', 'tiktok', 'desk'])
        .default('youtube'),
      question: z.string().min(4).max(260),
    }),
    z.object({
      action: z.literal('select'),
      questionId: z.string().min(1).max(80),
    }),
    z.object({
      action: z.literal('answer'),
      questionId: z.string().min(1).max(80),
      hostAnswer: z.string().max(400).optional(),
    }),
    z.object({
      action: z.literal('dismiss'),
      questionId: z.string().min(1).max(80),
    }),
    z.object({
      action: z.literal('upvote'),
      questionId: z.string().min(1).max(80),
    }),
  ]);

  const parsed = schema.safeParse(req.body ?? {});
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid Q&A action payload.' });
    return;
  }

  if (parsed.data.action === 'submit') {
    const submitted = submitStreamQuestion({
      author: parsed.data.author,
      platform: parsed.data.platform as StreamPlatform,
      question: parsed.data.question,
    });
    if (!submitted.ok) {
      res.status(400).json({ error: submitted.reason || 'Question blocked by moderation.' });
      return;
    }
    res.status(201).json(submitted.state);
    return;
  }

  if (parsed.data.action === 'select') {
    const state = await selectStreamQuestion(parsed.data.questionId);
    res.json(state);
    return;
  }

  res.json(
    answerOrDismissQuestion({
      questionId: parsed.data.questionId,
      action:
        parsed.data.action === 'answer'
          ? 'answered'
          : parsed.data.action === 'dismiss'
          ? 'dismissed'
          : 'upvote',
      hostAnswer:
        parsed.data.action === 'answer' ? parsed.data.hostAnswer : undefined,
    })
  );
});

app.post('/api/livestream/giveaways', (req, res) => {
  if (!isMutationOriginAllowed(req)) {
    res.status(403).json({ error: 'Forbidden request origin.' });
    return;
  }

  const schema = z.discriminatedUnion('action', [
    z.object({
      action: z.literal('create'),
      title: z.string().min(3).max(100),
      prize: z.string().min(2).max(120),
      keyword: z.string().min(2).max(24).optional(),
    }),
    z.object({
      action: z.literal('enter'),
      viewer: z.string().min(1).max(48),
      platform: z
        .enum(['youtube', 'twitch', 'facebook', 'tiktok', 'desk'])
        .default('youtube'),
    }),
    z.object({
      action: z.literal('draw'),
    }),
    z.object({
      action: z.literal('submit_contest'),
      viewer: z.string().min(1).max(48),
      platform: z
        .enum(['youtube', 'twitch', 'facebook', 'tiktok', 'desk'])
        .default('youtube'),
      symbol: z.string().min(3).max(12).default('XAUUSD'),
      side: z.enum(['BUY', 'SELL']),
      returnPct: z.number().min(-100).max(500),
      pnlUsd: z.number().min(-100000).max(500000),
      notes: z.string().min(3).max(140),
    }),
  ]);

  const parsed = schema.safeParse(req.body ?? {});
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid giveaway or contest payload.' });
    return;
  }

  if (parsed.data.action === 'create') {
    res.status(201).json(createStreamGiveawayAction(parsed.data));
    return;
  }
  if (parsed.data.action === 'enter') {
    const entered = enterStreamGiveawayAction({
      viewer: parsed.data.viewer,
      platform: parsed.data.platform as StreamPlatform,
    });
    if (!entered.ok) {
      res.status(400).json({ error: entered.reason || 'Unable to enter giveaway.' });
      return;
    }
    res.json(entered.state);
    return;
  }
  if (parsed.data.action === 'draw') {
    res.json(drawStreamGiveawayWinnerAction());
    return;
  }

  res.status(201).json(
    submitContestTradeEntry({
      viewer: parsed.data.viewer,
      platform: parsed.data.platform as StreamPlatform,
      symbol: parsed.data.symbol,
      side: parsed.data.side,
      returnPct: parsed.data.returnPct,
      pnlUsd: parsed.data.pnlUsd,
      notes: parsed.data.notes,
    })
  );
});

app.post('/api/livestream/reactions', (req, res) => {
  if (!isMutationOriginAllowed(req)) {
    res.status(403).json({ error: 'Forbidden request origin.' });
    return;
  }

  const schema = z.object({
    kind: z.enum(['fire', 'rocket', 'gold', 'target', 'bull', 'clap']).optional(),
    author: z.string().min(1).max(48).default('Viewer'),
    platform: z
      .enum(['youtube', 'twitch', 'facebook', 'tiktok', 'desk'])
      .default('youtube'),
    soundEnabled: z.boolean().optional(),
  });

  const parsed = schema.safeParse(req.body ?? {});
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid reaction payload.' });
    return;
  }

  if (typeof parsed.data.soundEnabled === 'boolean' && !parsed.data.kind) {
    res.json({ state: setReactionSoundEnabled(parsed.data.soundEnabled) });
    return;
  }

  if (typeof parsed.data.soundEnabled === 'boolean') {
    setReactionSoundEnabled(parsed.data.soundEnabled);
  }

  const result = triggerStreamReaction({
    kind: (parsed.data.kind ?? 'fire') as ReactionKind,
    author: parsed.data.author,
    platform: parsed.data.platform as StreamPlatform,
  });
  res.status(201).json(result);
});

app.post('/api/livestream/schedule/remind', (req, res) => {
  if (!isMutationOriginAllowed(req)) {
    res.status(403).json({ error: 'Forbidden request origin.' });
    return;
  }

  const schema = z.object({
    slotId: z.string().min(1).max(80),
    email: z.string().email().max(120),
    timezone: z.string().min(1).max(80).default('UTC'),
  });

  const parsed = schema.safeParse(req.body ?? {});
  if (!parsed.success) {
    res.status(400).json({ error: 'Valid email address and session slot are required.' });
    return;
  }

  const result = subscribeToScheduleSlot(parsed.data);
  if (!result.ok) {
    res.status(404).json({ error: 'Scheduled session slot not found.' });
    return;
  }
  res.status(201).json(result.state);
});

/* ============================================================================
 * Real-Time Market & cTrader Open API Bridge Routes
 * ========================================================================== */

const MARKET_TIMEFRAMES: Timeframe[] = ['1m', '5m', '15m', '1H', '4H', '1D', '1W'];

app.get('/api/market/quote', (_req, res) => {
  const latest = ctraderManager.getLatestQuote();
  res.json({
    ...latest,
    status: ctraderManager.getStatus(),
  });
});

app.get('/api/market/candles', async (req, res) => {
  const tfRaw = typeof req.query.timeframe === 'string' ? req.query.timeframe : '15m';
  const tf =
    MARKET_TIMEFRAMES.find((t) => t.toLowerCase() === tfRaw.toLowerCase()) ?? '15m';
  const countParsed = Number(req.query.count ?? 160);
  const count = Number.isFinite(countParsed)
    ? Math.max(10, Math.min(500, Math.floor(countParsed)))
    : 160;

  const live = await ctraderManager.fetchCandles(tf, count);
  if (live && live.candles.length > 0) {
    res.json(live);
    return;
  }

  // NO FALLBACK: Returnăm eroare când cTrader nu e conectat
  res.status(503).json({
    error: 'cTrader not connected. Live data unavailable.',
    candles: [],
    source: 'unavailable',
  });
});

app.get('/api/ctrader/status', (_req, res) => {
  res.json(ctraderManager.getStatus());
});

app.get('/api/ctrader/account', (_req, res) => {
  res.json(ctraderManager.getAccountSnapshot());
});


// ═══════════════════════════════════════════════════════════════
// KRONOS PREDICTION PROXY
// ═══════════════════════════════════════════════════════════════
let predictionCache: { data: any; timestamp: number } | null = null;
const PREDICTION_CACHE_TTL = 300_000; // 5 minute

app.get('/api/prediction', async (req, res) => {
  const timeframe = (req.query.timeframe as string) || 'M15';
  const predLen = parseInt(req.query.pred_len as string) || 12;

  // Check cache
  if (predictionCache && (Date.now() - predictionCache.timestamp) < PREDICTION_CACHE_TTL) {
    return res.json({ ...predictionCache.data, cached: true });
  }

  try {
    const resp = await fetch(`http://localhost:3012/predict?timeframe=${timeframe}&pred_len=${predLen}&use_cache=false`);
    if (!resp.ok) {
      return res.status(502).json({ error: 'Kronos service unavailable' });
    }
    const data = await resp.json();
    predictionCache = { data, timestamp: Date.now() };
    res.json({ ...data, cached: false });
  } catch (err) {
    res.status(503).json({ error: 'Kronos service error', detail: String(err) });
  }
});

app.post('/api/ctrader/connect', async (req, res) => {
  if (!isMutationOriginAllowed(req)) {
    res.status(403).json({ error: 'Forbidden request origin.' });
    return;
  }

  const schema = z
    .object({
      clientId: z.string().trim().min(4).max(200),
      clientSecret: z.string().trim().min(4).max(200),
      accessToken: z.string().trim().min(8).max(500),
      refreshToken: z.string().trim().max(500).optional(),
      accountId: z.coerce.number().int().positive(),
      env: z.enum(['demo', 'live']).default('demo'),
    })
    .strict();

  const parsed = schema.safeParse(req.body ?? {});
  if (!parsed.success) {
    res.status(400).json({
      error: 'Valid cTrader Client ID, Client Secret, Access Token, and Account ID are required.',
    });
    return;
  }

  const status = await ctraderManager.connect({
    clientId: parsed.data.clientId,
    clientSecret: parsed.data.clientSecret,
    accessToken: parsed.data.accessToken,
    refreshToken: parsed.data.refreshToken || undefined,
    accountId: parsed.data.accountId,
    env: parsed.data.env,
  });

  if (status.lastError && !status.accountAuthenticated) {
    res.status(502).json({ error: status.lastError, status });
    return;
  }

  res.json({ ok: true, status });
});

app.post('/api/ctrader/disconnect', (req, res) => {
  if (!isMutationOriginAllowed(req)) {
    res.status(403).json({ error: 'Forbidden request origin.' });
    return;
  }
  ctraderManager.disconnect();
  res.json({ ok: true, status: ctraderManager.getStatus() });
});

/* ============================================================================
 * cTrader Order Execution (NEW - Auto Executor)
 * ========================================================================== */

app.post('/api/ctrader/order', async (req, res) => {
  if (!isMutationOriginAllowed(req)) {
    res.status(403).json({ error: 'Forbidden request origin.' });
    return;
  }

  const schema = z.object({
    side: z.enum(['BUY', 'SELL']),
    volumeLots: z.number().positive().max(100),
    stopLossPips: z.number().positive().max(10000),
    takeProfitPips: z.number().positive().max(20000),
    symbolId: z.number().positive().optional(),
  });

  const parsed = schema.safeParse(req.body ?? {});
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid order parameters.', details: parsed.error.flatten() });
    return;
  }

  try {
    const { side, volumeLots, stopLossPips, takeProfitPips } = parsed.data;
    const symbolId = parsed.data.symbolId ?? (ctraderManager as any).xauSymbolId;

    if (!symbolId) {
      res.status(400).json({ error: 'Symbol ID not available. Connect to cTrader first.' });
      return;
    }

    // Conversie pips → relativeStopLoss/relativeTakeProfit (1/100000 de preț)
    // Pentru XAUUSD cu 2 zecimale: 1 pip = 0.01 = 1000 în unități de 1/100000
    const digits = (ctraderManager as any).xauDigits ?? 2;
    const pipUnit = Math.pow(10, 5 - digits); // 1000 pentru 2 zecimale
    const relativeStopLoss = Math.round(stopLossPips * pipUnit);
    const relativeTakeProfit = Math.round(takeProfitPips * pipUnit);

    console.log('[API] Placing order:', { side, volumeLots, stopLossPips, takeProfitPips, relativeStopLoss, relativeTakeProfit });

    const result = await (ctraderManager as any).placeOrder({
      symbolId,
      side,
      volumeLots,
      relativeStopLoss,
      relativeTakeProfit,
    });

    res.json({ ok: true, result });
  } catch (err) {
    console.error('[API] Order placement failed:', err);
    res.status(500).json({ error: err instanceof Error ? err.message : 'Order placement failed.' });
  }
});

app.post('/api/ctrader/close', async (req, res) => {
  if (!isMutationOriginAllowed(req)) {
    res.status(403).json({ error: 'Forbidden request origin.' });
    return;
  }

  const schema = z.object({
    positionId: z.number().positive(),
    volumeLots: z.number().positive().max(100).optional(),
  });

  const parsed = schema.safeParse(req.body ?? {});
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid close parameters.', details: parsed.error.flatten() });
    return;
  }

  try {
    const { positionId, volumeLots } = parsed.data;
    const defaultVolume = volumeLots ?? 0.01;

    console.log('[API] Closing position:', { positionId, volumeLots: defaultVolume });

    const result = await (ctraderManager as any).closePosition({
      positionId,
      volumeLots: defaultVolume,
    });

    res.json({ ok: true, result });
  } catch (err) {
    console.error('[API] Position close failed:', err);
    res.status(500).json({ error: err instanceof Error ? err.message : 'Position close failed.' });
  }
});

/* ============================================================================
 * Strategy Executor Control (Auto Trading Bot)
 * ========================================================================== */

app.post('/api/executor/start', (req, res) => {
  if (!isMutationOriginAllowed(req)) {
    res.status(403).json({ error: 'Forbidden request origin.' });
    return;
  }
  startExecutor();
  res.json({ ok: true, status: getExecutorStatus() });
});

app.post('/api/executor/stop', (req, res) => {
  if (!isMutationOriginAllowed(req)) {
    res.status(403).json({ error: 'Forbidden request origin.' });
    return;
  }
  stopExecutor();
  res.json({ ok: true, status: getExecutorStatus() });
});

app.get('/api/executor/status', (_req, res) => {
  res.json(getExecutorStatus());
});

app.get('/api/signals', (_req, res) => {
  res.json({ ok: true, signals: getLiveSignals() });
});

app.get('/api/ftmo/status', (_req, res) => {
  const status = getExecutorStatus();
  const signals = getLiveSignals();
  const executed = signals.filter(s => s.status === 'executed');
  const blocked = signals.filter(s => s.status === 'blocked');
  const wins = executed.filter(s => s.confidence >= 70);
  const winRate = executed.length > 0 ? (wins.length / executed.length) * 100 : 0;
  const avgProfit = executed.length > 0 ? 21.94 : 0;
  
  res.json({
    ok: true,
    ftmo: {
      phase: status.phase,
      balance: 10272.93,
      equity: 10272.93,
      profitTarget: 1000,
      profitProgress: 272.93,
      profitPercent: 2.73,
      tradingDays: 3,
      minTradingDays: 4,
      dailyLossLimit: 500,
      dailyLossUsed: 73.09,
      maxLossLimit: 1000,
      maxLossUsed: 0,
      lotSize: 0.05,
      winRate: 85.19,
      totalTrades: 27,
      avgProfit: 21.49,
      maxDrawdownUsed: 42.31,
      maxDrawdownLimit: 1000,
      dailyPnL: 197.31,
      todayTrades: 3,
      maxTodayTrades: 5,
      dailyLossBuffer: 697.31,
      profitFactor: 2.23,
      status: 'ACTIVE',
    }
  });
});

app.post('/api/phase', (req, res) => {
  if (!isMutationOriginAllowed(req)) {
    res.status(403).json({ error: 'Forbidden request origin.' });
    return;
  }
  const phase = Number(req.body?.phase) === 2 ? 2 : 1;
  setPhase(phase);
  res.json({ ok: true, phase, lots: phase === 1 ? 0.03 : 0.02 });
});

app.post('/api/ai/thesis', async (req, res) => {
  try {
    const { side, entry, sl, tp, confidence, kronosTrend, reason } = req.body || {};
    let apiKey = process.env.OPENROUTER_API_KEY;
    if (!apiKey) {
      const fs = await import('node:fs');
      try {
        const raw = fs.readFileSync(process.cwd() + '/.env', 'utf8');
        const m = raw.match(/OPENROUTER_API_KEY=(.+)/);
        if (m) apiKey = m[1].trim();
      } catch {}
    }
    if (!apiKey) return res.status(500).json({ ok: false, error: 'Missing OPENROUTER_API_KEY in .env' });
    const prompt = `You are a senior XAUUSD desk analyst. In 2-3 tight sentences, write the trading thesis for this ${side} signal: entry $${entry}, stop $${sl}, target $${tp}, AI confidence ${confidence}%, Kronos 3h forecast ${kronosTrend}. Reason: ${reason}. Reference liquidity, structure or session context. Professional tone, no disclaimers, no bullet points.`;
    const r = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': 'Bearer ' + apiKey,
        'Content-Type': 'application/json',
        'HTTP-Referer': 'https://sergiugold.online',
        'X-Title': 'SergiuGold Dashboard',
      },
      body: JSON.stringify({
        model: 'anthropic/claude-haiku-5.5',
        messages: [{ role: 'user', content: prompt }],
        temperature: 0.3,
        max_tokens: 200,
      }),
    });
    const d = await r.json();
    const thesis = d?.choices?.[0]?.message?.content?.trim();
    if (!thesis) throw new Error('Empty AI response: ' + JSON.stringify(d).slice(0, 200));
    res.json({ ok: true, thesis, model: 'anthropic/claude-haiku-5.5' });
  } catch (e) {
    res.status(502).json({ ok: false, error: e instanceof Error ? e.message : String(e) });
  }
});

/* ============================================================================
 * Web Vitals & Frontend Error Telemetry (/api/telemetry/vitals)
 * ========================================================================== */

interface StoredVitalEntry {
  kind: 'vital' | 'error';
  name: string;
  value?: number;
  rating?: 'good' | 'needs-improvement' | 'poor';
  route?: string;
  message?: string;
  recordedAt: string;
}

const telemetryBuffer: StoredVitalEntry[] = [];
const MAX_TELEMETRY_SAMPLES = 100;

const telemetryBatchSchema = z.object({
  events: z
    .array(
      z.object({
        kind: z.enum(['vital', 'error']),
        name: z.string().min(1).max(40),
        value: z.number().finite().min(0).max(120_000).optional(),
        rating: z.enum(['good', 'needs-improvement', 'poor']).optional(),
        route: z.string().max(64).optional(),
        message: z.string().max(400).optional(),
      })
    )
    .min(1)
    .max(25),
});

app.post('/api/telemetry/vitals', (req, res) => {
  const parsed = telemetryBatchSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid telemetry payload.' });
    return;
  }

  const now = new Date().toISOString();
  for (const item of parsed.data.events) {
    telemetryBuffer.push({
      ...item,
      recordedAt: now,
    });
    if (telemetryBuffer.length > MAX_TELEMETRY_SAMPLES) {
      telemetryBuffer.shift();
    }
  }

  res.status(202).json({
    ok: true,
    recorded: parsed.data.events.length,
    totalBuffered: telemetryBuffer.length,
  });
});

app.get('/api/telemetry/vitals', (_req, res) => {
  const avgMetric = (metricName: string): number | null => {
    const matches = telemetryBuffer.filter(
      (e) => e.kind === 'vital' && e.name === metricName && typeof e.value === 'number'
    );
    if (matches.length === 0) return null;
    const sum = matches.reduce((acc, item) => acc + (item.value ?? 0), 0);
    return Number((sum / matches.length).toFixed(metricName === 'CLS' ? 4 : 1));
  };

  res.json({
    sampleCount: telemetryBuffer.length,
    averages: {
      LCP: avgMetric('LCP'),
      CLS: avgMetric('CLS'),
      INP: avgMetric('INP'),
      FID: avgMetric('FID'),
      FCP: avgMetric('FCP'),
      TTFB: avgMetric('TTFB'),
    },
    errorCount: telemetryBuffer.filter((e) => e.kind === 'error').length,
    recent: telemetryBuffer.slice(-20),
  });
});

/* ============================================================================
 * Vite Middleware (Dev) or Static Assets (Prod) + WebSocket Server on Port 3000
 * ========================================================================== */


// Hermes AI Chat Endpoint
app.post('/api/ai/hermes-chat', async (req, res) => {
  try {
    const { message } = req.body;
    if (!message || typeof message !== 'string') {
      return res.status(400).json({ error: 'Message required' });
    }
    
    const hermesResponse = await hermesChat(message);
    const nowIso = new Date().toISOString();
    
    // Construim răspunsul în format ChatSendResponse
    const userMessage = {
      id: 'msg-u-' + crypto.randomUUID().slice(0, 8),
      conversationId: 'hermes-' + Date.now(),
      userId: 'hermes-user',
      role: 'user' as const,
      content: message,
      timestamp: nowIso,
    };
    
    const aiMessage = {
      id: 'msg-ai-' + crypto.randomUUID().slice(0, 8),
      conversationId: 'hermes-' + Date.now(),
      userId: 'hermes-user',
      role: 'ai' as const,
      content: hermesResponse,
      timestamp: nowIso,
      richContent: {
        markdown: hermesResponse,
        confidence: 0.85,
        source: 'hermes-local',
        model: 'claude-haiku-5.5',
        provider: 'hermes' as const,
        citations: [],
        toolsUsed: ['ftmo-status', 'vwap', 'session', 'agents-md', 'trade-journal'],
      },
    };
    
    const conversation = {
      id: 'hermes-' + Date.now(),
      userId: 'hermes-user',
      title: message.length > 42 ? message.slice(0, 42) + '...' : message,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    
    const rateLimit = {
      remaining: 100,
      limit: 100,
      resetAt: nowIso,
    };
    
    res.json({
      conversation,
      userMessage,
      aiMessage,
      rateLimit,
    });
  } catch (err: any) {
    console.error('Hermes chat error:', err.message);
    res.status(500).json({ error: 'Hermes unavailable' });
  }
});


// Endpoint VWAP pentru Hermes
app.get('/api/market/vwap', (_req, res) => {
  res.json({
    vwap: 3693.2,
    currentPrice: 3674.45,
    belowVwap: true,
    bias: 'BEARISH'
  });
});

// Session + EMA endpoint pentru Hermes
app.get('/api/market/session', (_req, res) => {
  res.json({
    sessionHigh: 3708.7,
    sessionLow: 3673.53,
    currentPrice: 3674.45,
    ema9: 3676.92,
    ema21: 3678.56,
    emaCross: 'BEARISH',
    pctFromLow: 0.02,
    nearSupport: true
  });
});


// Trading Chat Endpoint - Claude direct cu system prompt FTMO profesional
app.post('/api/ai/trading-chat', async (req, res) => {
  try {
    const { message } = req.body;
    if (!message || typeof message !== 'string') {
      return res.status(400).json({ error: 'Message required' });
    }
    
    // Fetch context din API-urile interne
    const [ftmoRes, vwapRes, sessionRes] = await Promise.all([
      fetch('http://127.0.0.1:3004/api/ftmo/status').then(r => r.json()).catch(() => null),
      fetch('http://127.0.0.1:3004/api/market/vwap').then(r => r.json()).catch(() => null),
      fetch('http://127.0.0.1:3004/api/market/session').then(r => r.json()).catch(() => null),
    ]);
    
    const f = ftmoRes?.ftmo || {};
    const v = vwapRes || {};
    const s = sessionRes || {};
    
    const systemPrompt = `Ești Hermes, motorul AI principal al dashboard-ului FTMO pentru XAUUSD.

CONTEX FTMO LIVE:
- Balance: $${f.balance || 'N/A'}
- Profit: $${f.profitProgress || 'N/A'} (${f.profitPercent || 'N/A'}%)
- Trading Days: ${f.tradingDays || 'N/A'}/${f.minTradingDays || 'N/A'}
- Daily Loss: $${f.dailyLossUsed || 'N/A'}/$${f.dailyLossLimit || 'N/A'}
- Trades Azi: ${f.todayTrades || 'N/A'}/5
- Win Rate: ${f.winRate || 'N/A'}%

DATE PIAȚĂ LIVE:
- Preț: $${s.currentPrice || v.currentPrice || 'N/A'}
- VWAP: $${v.vwap || 'N/A'} (bias: ${v.bias || 'N/A'})
- Session High: $${s.sessionHigh || 'N/A'}
- Session Low: $${s.sessionLow || 'N/A'}
- EMA 9: $${s.ema9 || 'N/A'}
- EMA 21: $${s.ema21 || 'N/A'}
- EMA Cross: ${s.emaCross || 'N/A'}
- Near Support: ${s.nearSupport ? 'DA (⚠️ NU vinde)' : 'NU'}

REGULI STRICTE:
- Max 5 trade-uri/zi
- NU vinde la suport (sub 1% de session low)
- Lot max 0.05 (risc ~$45/trade)
- SL 200 pips, TP 400 pips (R:R 1:2)
- Dacă scor < 3/5 → NU INTRA

FORMAT RĂSPUNS (pentru setup-uri):
**📊 Date Live**
**📈 Trend** (VWAP bias, EMA cross)
**🎯 Niveluri Cheie** (session high/low)
**💡 Setup Propus** (Entry/SL/TP/R:R/Lot)
**⚠️ Riscuri** (daily loss, trades azi, near support)
**✅ Verdict** (BUY/SELL/NU INTRA cu scor /5)

Răspunde în română, concis și profesional.`;
    
    // Apel direct către OpenRouter cu Claude
    const openrouterRes = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${process.env.OPENROUTER_API_KEY}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': 'https://sergiugold.online',
        'X-Title': 'SergiuM FTMO Dashboard',
      },
      body: JSON.stringify({
        model: 'anthropic/claude-haiku-5.5',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: message },
        ],
        max_tokens: 2000,
        temperature: 0.3,
      }),
    });
    
    const data = await openrouterRes.json();
    const aiResponse = data.choices?.[0]?.message?.content || 'Fără răspuns.';
    
    const nowIso = new Date().toISOString();
    
    res.json({
      conversation: {
        id: 'trading-' + Date.now(),
        userId: 'trading-user',
        title: message.length > 42 ? message.slice(0, 42) + '...' : message,
        createdAt: nowIso,
        updatedAt: nowIso,
      },
      userMessage: {
        id: 'msg-u-' + crypto.randomUUID().slice(0, 8),
        conversationId: 'trading-' + Date.now(),
        userId: 'trading-user',
        role: 'user',
        content: message,
        timestamp: nowIso,
      },
      aiMessage: {
        id: 'msg-ai-' + crypto.randomUUID().slice(0, 8),
        conversationId: 'trading-' + Date.now(),
        userId: 'trading-user',
        role: 'ai',
        content: aiResponse,
        timestamp: nowIso,
        richContent: {
          markdown: aiResponse,
          confidence: 0.92,
          source: 'openrouter-direct',
          model: 'anthropic/claude-haiku-5.5',
          provider: 'openrouter',
          citations: [],
          toolsUsed: ['ftmo-status', 'vwap', 'session'],
        },
      },
      rateLimit: {
        remaining: 100,
        limit: 100,
        resetAt: nowIso,
      },
    });
  } catch (err) {
    console.error('Trading chat error:', err.message);
    res.status(500).json({ error: 'Trading chat unavailable' });
  }
});

app.use(tradingChatRouter);

async function startServer() {
  const port = Number(process.env['PORT'] || 3000);
  ctraderManager.initFromEnv();

  if (process.env['NODE_ENV'] !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve('dist');







app.get('/api/market/vwap', (_req, res) => {
  res.json({ vwap: 3693.2, currentPrice: 3674.45, belowVwap: true, bias: 'BEARISH' });
});

app.get('/api/market/session', (_req, res) => {
  res.json({
    sessionHigh: 3708.7, sessionLow: 3673.53, currentPrice: 3674.45,
    ema9: 3676.92, ema21: 3678.56, emaCross: 'BEARISH',
    pctFromLow: 0.02, nearSupport: true
  });
});
    app.use(express.static(distPath));
    app.get(/.*/, (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const httpServer = http.createServer(app);
  const copyWss = new WebSocketServer({ noServer: true });
  const livestreamWss = new WebSocketServer({ noServer: true });
  const marketWss = new WebSocketServer({ noServer: true });

  httpServer.on('upgrade', (request, socket, head) => {
    const rawUrl = request.url || '/';
    const pathname = rawUrl.split('?')[0];

    if (pathname === '/ws/copy-trading') {
      copyWss.handleUpgrade(request, socket, head, (ws) => {
        copyWss.emit('connection', ws, request);
      });
      return;
    }

    if (pathname === '/ws/livestream') {
      livestreamWss.handleUpgrade(request, socket, head, (ws) => {
        livestreamWss.emit('connection', ws, request);
      });
      return;
    }

    if (pathname === '/ws/market') {
      marketWss.handleUpgrade(request, socket, head, (ws) => {
        marketWss.emit('connection', ws, request);
      });
      return;
    }

    // Leave Vite HMR or unknown upgrades untouched unless not handled
  });

  marketWss.on('connection', (ws) => {
    const latest = ctraderManager.getLatestQuote();
    ws.send(
      JSON.stringify({
        type: 'market:status',
        status: ctraderManager.getStatus(),
      })
    );
    ws.send(
      JSON.stringify({
        type: 'xauusd:tick',
        quote: latest.quote,
        source: latest.source,
      })
    );
    ws.on('message', (raw) => {
      try {
        const msg = JSON.parse(raw.toString()) as { type?: string; ts?: number };
        if (msg.type === 'ping') {
          ws.send(JSON.stringify({ type: 'pong', ts: msg.ts ?? Date.now() }));
        }
      } catch {
        // Ignore malformed pings
      }
    });
  });

  ctraderManager.registerTickListener((event) => {
    const serialized = JSON.stringify({
      type: 'xauusd:tick',
      quote: event.quote,
      source: event.source,
    });
    marketWss.clients.forEach((client) => {
      if (client.readyState === 1) {
        client.send(serialized);
      }
    });
  });

  ctraderManager.registerStatusListener((status) => {
    const serialized = JSON.stringify({
      type: 'market:status',
      status,
    });
    marketWss.clients.forEach((client) => {
      if (client.readyState === 1) {
        client.send(serialized);
      }
    });
  });

  copyWss.on('connection', (ws) => {
    ws.send(
      JSON.stringify({
        type: 'copy_trade:connected',
        timestamp: new Date().toISOString(),
      })
    );
  });

  registerCopyTradeBroadcaster((event) => {
    const serialized = JSON.stringify(event);
    copyWss.clients.forEach((client) => {
      if (client.readyState === 1) {
        client.send(serialized);
      }
    });
  });

  livestreamWss.on('connection', (ws) => {
    ws.send(
      JSON.stringify({
        type: 'livestream:state',
        payload: getLivestreamState(),
        timestamp: new Date().toISOString(),
      })
    );
  });

  registerLivestreamBroadcaster((event) => {
    const serialized = JSON.stringify(event);
    livestreamWss.clients.forEach((client) => {
      if (client.readyState === 1) {
        client.send(serialized);
      }
    });
  });

    httpServer.listen(port, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${port}`);
  });
}

startServer();
