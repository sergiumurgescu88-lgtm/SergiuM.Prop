import type { OrderSide } from '@/types/trading';

const XAU_CONTRACT_OZ = 100; // 1.00 standard lot = 100 troy ounces

export function formatPrice(value: number): string {
  return value.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function formatCurrency(value: number, showSign = false): string {
  const absFormatted = Math.abs(value).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

  if (value < 0) {
    return `-$${absFormatted}`;
  }
  if (showSign && value > 0) {
    return `+$${absFormatted}`;
  }
  return `$${absFormatted}`;
}

export function formatLots(lots: number): string {
  return lots.toFixed(2);
}

export function formatPercent(value: number, showSign = true): string {
  const absFormatted = Math.abs(value).toFixed(2);
  if (value < 0) return `-${absFormatted}%`;
  if (showSign && value > 0) return `+${absFormatted}%`;
  return `${absFormatted}%`;
}

export function calculatePositionPnl(
  side: OrderSide,
  entryPrice: number,
  currentPrice: number,
  volumeLots: number
): number {
  const direction = side === 'BUY' ? 1 : -1;
  return (currentPrice - entryPrice) * direction * volumeLots * XAU_CONTRACT_OZ;
}

export function calculateRequiredMargin(
  price: number,
  volumeLots: number,
  leverage: number
): number {
  if (leverage <= 0) return 0;
  return (price * volumeLots * XAU_CONTRACT_OZ) / leverage;
}

export function calculatePipDistance(priceA: number, priceB: number): number {
  return Math.abs(priceA - priceB) * 10; // 1 pip = $0.10 on XAUUSD
}
