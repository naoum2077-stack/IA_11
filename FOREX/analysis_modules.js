// ============================================================
// ANALYSIS MODULES — 8 Independent Analysis Schools
// Each module returns: { bias: 1 (bull) or -1 (bear), strength: 0.0–1.0 }
// ============================================================

// ─── Helper Utilities ───────────────────────────────────────

function closes(candles) { return candles.map(c => parseFloat(c.close)); }
function highs(candles)  { return candles.map(c => parseFloat(c.high));  }
function lows(candles)   { return candles.map(c => parseFloat(c.low));   }
function opens(candles)  { return candles.map(c => parseFloat(c.open));  }
function volumes(candles){ return candles.map(c => parseFloat(c.volume || 0)); }

function ema(values, period) {
    if (values.length < period) return values[0] || 0;
    const k = 2 / (period + 1);
    let result = values.slice(0, period).reduce((a, b) => a + b) / period;
    for (let i = period; i < values.length; i++) {
        result = values[i] * k + result * (1 - k);
    }
    return result;
}

function sma(values, period) {
    const slice = values.slice(0, period);
    return slice.reduce((a, b) => a + b, 0) / slice.length;
}

function clamp(val, min, max) { return Math.max(min, Math.min(max, val)); }

// ─── MODULE 1: Trend Analysis (Weight: 20%) ─────────────────
function analyzeTrend(candles) {
    const cls = closes(candles);
    const { trend } = Indicators.calculateSupertrend(candles, 10, 3);
    const lastTrend = trend[trend.length - 1];
    
    // Fallback and combination with EMA
    const ema200 = ema(cls, 200);
    const ema50 = ema(cls, 50);
    const currentPrice = cls[cls.length - 1];
    const prevPrice = cls[cls.length - 2] || currentPrice;
    
    let bullSignals = 0, bearSignals = 0;
    if (lastTrend === 1) bullSignals += 3; else if (lastTrend === -1) bearSignals += 3;
    if (currentPrice > ema200) bullSignals++; else bearSignals++;
    if (ema50 > ema200) bullSignals++; else bearSignals++;
    if (currentPrice > prevPrice) bullSignals++; else bearSignals++;

    const bias = bullSignals > bearSignals ? 1 : -1;
    const strength = clamp(Math.max(bullSignals, bearSignals) / 6, 0.4, 1.0);
    
    return { bias, strength, detail: `Supertrend=${lastTrend > 0 ? 'UP' : 'DN'}, EMA200=${currentPrice > ema200 ? 'ABOVE' : 'BELOW'}` };
}

// ─── MODULE 2: Market Structure (Weight: 20%) ────────────────
function analyzeMarketStructure(candles) {
    if (candles.length < 10) return { bias: 1, strength: 0.3, detail: 'Insufficient data' };
    const h = highs(candles);
    const l = lows(candles);
    const cls = closes(candles);
    const swingHighs = [];
    const swingLows  = [];
    for (let i = 1; i < Math.min(h.length - 1, 30); i++) {
        if (h[i] > h[i - 1] && h[i] > h[i + 1]) swingHighs.push({ idx: i, val: h[i] });
        if (l[i] < l[i - 1] && l[i] < l[i + 1]) swingLows.push({ idx: i, val: l[i] });
    }
    let bullSignals = 0, bearSignals = 0;
    let bosConfirmed = false;
    if (swingHighs.length >= 2) {
        if (swingHighs[0].val > swingHighs[1].val) bullSignals += 2;
        else bearSignals += 2;
    }
    if (swingLows.length >= 2) {
        if (swingLows[0].val > swingLows[1].val) bullSignals += 2;
        else bearSignals += 2;
    }
    // Break of Structure (BOS) detection on latest price
    const lastCls = cls[cls.length - 1];
    if (swingHighs.length > 0 && lastCls > swingHighs[0].val) {
        bullSignals += 3;
        bosConfirmed = true;
    }
    if (swingLows.length > 0 && lastCls < swingLows[0].val) {
        bearSignals += 3;
        bosConfirmed = true;
    }
    const total = bullSignals + bearSignals || 1;
    const bias = bullSignals >= bearSignals ? 1 : -1;
    let strength = clamp(Math.max(bullSignals, bearSignals) / total, 0.3, 1.0);
    if (bosConfirmed) strength = clamp(strength + 0.1, 0.3, 1.0);
    return { bias, strength, detail: `SH:${swingHighs.length} SL:${swingLows.length} BOS:${bosConfirmed}` };
}

// ─── MODULE 3: Price Action (Weight: 15%) ────────────────────
function analyzePriceAction(candles) {
    const pattern = Indicators.detectPriceAction(candles);
    if (pattern) {
        return { 
            bias: pattern.bias, 
            strength: pattern.strength, 
            detail: `Pattern: ${pattern.type.replace('_', ' ')}` 
        };
    }
    
    // Default to basic candle sentiment if no specific pattern
    const last = candles[candles.length - 1];
    const bias = last.close > last.open ? 1 : -1;
    return { bias, strength: 0.3, detail: 'Neutral Sentiment' };
}

// ─── MODULE 4: Liquidity Analysis (Weight: 15%) ──────────────
function analyzeLiquidity(candles) {
    const gaps = Indicators.detectFVG(candles);
    const lastGap = gaps.find(g => g.index >= candles.length - 5);
    
    if (lastGap) {
        // A Bullish FVG below price acts as support (liquidity pool)
        // A Bearish FVG above price acts as resistance
        const lastPrice = candles[candles.length - 1].close;
        if (lastGap.type === 'BULLISH_FVG' && lastPrice > lastGap.top) {
            return { bias: 1, strength: 0.85, detail: 'FVG Liquidity Support' };
        } else if (lastGap.type === 'BEARISH_FVG' && lastPrice < lastGap.bottom) {
            return { bias: -1, strength: 0.85, detail: 'FVG Liquidity Resistance' };
        }
    }

    return { bias: 1, strength: 0.3, detail: 'No clear Liquidity context' };
}

// ─── MODULE 5: Support & Resistance (Weight: 10%) ───────────
function analyzeSupportResistance(candles) {
    if (candles.length < 20) return { bias: 1, strength: 0.3, detail: 'Insufficient data' };
    const cls = closes(candles);
    const currentPrice = cls[cls.length - 1];
    let bullScore = 0, bearScore = 0;
    const recentAbove = cls.slice(-5).filter(p => p > currentPrice).length;
    if (recentAbove > 3) bullScore += 1; else bearScore += 1;
    const total = bullScore + bearScore || 1;
    const bias = bullScore >= bearScore ? 1 : -1;
    const strength = clamp(Math.max(bullScore, bearScore) / (total + 1), 0.3, 1.0);
    return { bias, strength, detail: `TrendRel:${recentAbove}/5` };
}

// ─── MODULE 6: Supply & Demand (Weight: 10%) ─────────────────
function analyzeSupplyDemand(candles) {
    if (candles.length < 10) return { bias: 1, strength: 0.3, detail: 'Insufficient data' };
    const cls = closes(candles);
    const o = opens(candles);
    const lastCls = cls[cls.length - 1];
    const lastOpen = o[o.length - 1];
    let bullScore = 0, bearScore = 0;
    if (lastCls > lastOpen && (lastCls - lastOpen) / (lastCls * 0.001) > 1) bullScore += 2;
    else if (lastCls < lastOpen && (lastOpen - lastCls) / (lastCls * 0.001) > 1) bearScore += 2;
    const total = bullScore + bearScore || 1;
    const bias = bullScore >= bearScore ? 1 : -1;
    const strength = clamp(Math.max(bullScore, bearScore) / (total + 1), 0.3, 1.0);
    return { bias, strength, detail: `Bull:${bullScore} Bear:${bearScore}` };
}

// ─── MODULE 7: Momentum Analysis (Weight: 5%) ────────────────
function analyzeMomentum(candles) {
    const sar = Indicators.calculateParabolicSAR(candles);
    const lastSAR = sar[sar.length - 1];
    const lastPrice = candles[candles.length - 1].close;
    
    let bias = lastPrice > lastSAR ? 1 : -1;
    let strength = 0.6; // Basic momentum strength
    
    // Complement with RSI for confirmation
    const cls = closes(candles).slice(-15);
    const rsiValue = rsi(cls, 14); // Assume rsi helper exists
    if (bias === 1 && rsiValue > 55) strength += 0.2;
    if (bias === -1 && rsiValue < 45) strength += 0.2;
    
    return { bias, strength: clamp(strength, 0.4, 0.9), detail: `SAR=${lastPrice > lastSAR ? 'UP' : 'DN'}, RSI=${rsiValue.toFixed(1)}` };
}

// Internal RSI helper for module
function rsi(prices, period) {
    if (prices.length < period + 1) return 50;
    let gains = 0, losses = 0;
    for (let i = prices.length - period; i < prices.length; i++) {
        const diff = prices[i] - prices[i - 1];
        if (diff >= 0) gains += diff;
        else losses -= diff;
    }
    const rs = gains / (losses || 1e-9);
    return 100 - (100 / (1 + rs));
}
// ─── MODULE 8: Candle Behavior (Weight: 5%) ──────────────────
function analyzeCandleBehavior(candles) {
    if (candles.length < 5) return { bias: 1, strength: 0.3, detail: 'Insufficient data' };
    const o = opens(candles);
    const cls = closes(candles);
    let bullScore = 0, bearScore = 0;
    if (cls[1] < o[1] && cls[0] > o[0] && cls[0] > o[1]) bullScore += 3;
    else if (cls[1] > o[1] && cls[0] < o[0] && cls[0] < o[1]) bearScore += 3;
    const total = bullScore + bearScore || 1;
    const bias = bullScore >= bearScore ? 1 : -1;
    const strength = clamp(Math.max(bullScore, bearScore) / (total + 1), 0.3, 1.0);
    return { bias, strength, detail: `PatternsDet` };
}

// ─── MODULE 9: Binary Probability (Weight: 20%) ───────────────
function analyzeBinaryProbability(candles) {
    if (candles.length < 20) return { bias: 1, strength: 0.3, detail: 'Calculating...' };
    
    const last = candles[candles.length - 1];
    const bb = Indicators.calculateBollingerBands(candles);
    const stoch = Indicators.calculateStochastic(candles);
    
    let bullScore = 0, bearScore = 0;
    
    // BB Touch/Pierce Logic (Mean Reversion)
    if (last.low <= bb.lower) bullScore += 3;
    if (last.high >= bb.upper) bearScore += 3;
    
    // Stochastic Extreme Cross logic
    if (stoch.k < 20 && stoch.k > stoch.d) bullScore += 2;
    if (stoch.k > 80 && stoch.k < stoch.d) bearScore += 2;
    
    // Consecutive Candle exhaustion detection (Scalping logic)
    const recent = candles.slice(-4);
    const redCount = recent.filter(c => c.close < c.open).length;
    const greenCount = recent.filter(c => c.close > c.open).length;
    
    if (redCount >= 3) bullScore += 1; // High prob of green correction
    if (greenCount >= 3) bearScore += 1; // High prob of red correction

    const bias = bullScore >= bearScore ? 1 : -1;
    const strength = clamp(Math.max(bullScore, bearScore) / 6, 0.3, 1.0);
    
    return { 
        bias, 
        strength, 
        detail: `BB=${last.close > bb.middle ? 'UP' : 'DN'}, StochK=${Math.round(stoch.k)}`
    };
}

const AnalysisModules = {
    analyzeTrend,
    analyzeMarketStructure,
    analyzePriceAction,
    analyzeLiquidity,
    analyzeSupportResistance,
    analyzeSupplyDemand,
    analyzeMomentum,
    analyzeCandleBehavior,
    analyzeBinaryProbability
};
