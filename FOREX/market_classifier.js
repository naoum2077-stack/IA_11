// ============================================================
// MARKET CLASSIFIER — Identifies the current market state
// Returns: { state, description, confidenceAdjust }
// ============================================================

function classifyMarket(candles) {
    if (candles.length < 20) {
        return { state: 'unknown', description: 'Insufficient data', confidenceAdjust: 0.85 };
    }

    const cls = candles.map(c => parseFloat(c.close));
    const h   = candles.map(c => parseFloat(c.high));
    const l   = candles.map(c => parseFloat(c.low));

    function ema(arr, p) {
        const k = 2 / (p + 1);
        let v = arr.slice(0, p).reduce((a, b) => a + b) / p;
        for (let i = p; i < arr.length; i++) v = arr[i] * k + v * (1 - k);
        return v;
    }

    const e10 = ema(cls, 10);
    const e20 = ema(cls, 20);
    const e50 = ema(cls, Math.min(50, cls.length - 1));
    const current = cls[cls.length - 1];

    const recentHigh = Math.max(...h.slice(-15));
    const recentLow  = Math.min(...l.slice(-15));
    const rangeSize  = (recentHigh - recentLow) / recentLow;

    const strongUptrend   = e10 > e20 && e20 > e50;
    const strongDowntrend = e10 < e20 && e20 < e50;

    let state = 'trending';
    let description = '';
    let confidenceAdjust = 1.0;

    if (strongUptrend) {
        state = 'trending_up';
        description = 'Strong uptrend detected';
        confidenceAdjust = 1.05;
    } else if (strongDowntrend) {
        state = 'trending_down';
        description = 'Strong downtrend detected';
        confidenceAdjust = 1.05;
    } else if (rangeSize < 0.003) {
        state = 'ranging';
        description = 'Market ranging/consolidating';
        confidenceAdjust = 0.83;
    } else {
        state = 'normal';
        description = 'Standard market conditions';
        confidenceAdjust = 1.0;
    }

    return { state, description, confidenceAdjust };
}
