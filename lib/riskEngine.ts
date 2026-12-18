// Risk Engine — Hard limits inspirat de NOFX (#10 GitHub AI Trading)
// Integrat în trading-chat endpoint

export interface RiskCheckResult {
  allowed: boolean;
  reason?: string;
  severity: 'safe' | 'warning' | 'critical';
  metrics: {
    dailyLossPct: number;
    tradesToday: number;
    tradesMax: number;
    drawdownPct: number;
    profitPct: number;
  };
  suggestion?: string;
}

export function evaluateRisk(ftmo: any): RiskCheckResult {
  const dailyLossUsed = ftmo?.dailyLossUsed || 0;
  const dailyLossLimit = ftmo?.dailyLossLimit || 500;
  const todayTrades = ftmo?.todayTrades || 0;
  const maxTodayTrades = ftmo?.maxTodayTrades || 5;
  const maxDrawdownUsed = ftmo?.maxDrawdownUsed || 0;
  const maxDrawdownLimit = ftmo?.maxDrawdownLimit || 1000;
  const profitPercent = ftmo?.profitPercent || 0;

  const dailyLossPct = (dailyLossUsed / dailyLossLimit) * 100;
  const drawdownPct = (maxDrawdownUsed / maxDrawdownLimit) * 100;

  const metrics = {
    dailyLossPct: Math.round(dailyLossPct * 10) / 10,
    tradesToday: todayTrades,
    tradesMax: maxTodayTrades,
    drawdownPct: Math.round(drawdownPct * 10) / 10,
    profitPct: Math.round(profitPercent * 10) / 10,
  };

  // 🚨 CRITICAL: Daily loss > 80% → HARD BLOCK
  if (dailyLossPct >= 80) {
    return {
      allowed: false,
      reason: `🚨 DAILY LOSS CRITIC: $${dailyLossUsed}/$${dailyLossLimit} (${dailyLossPct.toFixed(1)}%)`,
      severity: 'critical',
      metrics,
      suggestion: 'OPREȘTE tradingul pentru azi. Contul FTMO e în pericol.',
    };
  }

  // 🚨 CRITICAL: Drawdown > 80% → HARD BLOCK
  if (drawdownPct >= 80) {
    return {
      allowed: false,
      reason: `🚨 MAX DRAWDOWN CRITIC: $${maxDrawdownUsed}/$${maxDrawdownLimit} (${drawdownPct.toFixed(1)}%)`,
      severity: 'critical',
      metrics,
      suggestion: 'OPREȘTE tradingul. Aproape de fail FTMO.',
    };
  }

  // ⚠️ WARNING: Overtrading (>= max trades)
  if (todayTrades >= maxTodayTrades) {
    return {
      allowed: false,
      reason: `⚠️ OVERTRADING: ${todayTrades}/${maxTodayTrades} trades azi`,
      severity: 'warning',
      metrics,
      suggestion: 'Ai atins limita zilnică. Lecția din 17/12: 23 trades = discipline 29%. Calitate > cantitate.',
    };
  }

  // ⚠️ WARNING: Daily loss > 60%
  if (dailyLossPct >= 60) {
    return {
      allowed: true,
      reason: `⚠️ Daily loss ridicat: ${dailyLossPct.toFixed(1)}%`,
      severity: 'warning',
      metrics,
      suggestion: 'Poți continua, dar cu lot REDUS (0.02 în loc de 0.05). Fii selectiv.',
    };
  }

  // ⚠️ WARNING: 4/5 trades folosite
  if (todayTrades >= maxTodayTrades - 1) {
    return {
      allowed: true,
      reason: `⚠️ Ultimul trade disponibil: ${todayTrades}/${maxTodayTrades}`,
      severity: 'warning',
      metrics,
      suggestion: 'Folosește ultimul trade DOAR pentru setup 5/5. Nu forța.',
    };
  }

  // ✅ SAFE
  return {
    allowed: true,
    severity: 'safe',
    metrics,
    suggestion: `Risc controlat. ${maxTodayTrades - todayTrades} trades disponibile azi.`,
  };
}

// Position sizing calculator (NOFX-style)
export function calculatePositionSize(
  balance: number,
  riskPerTradePct: number,
  stopLossPips: number,
  pipValue: number = 1 // pentru XAUUSD: 1 lot = $1/pip
): { lots: number; riskUSD: number } {
  const riskUSD = balance * (riskPerTradePct / 100);
  const lots = riskUSD / (stopLossPips * pipValue);
  return {
    lots: Math.round(lots * 100) / 100,
    riskUSD: Math.round(riskUSD * 100) / 100,
  };
}
