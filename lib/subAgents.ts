// Sub-Agents Pattern — inspirat de TradingAgents (#1 GitHub, 121.9k stele)
// 3 agenți specializați → Hermes combină → verdict final

export interface SubAgentResult {
  agent: string;
  verdict: string;
  confidence: number;
  details: string[];
}

// Agent 1: Technical Analysis
export function technicalAgent(vwap: any, session: any): SubAgentResult {
  const details: string[] = [];
  let score = 0;
  let maxScore = 4;

  // VWAP bias
  if (vwap?.bias === 'BEARISH') {
    details.push('VWAP: BEARISH (preț sub VWAP)');
    score++;
  } else if (vwap?.bias === 'BULLISH') {
    details.push('VWAP: BULLISH (preț peste VWAP)');
  } else {
    details.push('VWAP: NEUTRU');
  }

  // EMA cross
  if (session?.emaCross === 'BEARISH') {
    details.push('EMA 9/21: BEARISH cross');
    score++;
  } else if (session?.emaCross === 'BULLISH') {
    details.push('EMA 9/21: BULLISH cross');
  } else {
    details.push('EMA 9/21: NEUTRU');
  }

  // Near support/resistance
  if (session?.nearSupport) {
    details.push('⚠️ Preț aproape de session low (NU vinde)');
  } else if (session?.pctFromLow && session.pctFromLow < 1) {
    details.push(`Preț la ${session.pctFromLow}% de session low`);
  }

  const bias = vwap?.bias === session?.emaCross ? vwap?.bias : 'MIXED';
  const confidence = score / maxScore;

  return {
    agent: 'Technical Analyst',
    verdict: bias,
    confidence,
    details,
  };
}

// Agent 2: Risk Assessment
export function riskAgent(ftmo: any): SubAgentResult {
  const details: string[] = [];
  const dailyLossPct = ((ftmo?.dailyLossUsed || 0) / (ftmo?.dailyLossLimit || 500)) * 100;
  const tradesUsed = ftmo?.todayTrades || 0;
  const tradesMax = ftmo?.maxTodayTrades || 5;

  let allowed = true;
  let severity = 'safe';

  if (dailyLossPct >= 80) {
    details.push(`🚨 DAILY LOSS CRITIC: ${dailyLossPct.toFixed(1)}%`);
    allowed = false;
    severity = 'critical';
  } else if (dailyLossPct >= 60) {
    details.push(`⚠️ Daily loss ridicat: ${dailyLossPct.toFixed(1)}%`);
    severity = 'warning';
  } else {
    details.push(`✅ Daily loss controlat: ${dailyLossPct.toFixed(1)}%`);
  }

  if (tradesUsed >= tradesMax) {
    details.push(`🚨 OVERTRADING: ${tradesUsed}/${tradesMax}`);
    allowed = false;
    severity = 'critical';
  } else if (tradesUsed >= tradesMax - 1) {
    details.push(`⚠️ Ultimul trade: ${tradesUsed}/${tradesMax}`);
    severity = 'warning';
  } else {
    details.push(`✅ Trades disponibile: ${tradesMax - tradesUsed}`);
  }

  return {
    agent: 'Risk Manager',
    verdict: allowed ? 'APPROVED' : 'BLOCKED',
    confidence: severity === 'safe' ? 1 : severity === 'warning' ? 0.7 : 0,
    details,
  };
}

// Agent 3: Market Context
export function contextAgent(session: any): SubAgentResult {
  const details: string[] = [];

  if (session?.sessionHigh && session?.sessionLow) {
    const range = session.sessionHigh - session.sessionLow;
    const currentPos = ((session.currentPrice - session.sessionLow) / range) * 100;
    details.push(`Session range: $${session.sessionLow} - $${session.sessionHigh}`);
    details.push(`Preț la ${currentPos.toFixed(1)}% din range`);

    if (currentPos < 20) {
      details.push('📍 Zona de jos a range-ului (potențial support)');
    } else if (currentPos > 80) {
      details.push('📍 Zona de sus a range-ului (potențial resistance)');
    } else {
      details.push('📍 Zona mediană a range-ului');
    }
  }

  return {
    agent: 'Market Context',
    verdict: 'INFO',
    confidence: 0.9,
    details,
  };
}

// Combină rezultatele sub-agenților
export function combineSubAgents(
  technical: SubAgentResult,
  risk: SubAgentResult,
  context: SubAgentResult
): { finalVerdict: string; score: number; reasoning: string[] } {
  const reasoning: string[] = [];

  // Dacă Risk Manager blochează → verdict final BLOCKED
  if (risk.verdict === 'BLOCKED') {
    return {
      finalVerdict: 'NU INTRA',
      score: 0,
      reasoning: [...risk.details, 'Risk Manager a blocat trade-ul'],
    };
  }

  // Calculăm scorul final
  let score = 0;
  if (technical.verdict === 'BEARISH') score += 2;
  else if (technical.verdict === 'BULLISH') score += 2;
  else score += 1;

  if (risk.confidence >= 0.9) score += 2;
  else if (risk.confidence >= 0.7) score += 1;

  const finalVerdict = score >= 4 ? 'EXECUTĂ' : score >= 3 ? 'AȘTEAPTĂ' : 'NU INTRA';

  reasoning.push(...technical.details);
  reasoning.push(...risk.details);
  reasoning.push(...context.details);

  return { finalVerdict, score: Math.min(score, 5), reasoning };
}
