// indicators.js — Real Technical Analysis Engine (6 Indicators, No Randomness)
// ─────────────────────────────────────────────────────────────────────────────
// TIMEFRAME PROFILES: Each timeframe has its own indicator settings
// ─────────────────────────────────────────────────────────────────────────────
const TIMEFRAME_PROFILES = {
    "1min":  { emaFast: 3,  emaSlow: 10, rsiPeriod: 7,  macdFast: 5,  macdSlow: 13, macdSig: 4,  bbPeriod: 10, bbStd: 2, srLookback: 20, label: "SCALP"    },
    "5min":  { emaFast: 5,  emaSlow: 15, rsiPeriod: 9,  macdFast: 8,  macdSlow: 18, macdSig: 5,  bbPeriod: 14, bbStd: 2, srLookback: 25, label: "SCALP"    },
    "15min": { emaFast: 8,  emaSlow: 21, rsiPeriod: 14, macdFast: 12, macdSlow: 26, macdSig: 9,  bbPeriod: 20, bbStd: 2, srLookback: 30, label: "NORMAL"   },
    "30min": { emaFast: 9,  emaSlow: 25, rsiPeriod: 14, macdFast: 12, macdSlow: 26, macdSig: 9,  bbPeriod: 20, bbStd: 2, srLookback: 35, label: "NORMAL"   },
    "45min": { emaFast: 10, emaSlow: 27, rsiPeriod: 14, macdFast: 12, macdSlow: 26, macdSig: 9,  bbPeriod: 20, bbStd: 2, srLookback: 35, label: "NORMAL"   },
    "1h":    { emaFast: 12, emaSlow: 34, rsiPeriod: 14, macdFast: 12, macdSlow: 26, macdSig: 9,  bbPeriod: 20, bbStd: 2, srLookback: 40, label: "SWING"    },
    "2h":    { emaFast: 13, emaSlow: 40, rsiPeriod: 14, macdFast: 14, macdSlow: 30, macdSig: 9,  bbPeriod: 21, bbStd: 2, srLookback: 45, label: "SWING"    },
    "4h":    { emaFast: 14, emaSlow: 50, rsiPeriod: 14, macdFast: 14, macdSlow: 30, macdSig: 9,  bbPeriod: 21, bbStd: 2, srLookback: 50, label: "SWING"    },
    "1day":  { emaFast: 20, emaSlow: 55, rsiPeriod: 14, macdFast: 12, macdSlow: 26, macdSig: 9,  bbPeriod: 20, bbStd: 2, srLookback: 60, label: "POSITION" },
    "1week": { emaFast: 20, emaSlow: 55, rsiPeriod: 14, macdFast: 12, macdSlow: 26, macdSig: 9,  bbPeriod: 20, bbStd: 2, srLookback: 60, label: "POSITION" }
};

const TA = {

    // ── Utility: Exponential Moving Average ──────────────────────────────────
    EMA: function(data, period) {
        if (!data || data.length < period) return data ? data[data.length - 1] ?? 0 : 0;
        const k = 2 / (period + 1);
        let ema = data.slice(0, period).reduce((a, b) => a + b, 0) / period; // SMA seed
        for (let i = period; i < data.length; i++) {
            ema = data[i] * k + ema * (1 - k);
        }
        return ema;
    },

    // Full EMA array (not just last value), needed for MACD signal line
    EMAArray: function(data, period) {
        if (!data || data.length < period) return [];
        const k = 2 / (period + 1);
        let ema = data.slice(0, period).reduce((a, b) => a + b, 0) / period;
        const result = [ema];
        for (let i = period; i < data.length; i++) {
            ema = data[i] * k + ema * (1 - k);
            result.push(ema);
        }
        return result;
    },

    // ── Utility: RSI ─────────────────────────────────────────────────────────
    RSI: function(data, period) {
        if (!data || data.length <= period) return 50;
        let gains = 0, losses = 0;
        for (let i = data.length - period; i < data.length; i++) {
            const diff = data[i] - data[i - 1];
            if (diff > 0) gains  += diff;
            else          losses -= diff;
        }
        if (losses === 0) return 100;
        if (gains  === 0) return 0;
        return 100 - (100 / (1 + gains / losses));
    },

    // ── Indicator 1: MACD (real 3-line calculation) ───────────────────────────
    // Returns: { histogram, signal: score (+1 bull / -1 bear / 0 neutral) }
    MACD: function(closes, profile) {
        const { macdFast, macdSlow, macdSig } = profile;
        if (closes.length < macdSlow + macdSig) return { score: 0, histogram: 0 };

        const emaFastArr = this.EMAArray(closes, macdFast);
        const emaSlowArr = this.EMAArray(closes, macdSlow);

        // MACD line = EMAfast - EMAslow (aligned from the slow EMA start)
        const offset = closes.length - emaSlowArr.length;
        const macdLine = emaSlowArr.map((slow, i) => emaFastArr[i + (emaFastArr.length - emaSlowArr.length)] - slow);

        // Signal line = EMA(macdLine, macdSig)
        const signalLine = this.EMAArray(macdLine, macdSig);

        if (signalLine.length < 2) return { score: 0, histogram: 0 };

        const lastMACD   = macdLine[macdLine.length - 1];
        const lastSignal = signalLine[signalLine.length - 1];
        const prevMACD   = macdLine[macdLine.length - 2];
        const prevSignal = signalLine[signalLine.length - 2];

        const histogram = lastMACD - lastSignal;
        const prevHist  = prevMACD - prevSignal;

        // Bullish crossover: histogram crosses from negative to positive
        if (prevHist < 0 && histogram > 0) return { score: 1,    histogram };
        // Bearish crossover: histogram crosses from positive to negative
        if (prevHist > 0 && histogram < 0) return { score: -1,   histogram };
        // Already bullish (above signal)
        if (histogram > 0)                 return { score: 0.4,  histogram };
        // Already bearish (below signal)
        if (histogram < 0)                 return { score: -0.4, histogram };
        return { score: 0, histogram: 0 };
    },

    // ── Indicator 2: Bollinger Bands ──────────────────────────────────────────
    // Returns: { upper, middle, lower, score }
    BollingerBands: function(closes, profile) {
        const { bbPeriod, bbStd } = profile;
        if (closes.length < bbPeriod) return { score: 0, upper: 0, middle: 0, lower: 0 };

        const slice  = closes.slice(-bbPeriod);
        const middle = slice.reduce((a, b) => a + b, 0) / bbPeriod;
        const variance = slice.reduce((sum, v) => sum + Math.pow(v - middle, 2), 0) / bbPeriod;
        const std    = Math.sqrt(variance);
        const upper  = middle + bbStd * std;
        const lower  = middle - bbStd * std;

        const current = closes[closes.length - 1];
        const bandWidth = upper - lower;

        if (bandWidth === 0) return { score: 0, upper, middle, lower };

        const position = (current - lower) / bandWidth; // 0 = at lower, 1 = at upper

        let score = 0;
        if (position <= 0.1)  score =  1;   // Price at/below lower band → oversold → BUY
        if (position >= 0.9)  score = -1;   // Price at/above upper band → overbought → SELL
        if (position <= 0.25) score =  0.5; // Near lower band → mild BUY
        if (position >= 0.75) score = -0.5; // Near upper band → mild SELL

        return { score, upper, middle, lower, position };
    },

    // ── Indicator 3: EMA Crossover ────────────────────────────────────────────
    EMAScore: function(closes, profile) {
        const { emaFast, emaSlow } = profile;
        if (closes.length < emaSlow + 2) return 0;

        const fast     = this.EMA(closes, emaFast);
        const fastPrev = this.EMA(closes.slice(0, -1), emaFast);
        const slow     = this.EMA(closes, emaSlow);
        const slowPrev = this.EMA(closes.slice(0, -1), emaSlow);

        if (fastPrev <= slowPrev && fast > slow) return 1;   // Golden cross
        if (fastPrev >= slowPrev && fast < slow) return -1;  // Death cross
        if (fast > slow) return 0.4;                         // Still above
        if (fast < slow) return -0.4;                        // Still below
        return 0;
    },

    // ── Indicator 4: RSI Score ────────────────────────────────────────────────
    RSIScore: function(closes, profile) {
        const rsi = this.RSI(closes, profile.rsiPeriod);
        if (rsi <= 30) return 1;    // Strongly oversold → BUY
        if (rsi <= 40) return 0.5;  // Mildly oversold
        if (rsi >= 70) return -1;   // Strongly overbought → SELL
        if (rsi >= 60) return -0.5; // Mildly overbought
        return 0;
    },

    // ── Indicator 5: Candlestick Patterns ────────────────────────────────────
    CandleScore: function(candles) {
        if (candles.length < 3) return 0;
        const c1 = candles[candles.length - 1];
        const c2 = candles[candles.length - 2];
        const c3 = candles[candles.length - 3];

        const body1  = Math.abs(c1.close - c1.open);
        const body2  = Math.abs(c2.close - c2.open);
        const range1 = c1.high - c1.low;
        const isBull1 = c1.close > c1.open;
        const isBear1 = c1.close < c1.open;
        const isBull2 = c2.close > c2.open;
        const isBear2 = c2.close < c2.open;

        // Bullish Engulfing
        if (isBull1 && isBear2 && c1.open <= c2.close && c1.close >= c2.open) return 1;
        // Bearish Engulfing
        if (isBear1 && isBull2 && c1.open >= c2.close && c1.close <= c2.open) return -1;

        const lowerWick = Math.min(c1.open, c1.close) - c1.low;
        const upperWick = c1.high - Math.max(c1.open, c1.close);

        // Hammer: long lower wick, small body at top
        if (range1 > 0 && lowerWick > body1 * 2 && upperWick < body1 * 0.5) return 1;
        // Shooting Star: long upper wick, small body at bottom
        if (range1 > 0 && upperWick > body1 * 2 && lowerWick < body1 * 0.5) return -1;

        // Three-candle momentum
        const allBull = isBull1 && isBull2 && (c3.close > c3.open);
        const allBear = isBear1 && isBear2 && (c3.close < c3.open);
        if (allBull) return 0.5;
        if (allBear) return -0.5;

        return 0;
    },

    // ── Indicator 6: Support & Resistance ────────────────────────────────────
    SRScore: function(candles, profile) {
        const window   = candles.slice(-profile.srLookback);
        if (window.length < 10) return { score: 0, s: null, r: null };

        const current    = candles[candles.length - 1].close;
        const resistance = Math.max(...window.map(c => c.high));
        const support    = Math.min(...window.map(c => c.low));
        const range      = resistance - support;

        if (range <= 0) return { score: 0, s: support, r: resistance };

        const zone = range * 0.10;
        let score = 0;
        if (current <= support    + zone) score =  1;   // Near support → BUY
        if (current >= resistance - zone) score = -1;   // Near resistance → SELL

        return { score, s: support, r: resistance };
    },

    // ── Liquidity Score ───────────────────────────────────────────────────────
    LiquidityScore: function(candles) {
        if (candles.length < 10) return 0;
        let totalBody = 0, totalRange = 0;
        for (const c of candles) {
            totalBody  += Math.abs(c.close - c.open);
            totalRange += (c.high - c.low);
        }
        const ratio = totalRange > 0 ? totalBody / totalRange : 0;
        if (ratio > 0.60) return 0.5;
        if (ratio < 0.25) return -0.5; // Choppy — reduce confidence
        return 0;
    },

    // ── MAIN SIGNAL: 6 Real Indicators, Weighted Voting ──────────────────────
    getSignal: function(candles, timeframe = "15min") {
        const profile    = TIMEFRAME_PROFILES[timeframe] || TIMEFRAME_PROFILES["15min"];
        const minCandles = profile.macdSlow + profile.macdSig + 5;

        if (!candles || candles.length < minCandles) {
            return { error: "NEEDS_MORE_DATA", count: candles ? candles.length : 0, required: minCandles };
        }

        const closes = candles.map(c => c.close);

        // ── Compute all 6 indicators ──
        const macdResult  = this.MACD(closes, profile);
        const bbResult    = this.BollingerBands(closes, profile);
        const emaScore    = this.EMAScore(closes, profile);
        const rsiScore    = this.RSIScore(closes, profile);
        const candleScore = this.CandleScore(candles);
        const srResult    = this.SRScore(candles, profile);
        const liqScore    = this.LiquidityScore(candles);

        const rsi = this.RSI(closes, profile.rsiPeriod);

        // ── Weighted total (MACD and BB are strongest signals) ──
        const weightedScore =
            (macdResult.score  * 2.0) +   // MACD: highest weight
            (bbResult.score    * 1.5) +    // Bollinger Bands
            (emaScore          * 1.5) +    // EMA Crossover
            (rsiScore          * 1.0) +    // RSI
            (candleScore       * 1.0) +    // Candle Patterns
            (srResult.score    * 1.0) +    // S/R Zones
            (liqScore          * 0.5);     // Liquidity (minor)

        const totalWeight = 8.5; // sum of all max weights

        // ── Advanced Dashboard Metrics ──
        
        // 1. Market Condition & Momentum
        let marketCondition = "Ranging";
        if (Math.abs(emaScore) > 0.5 && Math.abs(macdResult.score) > 0.5) marketCondition = "Trending";
        
        let momentum = "Neutral";
        if (rsi > 65) momentum = "Strong Uptrend";
        else if (rsi > 55) momentum = "Weak Uptrend";
        else if (rsi < 35) momentum = "Strong Downtrend";
        else if (rsi < 45) momentum = "Weak Downtrend";

        // 2. Technical Analysis
        let macdStatus = "Neutral";
        if (macdResult.score >= 1) macdStatus = "Bullish Crossover";
        else if (macdResult.score <= -1) macdStatus = "Bearish Crossover";
        else if (macdResult.score > 0) macdStatus = "Bullish Bias";
        else if (macdResult.score < 0) macdStatus = "Bearish Bias";

        let maStatus = "Sideways";
        if (emaScore >= 1) maStatus = "Strong Uptrend";
        else if (emaScore > 0) maStatus = "Uptrend";
        else if (emaScore <= -1) maStatus = "Strong Downtrend";
        else if (emaScore < 0) maStatus = "Downtrend";

        // 3. Support & Resistance
        let pricePressure = "Low";
        if (Math.abs(srResult.score) === 1) pricePressure = "High";
        else if (Math.abs(srResult.score) > 0) pricePressure = "Medium";

        let resistanceImpact = "Neutral";
        if (srResult.score === -1) resistanceImpact = "Strong Rejection";
        else if (srResult.score === 1) resistanceImpact = "Strong Bounce";
        else resistanceImpact = "Moderate";

        // 4. Risk Management
        const normalizedStrength = Math.abs(weightedScore) / totalWeight; // 0.0–1.0
        const confidence = Math.round(Math.min(Math.max(65 + normalizedStrength * 30, 65), 95));
        
        let riskLevel = "High";
        if (confidence >= 85) riskLevel = "Low";
        else if (confidence >= 75) riskLevel = "Medium";

        // ── Direction ──
        let direction = "UP";
        if (weightedScore < 0) direction = "DOWN";
        else if (weightedScore === 0) {
            direction = rsi > 52 ? "UP" : (rsi < 48 ? "DOWN" : "UP");
        }

        // ── MACD Confirmation Filter ──
        // Only give BUY/SELL when MACD agrees with the overall direction.
        // If MACD is opposite or neutral → WAIT
        const macdIsBullish = macdResult.score > 0;
        const macdIsBearish = macdResult.score < 0;
        const macdAgreesUp   = direction === "UP"   && macdIsBullish;
        const macdAgreesDown = direction === "DOWN" && macdIsBearish;
        const macdConfirmed  = macdAgreesUp || macdAgreesDown;
        const finalDir = macdConfirmed ? direction : "WAIT";

        console.log(`[TA] ${timeframe} | MACD:${macdResult.score.toFixed(1)} BB:${bbResult.score.toFixed(1)} EMA:${emaScore.toFixed(1)} RSI:${rsiScore.toFixed(1)}(${rsi.toFixed(0)}) Candle:${candleScore.toFixed(1)} SR:${srResult.score.toFixed(1)} → ${finalDir} ${confidence}% | MACD_OK:${macdConfirmed}`);

        return {
            dir: finalDir,
            confirmed: macdConfirmed,
            str: confidence,
            dashboard: {
                overview: {
                    condition: marketCondition,
                    momentum: momentum
                },
                technical: {
                    macd: macdStatus,
                    ma: maStatus
                },
                sr: {
                    pressure: pricePressure,
                    impact: resistanceImpact
                },
                risk: {
                    level: riskLevel,
                    accuracy: confidence
                }
            }
        };
    }
};
