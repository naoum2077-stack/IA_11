// =========================================================================
// Jim Simons Quant Engine (Pure JavaScript Translation)
// =========================================================================
// This engine entirely replaces the old TA indicators. It relies purely on
// statistical math, probabilities, and regime detection to force a decisive
// directional bias (UP or DOWN) tailored to the specific timeframe profile.

const QuantEngine = {
    
    // Timeframe profiles mapped to trading styles (Scalp, Normal, Swing)
    getProfile: function(timeframe) {
        if (["1min", "5min"].includes(timeframe)) {
            return { type: "SCALP", target_candles: 1 };
        } else if (["15min", "30min", "45min"].includes(timeframe)) {
            return { type: "NORMAL", target_candles: 2 };
        } else {
            return { type: "LONG", target_candles: 3 };
        }
    },

    // ─────────────────────────────────────────────────────────────────
    // 1. FEATURE EXTRACTION
    // ─────────────────────────────────────────────────────────────────
    extractFeatures: function(candles) {
        if (candles.length < 50) return null;

        const closes = candles.map(c => c.close);
        const opens = candles.map(c => c.open);
        const highs = candles.map(c => c.high);
        const lows = candles.map(c => c.low);

        // -- Calculation Utilities --
        const avg = (arr) => arr.reduce((a, b) => a + b, 0) / arr.length;
        const std = (arr, mean) => Math.sqrt(arr.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / arr.length);

        const currentClose = closes[closes.length - 1];

        // Linear Regression (Trend Slope) over 20 candles
        const window20 = closes.slice(-20);
        const n = 20;
        let sumX = 0, sumY = 0, sumXY = 0, sumX2 = 0;
        for (let i = 0; i < n; i++) {
            sumX += i;
            sumY += window20[i];
            sumXY += (i * window20[i]);
            sumX2 += (i * i);
        }
        const slope = (n * sumXY - sumX * sumY) / (n * sumX2 - sumX * sumX);
        const slopePct = (slope / currentClose) * 100 * n; // Normalized slope over the window

        // ROC (Rate of Change) over 5 and 15 candles
        const roc5 = ((currentClose - closes[closes.length - 6]) / closes[closes.length - 6]) * 100;
        const roc15 = ((currentClose - closes[closes.length - 16]) / closes[closes.length - 16]) * 100;

        // Rolling Statistics (Z-Score)
        const window50 = closes.slice(-50);
        const mean50 = avg(window50);
        const std50 = std(window50, mean50);
        const zscore50 = std50 > 0 ? (currentClose - mean50) / std50 : 0;

        const mean20 = avg(window20);
        const std20 = std(window20, mean20);
        const zscore20 = std20 > 0 ? (currentClose - mean20) / std20 : 0;

        // ATR / Volatility proxy
        let trueRanges = [];
        for (let i = closes.length - 20; i < closes.length; i++) {
            const tr1 = highs[i] - lows[i];
            const tr2 = Math.abs(highs[i] - closes[i - 1]);
            const tr3 = Math.abs(lows[i] - closes[i - 1]);
            trueRanges.push(Math.max(tr1, tr2, tr3));
        }
        const atr20 = avg(trueRanges) / currentClose * 100; // in percentage

        // Volume Expansion Proxy (Tick body density vs wick)
        let totalBody = 0, totalRange = 0;
        const slice5 = candles.slice(-5);
        for (let c of slice5) {
            totalBody += Math.abs(c.close - c.open);
            totalRange += (c.high - c.low);
        }
        const volExp = totalRange > 0 ? totalBody / totalRange : 0; // 1.0 means full body momentum

        return {
            close: currentClose,
            slope_pct: slopePct,
            roc_5: roc5,
            roc_15: roc15,
            z_score_20: zscore20,
            z_score_50: zscore50,
            atr_pct: atr20,
            vol_expansion: volExp
        };
    },

    // ─────────────────────────────────────────────────────────────────
    // 2. REGIME DETECTION
    // ─────────────────────────────────────────────────────────────────
    detectRegime: function(features) {
        let regimeLabel = "Mean-Reverting Range";
        let trendState = "Sideways";
        let noise = "Clean / Structural";
        
        // Noise Detection
        if (features.atr_pct > 0.50 && features.vol_expansion < 0.3) {
            noise = "High Noise (Choppy)";
        } else if (features.atr_pct < 0.05) {
            noise = "Low Volatility (Dead)";
        }

        // Trend Classification
        const absSlope = Math.abs(features.slope_pct);
        if (absSlope > 0.4 || Math.abs(features.roc_15) > 0.5) {
            regimeLabel = "Strong Trend";
            trendState = features.slope_pct > 0 ? "Bullish" : "Bearish";
        } else if (absSlope > 0.15) {
            regimeLabel = "Weak Trend";
            trendState = features.slope_pct > 0 ? "Bullish Bias" : "Bearish Bias";
        }

        // Mean Reversion condition overrides if extended inside a weak trend
        if (Math.abs(features.z_score_20) > 2.0 && regimeLabel === "Weak Trend") {
            regimeLabel = "Extended / Mean-Reverting";
        }

        return {
            regime_label: regimeLabel,
            trend_state: trendState,
            noise: noise
        };
    },

    // ─────────────────────────────────────────────────────────────────
    // 3. SIGNAL MODULES
    // ─────────────────────────────────────────────────────────────────
    evaluateMeanReversion: function(f, r) {
        if (r.regime_label === "Strong Trend") return 0; // Don't fight strong trends
        
        let score = 0;
        if (f.z_score_20 > 2.0) score = -100; // Too high, expect drop
        else if (f.z_score_20 > 1.5) score = -50;
        else if (f.z_score_20 < -2.0) score = 100; // Too low, expect pop
        else if (f.z_score_20 < -1.5) score = 50;

        if (r.regime_label === "Mean-Reverting Range") score *= 1.5;
        return score;
    },

    evaluateMomentum: function(f, r) {
        let score = 0;
        const trendDir = f.slope_pct > 0 ? 1 : -1;
        
        if (trendDir > 0 && f.roc_5 > 0) score = 50 + (f.roc_5 * 50);
        else if (trendDir < 0 && f.roc_5 < 0) score = -50 + (f.roc_5 * 50); // roc is negative, so it adds negative points

        if (r.regime_label === "Strong Trend") score *= 1.5;
        else if (r.regime_label === "Mean-Reverting Range") score *= 0.5; // Momentum weak in chop
        return score;
    },

    evaluateBreakout: function(f, r) {
        let score = 0;
        if (f.vol_expansion > 0.75 && Math.abs(f.z_score_20) > 1.2) {
            score = f.z_score_20 > 0 ? 100 : -100;
        }
        return score;
    },

    // ─────────────────────────────────────────────────────────────────
    // 4. MAIN ENTRY AND AGGREGATION
    // ─────────────────────────────────────────────────────────────────
    getSignal: function(candles, timeframe) {
        if (!candles || candles.length < 50) {
            return { error: "NEEDS_MORE_DATA", count: candles ? candles.length : 0, required: 50 };
        }

        const features = this.extractFeatures(candles);
        const regime = this.detectRegime(features);
        const profile = this.getProfile(timeframe);

        const mrScore = this.evaluateMeanReversion(features, regime);
        const momScore = this.evaluateMomentum(features, regime);
        const brkScore = this.evaluateBreakout(features, regime);

        // Apply Timeframe-Specific Profiling (Jim Simons Style dynamically switching logic)
        let w_mr = 1.0, w_mom = 1.0, w_brk = 1.0;
        
        if (profile.type === "SCALP") {
            // Short timeframes do NOT mean revert gracefully. Momentum/Breakout dominates.
            w_mr = 0.2;
            w_mom = 1.8;
            w_brk = 1.4;
        } else if (profile.type === "LONG") {
            // High timeframes respect structural boundaries.
            w_mr = 1.6;
            w_mom = 0.8;
            w_brk = 0.8;
        }

        // Aggregate Final Score (-100 to 100 ceiling)
        let finalScore = (mrScore * w_mr) + (momScore * w_mom) + (brkScore * w_brk);
        finalScore = Math.max(-100, Math.min(100, finalScore));

        // Forced Directional Prediction (No WAIT)
        let signal = "UP";
        let confidence = 50.0;
        
        if (finalScore >= 0.0) {
            signal = "UP";
            confidence = 50.0 + (finalScore / 100.0) * 45.0;
        } else {
            signal = "DOWN";
            confidence = 50.0 + (Math.abs(finalScore) / 100.0) * 45.0;
        }

        // Regulate based on noise
        if (regime.noise === "High Noise (Choppy)") {
            confidence -= 20.0;
        }
        
        confidence = Math.max(50.1, confidence); // Floor it

        // Compute Expected Expiry and Move
        const expectedMovePct = (features.atr_pct * 0.80).toFixed(4); // roughly 80% ATR 
        const expiryLabel = `${profile.target_candles} Candle${profile.target_candles > 1 ? 's' : ''}`;

        // Setup Quality evaluation
        let quality = "Weak";
        if (confidence > 85) quality = "Premium";
        else if (confidence > 70) quality = "Standard";

        // Console Log Verification
        console.log(`[QUANT ENGINE] ${timeframe} | Target: ${signal} | Conf: ${confidence.toFixed(1)}% | Regime: ${regime.regime_label} | MR:${mrScore.toFixed(0)} MOM:${momScore.toFixed(0)} BRK:${brkScore.toFixed(0)}`);

        // Interface Mapping Object
        return {
            dir: signal,
            str: confidence,
            expectedMove: expectedMovePct,
            dashboard: {
                regime: {
                    state: regime.regime_label,
                    noise: regime.noise
                },
                metrics: {
                    z_score: features.z_score_20.toFixed(2),
                    vol_exp: (features.vol_expansion * 100).toFixed(1) + "%"
                },
                setup: {
                    expiry: expiryLabel,
                    expected: expectedMovePct + "%"
                },
                risk: {
                    quality: quality,
                    accuracy: confidence.toFixed(1)
                }
            }
        };
    }
};
