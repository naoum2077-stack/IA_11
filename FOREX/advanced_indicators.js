/**
 * ADVANCED TECHNICAL INDICATORS - MATHEMATICAL ENGINE
 * Ported for exact real-time mathematical precision over OHLC APIs.
 * Assumes arrays are ordered: [Oldest, ..., Newest]
 */

const Indicators = {
    
    // Exponential Moving Average
    calculateEMA(closes, period) {
        if (closes.length < period) return closes[closes.length - 1] || 0;
        const k = 2 / (period + 1);
        
        // Simple moving average as the initial EMA value
        let ema = closes.slice(0, period).reduce((a, b) => a + b) / period;
        
        for (let i = period; i < closes.length; i++) {
            ema = (closes[i] - ema) * k + ema;
        }
        return ema;
    },

    // Relative Strength Index
    calculateRSI(closes, period) {
        if (closes.length <= period) return 50; // Default
        
        let gains = 0, losses = 0;
        for (let i = 1; i <= period; i++) {
            const diff = closes[i] - closes[i - 1];
            if (diff > 0) gains += diff;
            else losses -= diff;
        }
        
        let avgGain = gains / period;
        let avgLoss = losses / period;
        
        for (let i = period + 1; i < closes.length; i++) {
            const diff = closes[i] - closes[i - 1];
            if (diff > 0) {
                avgGain = (avgGain * (period - 1) + diff) / period;
                avgLoss = (avgLoss * (period - 1)) / period;
            } else {
                avgGain = (avgGain * (period - 1)) / period;
                avgLoss = (avgLoss * (period - 1) - diff) / period;
            }
        }
        
        if (avgLoss === 0) return 100;
        const rs = avgGain / avgLoss;
        return 100 - (100 / (1 + rs));
    },

    // Rate Of Change (ROC)
    calculateROC(closes, period) {
        if (closes.length <= period) return 0;
        const current = closes[closes.length - 1];
        const past = closes[closes.length - 1 - period];
        return ((current - past) / past) * 100;
    },

    // Price Momentum Difference
    calculateMomentum(closes, period) {
        if (closes.length <= period) return 0;
        return closes[closes.length - 1] - closes[closes.length - 1 - period];
    },

    // Standard Deviation calculation
    calculateStdDev(closes, period) {
        if (closes.length < period) return 0;
        const subset = closes.slice(-period);
        const mean = subset.reduce((a, b) => a + b) / period;
        const variance = subset.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / period;
        return Math.sqrt(variance);
    },

    // Bollinger Bands
    calculateBollingerBands(closes, period = 20, stdDev = 2) {
        if (closes.length < period) return null;
        const subset = closes.slice(-period);
        const sma = subset.reduce((a, b) => a + b) / period;
        const sd = this.calculateStdDev(closes, period);
        
        return {
            middle: sma,
            upper: sma + (stdDev * sd),
            lower: sma - (stdDev * sd),
            width: ((sma + (stdDev * sd)) - (sma - (stdDev * sd))) / sma
        };
    },

    // Average True Range (ATR)
    calculateATR(candles, period = 14) {
        if (candles.length <= period) return 0;
        const tr = [];
        
        for (let i = 1; i < candles.length; i++) {
            const high = candles[i].high;
            const low = candles[i].low;
            const prevClose = candles[i - 1].close;
            
            tr.push(Math.max(
                high - low,
                Math.abs(high - prevClose),
                Math.abs(low - prevClose)
            ));
        }
        
        return tr.slice(-period).reduce((a, b) => a + b) / period;
    },

    // Average Directional Index (ADX) - Simplified Approximation for speed
    calculateADX(candles, period = 14) {
        if (candles.length <= period) return 0;
        
        let plusDM = 0, minusDM = 0, trSum = 0;
        
        for (let i = candles.length - period; i < candles.length; i++) {
            const highDiff = candles[i].high - candles[i-1].high;
            const lowDiff = candles[i-1].low - candles[i].low;
            
            if (highDiff > lowDiff && highDiff > 0) plusDM += highDiff;
            if (lowDiff > highDiff && lowDiff > 0) minusDM += lowDiff;
            
            trSum += Math.max(
                candles[i].high - candles[i].low,
                Math.abs(candles[i].high - candles[i-1].close),
                Math.abs(candles[i].low - candles[i-1].close)
            );
        }
        
        if (trSum === 0) return 0;
        const plusDI = (plusDM / trSum) * 100;
        const minusDI = (minusDM / trSum) * 100;
        
        const dx = Math.abs(plusDI - minusDI) / (plusDI + minusDI || 1) * 100;
        return dx; // Simplified ADX for quick processing
    }
};
