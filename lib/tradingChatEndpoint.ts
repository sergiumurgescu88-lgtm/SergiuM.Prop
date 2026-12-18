import { Router, Request, Response } from 'express';
import { evaluateRisk } from './riskEngine';
import { technicalAgent, riskAgent, contextAgent, combineSubAgents } from './subAgents';

const router = Router();

router.post('/api/ai/trading-chat', async (req: Request, res: Response) => {
  try {
    const { message } = req.body;
    if (!message || typeof message !== 'string') {
      return res.status(400).json({ error: 'Message required' });
    }

    const [ftmoRes, vwapRes, sessionRes, qlibRes] = await Promise.all([
      fetch('http://127.0.0.1:3004/api/ftmo/status').then(r => r.json()).catch(() => null),
      fetch('http://127.0.0.1:3004/api/market/vwap').then(r => r.json()).catch(() => null),
      fetch('http://127.0.0.1:3004/api/market/session').then(r => r.json()).catch(() => null),
      fetch('http://127.0.0.1:3007/predict?symbol=XAUUSD').then(r => r.json()).catch(() => null),
    ]);

    const f = ftmoRes?.ftmo || {};
    const v = vwapRes || {};
    const s = sessionRes || {};

    const techAnalysis = technicalAgent(v, s);
    const riskAnalysis = riskAgent(f);
    const contextAnalysis = contextAgent(s);
    const combined = combineSubAgents(techAnalysis, riskAnalysis, contextAnalysis);

    const qlibDir = qlibRes?.direction || 'N/A';
    const qlibConf = qlibRes?.confidence || 'N/A';

    const subAgentsText = [
      '🤖 SUB-AGENTS ANALYSIS:',
      '━━━━━━━━━━━━━━━━━━━━━━━━',
      techAnalysis.agent + ': ' + techAnalysis.verdict + ' (confidence: ' + (techAnalysis.confidence * 100).toFixed(0) + '%)',
      ...techAnalysis.details.map(d => '  - ' + d),
      '',
      riskAnalysis.agent + ': ' + riskAnalysis.verdict + ' (confidence: ' + (riskAnalysis.confidence * 100).toFixed(0) + '%)',
      ...riskAnalysis.details.map(d => '  - ' + d),
      '',
      contextAnalysis.agent + ': ' + contextAnalysis.verdict,
      ...contextAnalysis.details.map(d => '  - ' + d),
      '',
      '📊 QLIB ML PREDICTION (XAUUSD):',
      '  - Direction: ' + qlibDir,
      '  - Confidence: ' + qlibConf,
      '',
      '🎯 COMBINED VERDICT: ' + combined.finalVerdict + ' (scor: ' + combined.score + '/5)',
      '━━━━━━━━━━━━━━━━━━━━━━━━',
    ].join('\n');

    const riskCheck = evaluateRisk(f);
    const riskBlock = riskCheck.allowed ? '' : 
      '\n\n🚨 BLOCAT DE RISK ENGINE:\n' + riskCheck.reason + '\n' + (riskCheck.suggestion || '') + '\nNu sugera trade-uri.';

    const systemPrompt = 'Ești Hermes, motorul AI principal al dashboard-ului FTMO pentru XAUUSD.\n\n' +
      subAgentsText + '\n\n' +
      'CONTEX FTMO LIVE:\n' +
      '- Balance: $' + (f.balance || 'N/A') + '\n' +
      '- Profit: $' + (f.profitProgress || 'N/A') + ' (' + (f.profitPercent || 'N/A') + '%)\n' +
      '- Trading Days: ' + (f.tradingDays || 'N/A') + '/' + (f.minTradingDays || 'N/A') + '\n' +
      '- Daily Loss: $' + (f.dailyLossUsed || 'N/A') + '/$' + (f.dailyLossLimit || 'N/A') + '\n' +
      '- Trades Azi: ' + (f.todayTrades || 'N/A') + '/5\n' +
      '- Win Rate: ' + (f.winRate || 'N/A') + '%\n\n' +
      'DATE PIAȚĂ LIVE:\n' +
      '- Preț: $' + (s.currentPrice || v.currentPrice || 'N/A') + '\n' +
      '- VWAP: $' + (v.vwap || 'N/A') + ' (bias: ' + (v.bias || 'N/A') + ')\n' +
      '- Session High: $' + (s.sessionHigh || 'N/A') + '\n' +
      '- Session Low: $' + (s.sessionLow || 'N/A') + '\n' +
      '- EMA 9: $' + (s.ema9 || 'N/A') + '\n' +
      '- EMA 21: $' + (s.ema21 || 'N/A') + '\n' +
      '- EMA Cross: ' + (s.emaCross || 'N/A') + '\n' +
      '- Near Support: ' + (s.nearSupport ? 'DA (⚠️ NU vinde)' : 'NU') + '\n\n' +
      'REGULI STRICTE:\n' +
      '- Max 5 trade-uri/zi\n' +
      '- NU vinde la suport (sub 1% de session low)\n' +
      '- Lot max 0.05 (risc ~$45/trade)\n' +
      '- SL 200 pips, TP 400 pips (R:R 1:2)\n' +
      '- Dacă scor < 3/5 → NU INTRA\n' +
      riskBlock + '\n\n' +
      'FORMAT RĂSPUNS (pentru setup-uri):\n' +
      '**📊 Date Live**\n**📈 Trend**\n**🎯 Niveluri Cheie**\n**💡 Setup Propus**\n**⚠️ Riscuri**\n**✅ Verdict**\n\n' +
      'Răspunde în română, concis și profesional.';

    const openrouterRes = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': 'Bearer ' + process.env.OPENROUTER_API_KEY,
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
          toolsUsed: ['ftmo-status', 'vwap', 'session', 'qlib-ml', 'risk-engine', 'sub-agents'],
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

export default router;
