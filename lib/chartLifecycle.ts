import type { IChartApi } from 'lightweight-charts';

const disposedObjects = new WeakSet<object>();

export function markChartDisposed(
  ...objects: Array<object | null | undefined>
): void {
  for (const obj of objects) {
    if (obj && typeof obj === 'object') {
      disposedObjects.add(obj);
    }
  }
}

export function isChartObjectDisposed(
  obj: object | null | undefined
): boolean {
  if (!obj || typeof obj !== 'object') return true;
  return disposedObjects.has(obj);
}

export function safeRemoveChart(
  chart: IChartApi | null | undefined,
  ...related: Array<object | null | undefined>
): void {
  markChartDisposed(chart, ...related);
  if (!chart) return;
  try {
    chart.remove();
  } catch {
    // Ignore if already disposed
  }
}
