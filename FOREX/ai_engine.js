// ============================================================
// AI TRADING ENGINE — Core Decision Brain (API-Based TF Weights)
// Orchestrates mathematical models matching OTC App
// ============================================================

const TimeframeConfig = {
    '5min': {
        weights: { momentum: 0.35, pressure: 0.35, volatility: 0.18, flow: 0.12 },
        indicators: { ema_fast: 20, ema_slow: 50, rsi_period: 14, atr_period: 14 },
        filters: { max_atr_ratio: 0.01, rsi_oversold: 30, rsi_overbought: 70 },
        confidence_threshold: 60
    }
};

class AITradingEngine {
    constructor(apiKey, baseUrl) {
        this.apiKey = apiKey;
        this.baseUrl = baseUrl;
    }

    async analyzeMarket(pair, timeframe, candles) {
        if (!candles || candles.length < 50) {
            return { direction: 'WAIT', confidence: 0, reason: 'Insufficient Data' };
        }

        // Get config for the requested timeframe, default to 5min
        const config = TimeframeConfig[timeframe] || TimeframeConfig['5min'];
        const weights = config.weights;
        const indCfg = config.indicators;

        // Parse numerical closes
        const closes = candles.map(c => parseFloat(c.close));

        // 1. Calculate Core Indicators using the imported mathematical functions
        const rsiObj = Indicators.calculateRSI(closes, indCfg.rsi_period);
        const smaFast = Indicators.calculateEMA(closes, indCfg.ema_fast);
        const smaSlow = Indicators.calculateEMA(closes, indCfg.ema_slow);
        const momentumVal = Indicators.calculateMomentum(closes, indCfg.momentum_period || 10);
        const rocVal = Indicators.calculateROC(closes, indCfg.momentum_period || 10);
        const atrVal = Indicators.calculateATR(candles, indCfg.atr_period);

        const currentCandle = candles[candles.length - 1]; // Assume standard chronological array now
        const prevCandle = candles[candles.length - 2];
        const lastCls = parseFloat(currentCandle.close);
        const lastOp = parseFloat(currentCandle.open);
        const lastHi = parseFloat(currentCandle.high);
        const lastLo = parseFloat(currentCandle.low);

        // --- MODULE 1: MOMENTUM (ZAKHAM) ---
        // Uses RSI, ROC, and standard Momentum
        let momentumScore = 0; // Scale -1.0 to 1.0
        if (rsiObj < 30) momentumScore = 1.0; // Oversold -> High upwards momentum potential
        else if (rsiObj > 70) momentumScore = -1.0; // Overbought
        else if (rsiObj > 50) momentumScore = 0.5 * (rocVal > 0 ? 1 : 0);
        else momentumScore = -0.5 * (rocVal < 0 ? 1 : 0);
        
        let momentumModule = {
            bias: momentumScore >= 0 ? 1 : -1,
            strength: Math.abs(momentumScore),
            detail: `RSI=${rsiObj.toFixed(1)}, ROC=${rocVal.toFixed(3)}`
        };

        // --- MODULE 2: TICK/PRICE PRESSURE (DAGHT) ---
        // Uses Wick rejections and body size near extremes
        let pressureScore = 0;
        const body = Math.abs(lastCls - lastOp);
        const upperWick = lastHi - Math.max(lastOp, lastCls);
        const lowerWick = Math.min(lastOp, lastCls) - lastLo;
        
        if (lowerWick > body * 1.5 && upperWick < body * 0.5) {
            pressureScore = 0.9; // Strong bullish pressure from buyers below
        } else if (upperWick > body * 1.5 && lowerWick < body * 0.5) {
            pressureScore = -0.9; // Strong bearish pressure from sellers above
        } else {
            // General trend pressure from previous candle
            const prevCls = parseFloat(prevCandle.close);
            pressureScore += (lastCls > prevCls) ? 0.3 : -0.3;
        }

        let pressureModule = {
            bias: pressureScore >= 0 ? 1 : -1,
            strength: Math.abs(pressureScore),
            detail: `Wick Pressure Analysis`
        };

        // --- MODULE 3: VOLATILITY (TATHABDUB) ---
        // Based on ATR vs Price percentage
        let volatilityScore = 0;
        const volPercent = (atrVal / lastCls) * 100;
        
        // Measure volatility direction using Bollinger Bands logic
        const bb = Indicators.calculateBollingerBands(closes, 20, 2);
        if (bb) {
            if (lastCls <= bb.lower) volatilityScore = 0.8; // Reversal bounce expected up
            else if (lastCls >= bb.upper) volatilityScore = -0.8; // Volatility breakout/reversal down
            else volatilityScore = (lastCls > bb.middle) ? 0.4 : -0.4;
        }

        let volatilityModule = {
            bias: volatilityScore >= 0 ? 1 : -1,
            strength: Math.abs(volatilityScore),
            detail: `ATR%=${volPercent.toFixed(3)}`
        };

        // --- MODULE 4: TREND FLOW (TADAFFUQ) ---
        // Long term alignment between Fast and Slow EMA
        let flowScore = 0;
        if (smaFast > smaSlow) {
            flowScore = (lastCls > smaFast) ? 1.0 : 0.5; // Uptrend
        } else {
            flowScore = (lastCls < smaFast) ? -1.0 : -0.5; // Downtrend
        }

        let flowModule = {
            bias: flowScore >= 0 ? 1 : -1,
            strength: Math.abs(flowScore),
            detail: `F_EMA=${smaFast.toFixed(4)}, S_EMA=${smaSlow.toFixed(4)}`
        };

        // --- FINAL WEIGHTED AGGREGATION ---
        let bullScore = 0;
        let bearScore = 0;

        const evaluateModule = (module, weight) => {
            const score = weight * module.bias * module.strength;
            if (score > 0) bullScore += score;
            else bearScore += Math.abs(score);
        };

        evaluateModule(momentumModule, weights.momentum);
        evaluateModule(pressureModule, weights.pressure);
        evaluateModule(volatilityModule, weights.volatility);
        evaluateModule(flowModule, weights.flow);

        const totalScore = bullScore + bearScore;
        const normalizedConfidence = totalScore === 0 ? 50 : Math.max(bullScore, bearScore) / totalScore * 100;

        let direction = 'WAIT';
        let confidence = Math.round(normalizedConfidence);

        // --- ENFORCE TIMEFRAME FILTERS ---
        const tfFilters = config.filters || {};
        let isDeadMarket = false;
        let rejectReason = null;

        // 1. Extreme Volatility Filter (max_atr_ratio)
        const atrRatio = atrVal / lastCls;
        if (tfFilters.max_atr_ratio && atrRatio > tfFilters.max_atr_ratio) {
            rejectReason = "Market Too Volatile (Max ATR Ratio Exceeded)";
        }
        
        // 2. Dead Market Check (Extremely low volatility)
        if (atrRatio < 0.0001) {
            isDeadMarket = true;
            rejectReason = "Dead Market (Zero Volatility)";
        }

        // 3. Strategic TFs Filter (e.g. H1 mapping to 'filter_only' in Python)
        if (tfFilters.filter_only) {
            rejectReason = "Strategic Timeframes are for trend filtering only, not direct trading.";
        }

        // Process final decision
        if (isDeadMarket || rejectReason) {
            direction = 'WAIT';
            confidence = 0;
            if (rejectReason) momentumModule.detail = rejectReason;
        } else {
            if (bullScore > bearScore && confidence >= config.confidence_threshold) {
                direction = 'BUY';
            } else if (bearScore > bullScore && confidence >= config.confidence_threshold) {
                direction = 'SELL';
            } else {
                direction = 'WAIT'; // Weak signal, below threshold
            }
        }

        const marketState = isDeadMarket ? 'DEAD MARKET' : (direction !== 'WAIT' ? 'ACTIVE' : (rejectReason ? 'BLOCKED BY FILTER' : 'CONSOLIDATING'));

        return {
            direction,
            confidence,
            marketState,
            currentPrice: lastCls,
            targets: {
                // Approximate Take Profit / Stop Loss based on ATR
                tp: direction === 'BUY' ? (lastCls + (atrVal * 2)).toFixed(5) : (lastCls - (atrVal * 2)).toFixed(5),
                sl: direction === 'BUY' ? (lastCls - atrVal).toFixed(5) : (lastCls + atrVal).toFixed(5)
            },
            modules: {
                momentum: momentumModule,
                pressure: pressureModule,
                volatility: volatilityModule,
                flow: flowModule
            }
        };
    }
}
