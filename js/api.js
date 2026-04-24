// api.js - Live WebSocket Data Handler (Real Data Only)
const API = {
    socket: null,
    apiKey: "e1198065a1834bed85e567facffdd5f7",
    priceBuffer: {
        lastPrice: 0,
        history: [],
        bufferLimit: 2000
    },

    // Initialize the live WebSocket feed for a currency pair
    initFeed: function(pairName) {
        if (this.socket) {
            this.socket.close();
            this.socket = null;
        }

        // Reset buffer for the new pair
        this.priceBuffer.history = [];
        this.priceBuffer.lastPrice = 0;

        console.log("[API] Connecting live feed: " + pairName);
        this.connectTwelveData(pairName);
    },

    connectTwelveData: function(pairName) {
        try {
            this.socket = new WebSocket(`wss://ws.twelvedata.com/v1/quotes/price?apikey=${this.apiKey}`);

            this.socket.onopen = () => {
                console.log("[API] WebSocket connected.");
                this.socket.send(JSON.stringify({
                    action: "subscribe",
                    params: { symbols: pairName }
                }));
            };

            this.socket.onmessage = (event) => {
                try {
                    const data = JSON.parse(event.data);
                    if (data.event === "price" && data.price) {
                        const price = parseFloat(data.price);
                        if (!isNaN(price) && price > 0) {
                            this.recordTick(price);
                        }
                    }
                } catch (e) {
                    console.error("[API] Message parse error:", e);
                }
            };

            this.socket.onerror = (err) => console.error("[API] WebSocket error:", err);
            this.socket.onclose = () => console.warn("[API] WebSocket closed.");
        } catch (e) {
            console.error("[API] Failed to open WebSocket:", e);
        }
    },

    recordTick: function(price) {
        this.priceBuffer.lastPrice = price;
        const timestamp = Math.floor(Date.now() / 1000);

        this.priceBuffer.history.push({ time: timestamp, price: price });

        if (this.priceBuffer.history.length > this.priceBuffer.bufferLimit) {
            this.priceBuffer.history.shift();
        }

        if (typeof window.onPriceUpdate === "function") {
            window.onPriceUpdate(price, timestamp);
        }
    },

    // Fetch real current price from REST API (used for analysis result display)
    fetchCurrentPrice: async function(pairName) {
        // If we already have a live price from WebSocket, use it
        if (this.priceBuffer.lastPrice > 0) {
            return this.priceBuffer.lastPrice;
        }

        // Otherwise, fetch the latest price from the REST API
        try {
            const response = await fetch(
                `https://api.twelvedata.com/price?symbol=${pairName}&apikey=${this.apiKey}`
            );
            const data = await response.json();
            if (data.price) {
                const price = parseFloat(data.price);
                this.priceBuffer.lastPrice = price;
                return price;
            }
            console.error("[API] fetchCurrentPrice failed:", data.message);
            return null;
        } catch (e) {
            console.error("[API] fetchCurrentPrice error:", e);
            return null;
        }
    },

    // Fetch historical OHLC candles from TwelveData REST API
    fetchHistory: async function(pairName, interval, maxCandles = 100) {
        console.log(`[API] Fetching ${maxCandles} candles for ${pairName} [${interval}]`);
        try {
            const response = await fetch(
                `https://api.twelvedata.com/time_series?symbol=${pairName}&interval=${interval}&apikey=${this.apiKey}&outputsize=${maxCandles}`
            );
            const data = await response.json();

            if (data.status === "ok" && data.values) {
                return data.values.map(v => {
                    const t = Math.floor(new Date(v.datetime).getTime() / 1000);
                    if (isNaN(t)) return null;
                    return {
                        time: t,
                        open:  parseFloat(v.open),
                        high:  parseFloat(v.high),
                        low:   parseFloat(v.low),
                        close: parseFloat(v.close)
                    };
                }).filter(Boolean).reverse();
            } else {
                console.error("[API] History error:", data.message || "Unknown");
                return [];
            }
        } catch (err) {
            console.error("[API] fetchHistory failed:", err);
            return [];
        }
    }
};
