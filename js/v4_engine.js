// KING FOREX IA Pro/js/v4_engine.js
// Reproduction of ORIGINAL BOT CHAT V4 (1).py logic for the Website Engine

class V4AnalysisEngine {
    static ema(values, period) {
        if (values.length < period) return null;
        const alpha = 2.0 / (period + 1.0);
        let emaVal = values.slice(-period).reduce((a, b) => a + b, 0) / period;
        for (let i = values.length - period; i < values.length; i++) {
            emaVal = values[i] * alpha + emaVal * (1 - alpha);
        }
        return emaVal;
    }

    static calculateRSI(prices, period = 14) {
        if (prices.length <= period) return 50.0;
        let gains = [];
        let losses = [];
        for (let i = prices.length - period; i < prices.length - 1; i++) {
            let change = prices[i + 1] - prices[i];
            if (change > 0) {
                gains.push(change);
                losses.push(0);
            } else {
                gains.push(0);
                losses.push(Math.abs(change));
            }
        }
        let sumGains = gains.reduce((a, b) => a + b, 0);
        let sumLosses = losses.reduce((a, b) => a + b, 0);
        if (sumGains === 0 && sumLosses === 0) return 50.0;
        
        let avgGain = sumGains / period;
        let avgLoss = sumLosses / period;
        if (avgLoss === 0) return 100.0;
        
        let rs = avgGain / avgLoss;
        return 100.0 - (100.0 / (1.0 + rs));
    }

    static calculateBollinger(prices, period = 20, stdDev = 2) {
        if (prices.length < period) return { ma: null, upper: null, lower: null };
        const window = prices.slice(-period);
        const ma = window.reduce((a, b) => a + b, 0) / period;
        const variance = window.reduce((a, b) => a + Math.pow(b - ma, 2), 0) / period;
        const std = Math.sqrt(variance);
        return {
            ma: ma,
            upper: ma + (std * stdDev),
            lower: ma - (std * stdDev)
        };
    }

    static calculateSupportResistance(prices, lookback = 20) {
        if (prices.length < lookback) return { support: null, resistance: null };
        const window = prices.slice(-lookback);
        return {
            support: Math.min(...window),
            resistance: Math.max(...window)
        };
    }

    static detectFVGGaps(candles, threshold = 0.001) {
        if (candles.length < 3) return [];
        let gaps = [];
        for (let i = 1; i < candles.length - 1; i++) {
            let prev = candles[i - 1];
            let curr = candles[i];
            let next = candles[i + 1];
            
            if (curr.high > prev.low && next.low > curr.low && 
                Math.abs(curr.high - prev.low) / prev.low > threshold) {
                gaps.push({ type: 'BULLISH_FVG', start_price: prev.low, end_price: curr.high, index: i });
            }
            if (curr.low < prev.high && next.high < curr.high && 
                Math.abs(prev.high - curr.low) / prev.high > threshold) {
                gaps.push({ type: 'BEARISH_FVG', start_price: prev.high, end_price: curr.low, index: i });
            }
        }
        return gaps;
    }

    static detectPriceAction(candles) {
        if (candles.length < 5) return [];
        let patterns = [];
        for (let i = 2; i < candles.length - 2; i++) {
            let prev = candles[i - 1];
            let curr = candles[i];
            
            if (prev.close < prev.open && curr.close > curr.open &&
                curr.open < prev.close && curr.close > prev.open) {
                patterns.push({ type: 'BULLISH_ENGULFING', index: i });
            } else if (prev.close > prev.open && curr.close < curr.open &&
                       curr.open > prev.close && curr.close < prev.open) {
                patterns.push({ type: 'BEARISH_ENGULFING', index: i });
            } else if (curr.close > curr.open && 
                      (curr.high - curr.low) > 3 * (curr.close - curr.open) &&
                      (curr.close - curr.low) > 0.6 * (curr.high - curr.low)) {
                patterns.push({ type: 'HAMMER', index: i });
            } else if (curr.close < curr.open && 
                      (curr.high - curr.low) > 3 * (curr.open - curr.close) &&
                      (curr.high - curr.open) > 0.6 * (curr.high - curr.low)) {
                patterns.push({ type: 'SHOOTING_STAR', index: i });
            }
        }
        return patterns;
    }

    static calculateSupertrend(candles, period = 10, multiplier = 3) {
        if (candles.length < period) return { supertrend: [], trend: [] };
        
        let tr = [];
        for (let i = 1; i < candles.length; i++) {
            let hl = candles[i].high - candles[i].low;
            let hc = Math.abs(candles[i].high - candles[i - 1].close);
            let lc = Math.abs(candles[i].low - candles[i - 1].close);
            tr.push(Math.max(hl, hc, lc));
        }
        
        let atr = [];
        let firstAtr = tr.slice(0, period).reduce((a, b) => a + b, 0) / period;
        atr.push(firstAtr);
        for (let i = period; i < tr.length; i++) {
            atr.push((atr[atr.length - 1] * (period - 1) + tr[i]) / period);
        }
        
        let supertrend = [];
        let trend = [];
        let upperBand = (candles[0].high + candles[0].low) / 2 + multiplier * atr[0];
        let lowerBand = (candles[0].high + candles[0].low) / 2 - multiplier * atr[0];
        
        for (let i = 0; i < candles.length; i++) {
            if (i < period) {
                supertrend.push(null);
                trend.push(null);
                continue;
            }
            let hl2 = (candles[i].high + candles[i].low) / 2;
            let atrIdx = i - period;
            upperBand = hl2 + multiplier * atr[atrIdx];
            lowerBand = hl2 - multiplier * atr[atrIdx];
            
            if (i === period) {
                supertrend.push(upperBand);
                trend.push(1);
            } else {
                let currentTrend;
                if (candles[i].close > supertrend[supertrend.length - 1]) {
                    currentTrend = 1;
                    supertrend.push(trend[trend.length - 1] === 1 ? Math.max(lowerBand, supertrend[supertrend.length - 1]) : lowerBand);
                } else {
                    currentTrend = -1;
                    supertrend.push(trend[trend.length - 1] === -1 ? Math.min(upperBand, supertrend[supertrend.length - 1]) : upperBand);
                }
                trend.push(currentTrend);
            }
        }
        return { supertrend, trend };
    }

    static getSignal(candles, timeframeMode) {
        if (!candles || candles.length < 20) {
            return { signal: "WAIT", confidence: 0, reason: "Collecting history...", stats: {}, strategy: "None" };
        }

        const strategies = ["EMA_RSI", "Trend", "Bollinger", "Support_Resistance", "Trend_Reverse", "Price_Action", "Supertrend", "FVG_Strategy"];
        let bestSignal = null;
        let bestScore = -1;

        for (let strategy of strategies) {
            let res = Object.assign({}, this.analyzeMarket(candles, strategy));
            if (res.signal !== "WAIT" && res.stats.score > bestScore) {
                bestSignal = res;
                bestScore = res.stats.score;
            }
        }

        if (!bestSignal) {
            bestSignal = this.analyzeMarket(candles, "Supertrend");
        }

        return bestSignal;
    }

    static analyzeMarket(candles, strategy = "EMA_RSI", minScore = 4) {
        const closes = candles.map(c => c.close);
        const currentPrice = closes[closes.length - 1];
        
        let stats = {
            rsi: this.calculateRSI(closes, 14),
            ema_10: this.ema(closes, 10),
            support: null,
            resistance: null,
            supertrend: null,
            fvg: null,
            score: 0,
            pattern: null
        };
        
        const sr = this.calculateSupportResistance(closes, 20);
        stats.support = sr.support;
        stats.resistance = sr.resistance;
        
        let score = 0;
        let sigDir = "WAIT";
        let logic = "";
        
        if (strategy === "EMA_RSI") {
            const rsi = stats.rsi;
            const emaVal = stats.ema_10;
            if (currentPrice > emaVal && rsi > 50 && rsi < 70) {
                sigDir = "UP"; score = 5; logic = "Bullish crossover (RSI 50-70)";
            } else if (currentPrice < emaVal && rsi > 30 && rsi < 50) {
                sigDir = "DOWN"; score = 5; logic = "Bearish crossover (RSI 30-50)";
            } else if (rsi > 80) {
                sigDir = "DOWN"; score = 4; logic = "RSI Overbought (>80)";
            } else if (rsi < 20) {
                sigDir = "UP"; score = 4; logic = "RSI Oversold (<20)";
            }
        } else if (strategy === "Trend") {
            let trendScore = 0;
            for (let i = closes.length - 5; i < closes.length; i++) {
                if (closes[i] > closes[i-1]) trendScore++;
                else trendScore--;
            }
            if (trendScore >= 3) { sigDir = "UP"; score = 4; logic = "Strong uptrend detected"; }
            else if (trendScore <= -3) { sigDir = "DOWN"; score = 4; logic = "Strong downtrend detected"; }
        } else if (strategy === "Bollinger") {
            const bb = this.calculateBollinger(closes);
            const prevPrice = closes[closes.length - 2];
            if (currentPrice < bb.lower && prevPrice >= bb.lower) {
                sigDir = "UP"; score = 5; logic = "Breakout below lower BB";
            } else if (currentPrice > bb.upper && prevPrice <= bb.upper) {
                sigDir = "DOWN"; score = 5; logic = "Breakout above upper BB";
            }
        } else if (strategy === "Support_Resistance") {
            const prevPrice = closes[closes.length - 2];
            if (stats.support && stats.resistance) {
                if (currentPrice > stats.resistance && prevPrice <= stats.resistance) {
                    sigDir = "UP"; score = 5; logic = "Resistance Breakout";
                } else if (currentPrice < stats.support && prevPrice >= stats.support) {
                    sigDir = "DOWN"; score = 5; logic = "Support Breakdown";
                } else if (Math.abs(currentPrice - stats.resistance) / stats.resistance < 0.001 && currentPrice < prevPrice) {
                    sigDir = "DOWN"; score = 4; logic = "Resistance Rejection";
                } else if (Math.abs(currentPrice - stats.support) / stats.support < 0.001 && currentPrice > prevPrice) {
                    sigDir = "UP"; score = 4; logic = "Support Bounce";
                }
            }
        } else if (strategy === "Trend_Reverse") {
            const ma20 = this.ema(closes, 20);
            const ma50 = this.ema(closes, 50);
            const rsi = stats.rsi;
            if (ma20 && ma50) {
                if (currentPrice > ma20 && ma20 > ma50) {
                    if (rsi > 70 && stats.resistance && Math.abs(currentPrice - stats.resistance) / stats.resistance < 0.005) {
                        sigDir = "DOWN"; score = 5; logic = "Up_Trend Reversal at Res";
                    } else {
                        sigDir = "UP"; score = 4; logic = "Up_Trend Continuation";
                    }
                } else if (currentPrice < ma20 && ma20 < ma50) {
                    if (rsi < 30 && stats.support && Math.abs(currentPrice - stats.support) / stats.support < 0.005) {
                        sigDir = "UP"; score = 5; logic = "Down_Trend Reversal at Sup";
                    } else {
                        sigDir = "DOWN"; score = 4; logic = "Down_Trend Continuation";
                    }
                } else {
                    const rangeMid = (stats.resistance && stats.support) ? (stats.resistance + stats.support) / 2 : currentPrice;
                    if (currentPrice > rangeMid && rsi < 60) {
                        sigDir = "UP"; score = 3; logic = "Range Bounce from Mid";
                    } else if (currentPrice < rangeMid && rsi > 40) {
                        sigDir = "DOWN"; score = 3; logic = "Range Drop from Mid";
                    }
                }
            }
        } else if (strategy === "Price_Action") {
            const patterns = this.detectPriceAction(candles);
            const recentPatterns = patterns.filter(p => p.index >= candles.length - 4);
            for (let p of recentPatterns) {
                if (p.type === 'BULLISH_ENGULFING' || p.type === 'HAMMER') {
                    sigDir = "UP"; score = 5; logic = p.type; stats.pattern = logic; break;
                } else if (p.type === 'BEARISH_ENGULFING' || p.type === 'SHOOTING_STAR') {
                    sigDir = "DOWN"; score = 5; logic = p.type; stats.pattern = logic; break;
                }
            }
        } else if (strategy === "Supertrend") {
            const stData = this.calculateSupertrend(candles, 10, 3);
            if (stData.supertrend.length > 0 && stData.supertrend[stData.supertrend.length - 1] !== null) {
                const cSup = stData.supertrend[stData.supertrend.length - 1];
                const cTrend = stData.trend[stData.trend.length - 1];
                stats.supertrend = cSup;
                
                if (cTrend === 1 && currentPrice > cSup) {
                    sigDir = "UP"; score = 5; logic = "Crosses above Supertrend";
                } else if (cTrend === -1 && currentPrice < cSup) {
                    sigDir = "DOWN"; score = 5; logic = "Crosses below Supertrend";
                } else if (cTrend === 1 && currentPrice > cSup * 1.001) {
                    sigDir = "UP"; score = 4; logic = "Supertrend Uptrend";
                } else if (cTrend === -1 && currentPrice < cSup * 0.999) {
                    sigDir = "DOWN"; score = 4; logic = "Supertrend Downtrend";
                }
            }
        } else if (strategy === "FVG_Strategy") {
            const fvgs = this.detectFVGGaps(candles);
            const recentFvgs = fvgs.filter(g => g.index >= candles.length - 5);
            for (let fvg of recentFvgs) {
                stats.fvg = fvg.type;
                if (fvg.type === 'BULLISH_FVG' && currentPrice > fvg.end_price) {
                    sigDir = "UP"; score = 5; logic = "Bullish FVG Continuation"; break;
                } else if (fvg.type === 'BEARISH_FVG' && currentPrice < fvg.end_price) {
                    sigDir = "DOWN"; score = 5; logic = "Bearish FVG Continuation"; break;
                }
            }
        }
        
        stats.score = score;
        if (score < minScore) {
            sigDir = "WAIT";
        }
        
        let confidence = sigDir !== "WAIT" ? 50 + (score * 10) : 0;
        if (confidence > 98) confidence = 98;
        
        return {
            signal: sigDir,
            confidence: confidence,
            reason: sigDir !== "WAIT" ? logic : "Awaiting Strategy Setup",
            stats: stats,
            strategy: strategy
        };
    }
}
