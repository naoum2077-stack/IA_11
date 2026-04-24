(function () {
    console.log("🚀 Power Bot IA: Booting...");

    // ==================== Constants ====================
    const FLAG_CODES = {
        'EUR': 'eu', 'USD': 'us', 'GBP': 'gb', 'JPY': 'jp', 'AUD': 'au', 'CAD': 'ca',
        'CHF': 'ch', 'NZD': 'nz', 'AED': 'ae', 'CNY': 'cn', 'BHD': 'bh', 'TRY': 'tr',
        'OMR': 'om', 'TND': 'tn', 'UAH': 'ua', 'BDT': 'bd', 'COP': 'co', 'DZD': 'dz',
        'VND': 'vn', 'RUB': 'ru', 'SGD': 'sg', 'MAD': 'ma', 'NGN': 'ng', 'MXN': 'mx',
        'ZAR': 'za', 'QAR': 'qa', 'SAR': 'sa', 'EGP': 'eg', 'MYR': 'my', 'PHP': 'ph',
        'PKR': 'pk', 'THB': 'th', 'YER': 'ye', 'NOK': 'no', 'HUF': 'hu', 'JOD': 'jo',
        'KES': 'ke', 'LBP': 'lb', 'ARS': 'ar', 'BRL': 'br', 'CLP': 'cl', 'INR': 'in',
        'CNH': 'cn', 'IDR': 'id'
    };

    const PAIRS_LIST = [
        "EUR/USD", "USD/JPY", "GBP/USD", "USD/CHF", "USD/CAD", "AUD/USD", "NZD/USD",
        "EUR/GBP", "EUR/JPY", "EUR/CHF", "EUR/AUD", "EUR/CAD", "EUR/NZD",
        "GBP/JPY", "GBP/CHF", "GBP/AUD", "GBP/CAD", "GBP/NZD",
        "AUD/JPY", "CAD/JPY", "NZD/JPY", "CHF/JPY",
        "AUD/CAD", "AUD/CHF", "AUD/NZD", "CAD/CHF", "NZD/CHF", "NZD/CAD"
    ];

    // ==================== State ====================
    let state = {
        pair: "EUR/USD",
        timeframe: "1min",
        tvInterval: "1",      // TradingView interval — ALWAYS 1m for chart display
        currentPrice: null,
        locked: false
    };
    let lastAnalysisTime = {};
    let tvWidget = null;       // TradingView widget instance
    let aiEngine = null;      // Dual-Brain IA Engine instance

    // ==================== Helpers ====================
    function getDecimals(pair) {
        if (pair.includes("JPY") || pair.includes("VND") ||
            pair.includes("COP") || pair.includes("HUF") ||
            pair.includes("IDR") || pair.includes("NGN")) return 2;
        return 5;
    }

    function getFlagsHtml(pair) {
        try {
            const [base, quote] = pair.split('/');
            const f1 = FLAG_CODES[base], f2 = FLAG_CODES[quote];
            if (!f1 || !f2) return '';
            return `<div class="pair-flags">
                <img src="https://flagcdn.com/w40/${f1}.png" class="flag-img" alt="${base}">
                <img src="https://flagcdn.com/w40/${f2}.png" class="flag-img" alt="${quote}">
            </div>`;
        } catch (e) { return ''; }
    }

    function setEl(id, val) {
        const el = document.getElementById(id);
        if (el) el.textContent = val;
    }

    function showOverlay()  { document.getElementById('analysisOverlay')?.classList.add('active'); }
    function hideOverlay()  { document.getElementById('analysisOverlay')?.classList.remove('active'); }
    function showView(id)   { const el = document.getElementById(id); if (el) el.style.display = el.id === 'loadingView' ? 'flex' : 'block'; }
    function hideView(id)   { const el = document.getElementById(id); if (el) el.style.display = 'none'; }

    function checkMarketStatus() {
        const day = new Date().getDay();
        const isClosed = (day === 0 || day === 6);
        const statusDot = document.querySelector('.status-dot');
        const statusText = document.querySelector('.app-status span');
        if (isClosed) {
            if (statusDot) {
                statusDot.style.backgroundColor = '#f43f5e';
                statusDot.style.boxShadow = '0 0 8px rgba(244, 63, 94, 0.5)';
            }
            if (statusText) statusText.textContent = 'Market closed';
        }
        return isClosed;
    }

    // onPriceUpdate — WebSocket live price (no chart update needed, TradingView handles it)
    window.onPriceUpdate = function (newPrice) {
        if (!newPrice || isNaN(newPrice) || newPrice <= 0) return;
        state.currentPrice = newPrice;
    };

    // ==================== TradingView Chart ====================
    // Convert pair format: EUR/USD → FX:EURUSD
    function toTVSymbol(pair) {
        return 'FX:' + pair.replace('/', '');
    }

    function initTVChart() {
        const container = document.getElementById('tv_chart_widget');
        if (!container || typeof TradingView === 'undefined') {
            console.error('[TV] TradingView library not loaded.');
            return;
        }

        try {
            // Chart always shows 1 Minute + Volume as required
            tvWidget = new TradingView.widget({
                container_id:       'tv_chart_widget',
                symbol:             toTVSymbol(state.pair),
                interval:           '1',          // ALWAYS 1 minute chart
                timezone:           'Etc/UTC',
                theme:              'dark',
                style:              '1',           // Candlestick
                locale:             'en',
                hide_top_toolbar:   true,
                hide_legend:        true,
                hide_side_toolbar:  true,
                allow_symbol_change: false,
                enable_publishing:  false,
                withdateranges:     false,
                save_image:         false,
                // Show volume by default (Trending Volume)
                disabled_features:  ["create_volume_indicator_by_default"],
                enabled_features:   [],
                overrides: {
                    'paneProperties.background':       '#0a0514',
                    'paneProperties.backgroundType':   'solid',
                    'paneProperties.vertGridProperties.color': 'rgba(255,255,255,0.04)',
                    'paneProperties.horzGridProperties.color': 'rgba(255,255,255,0.04)',
                    'mainSeriesProperties.candleStyle.upColor':      '#10b981',
                    'mainSeriesProperties.candleStyle.downColor':    '#f43f5e',
                    'mainSeriesProperties.candleStyle.wickUpColor':   '#10b981',
                    'mainSeriesProperties.candleStyle.wickDownColor': '#f43f5e',
                    'mainSeriesProperties.candleStyle.borderUpColor':   '#10b981',
                    'mainSeriesProperties.candleStyle.borderDownColor': '#f43f5e',
                },
                width:  '100%',
                height: '100%',
                autosize: true,
            });
            console.log('[TV] Chart initialized (1m + Volume):', toTVSymbol(state.pair));
        } catch (e) {
            console.error('[TV] Init error:', e);
        }
    }

    function updateTVChart() {
        if (!tvWidget) { initTVChart(); return; }
        try {
            // Chart always stays on 1 minute interval
            tvWidget.setSymbol(toTVSymbol(state.pair), '1', () => {
                console.log('[TV] Chart updated to 1m:', toTVSymbol(state.pair));
            });
        } catch (e) {
            console.warn('[TV] setSymbol failed, reinitializing:', e);
            initTVChart();
        }
    }

    // ==================== Mini Analysis Bar ====================
    async function updateMiniAnalysis() {
        try {
            const history = await API.fetchHistory(state.pair, state.timeframe, 80);
            if (!history || history.length < 20) return;

            const result = V4AnalysisEngine.getSignal(history, state.timeframe);
            if (!result || result.signal === "WAIT") return;

            const decimals = getDecimals(state.pair);
            setEl('supportVal',    result.stats?.support?.toFixed(decimals) ?? '---');
            setEl('resistanceVal', result.stats?.resistance?.toFixed(decimals) ?? '---');
            
            const upPct = result.signal === "UP" ? result.confidence : (100 - result.confidence);
            setEl('upPercent',   Math.round(upPct) + '%');
            setEl('downPercent', Math.round(100 - upPct) + '%');
        } catch (e) { console.error("[MiniAnalysis]", e); }
    }

    // ==================== Main Analysis (REAL — No Fake Delays) ====================
    async function startAnalysis() {
        if (state.locked) return;

        if (checkMarketStatus()) {
            showOverlay();
            hideView('loadingView'); hideView('cooldownView');
            showView('resultView');
            
            const textMain = document.getElementById('resTextMain');
            const megaBox  = document.getElementById('megaSignalBox');
            const bgArrows = document.querySelectorAll('.bg-arrow');
            
            if (textMain) textMain.textContent = 'CLOSED';
            if (megaBox) megaBox.className = 'mega-signal-box wait';
            bgArrows.forEach(el => el.className = `bg-arrow ${el.classList.contains('top-arrow') ? 'top-arrow' : 'bottom-arrow'} wait`);

            setEl('resPairDisplay', state.pair);
            setEl('resTfDisplay', document.getElementById('tfLabel')?.textContent || state.timeframe);
            
            const subStat = document.getElementById('resSubStatus');
            if (subStat) subStat.style.color = '#f43f5e';
            setEl('resSubText', 'Market Closed');
            setEl('resTrendArrow', '⛔');

            setEl('valStrategy', 'System Offline');
            setEl('valPattern', '---');
            setEl('valFVG', '---');
            setEl('valRSI', '---');
            setEl('valEMA', '---');
            setEl('valSupertrend', '---');
            setEl('valRes', '---');
            setEl('valSup', '---');
            setEl('valRange', '---');
            
            setEl('valDir', 'Market closed');
            setEl('valScore', '---');
            setEl('valAccuracy', '---');

            const dirEl = document.getElementById('valDir');
            if (dirEl) dirEl.className = 'text-down';

            // Card 5: Reset
            setEl('resNewBrain', '---'); setEl('resNewReason', '---');
            setEl('resOldBrain', '---'); setEl('resOldReason', '---');
            const cStatus = document.getElementById('consensusStatus');
            if (cStatus) { cStatus.textContent = '⚠ SYSTEM OFFLINE'; cStatus.className = 'consensus-badge error'; }

            // Card 6: Reset and Show
            const rCard = document.getElementById('reasoningCard');
            if (rCard) rCard.style.display = 'flex';
            setEl('aiSummary', 'السوق مغلق أو لا تتوفر بيانات حالياً.');
            setEl('aiConf', '---'); setEl('aiMom', '---'); setEl('aiPres', '---');
            setEl('aiVol', '---'); setEl('aiFlow', '---');
            const entryDirEl = document.getElementById('aiEntryDir');
            if (entryDirEl) entryDirEl.innerHTML = `<span style="color: #94a3b8;">---</span>`;

            return;
        }

        // ── Cooldown check (15 seconds) ──
        const elapsed = (Date.now() - (lastAnalysisTime[state.pair] || 0)) / 1000;
        if (elapsed < 15) {
            showOverlay();
            hideView('loadingView'); hideView('resultView');
            showView('cooldownView');
            let rem = Math.ceil(15 - elapsed);
            setEl('cooldownTimer', rem);
            const cInt = setInterval(() => {
                rem--;
                setEl('cooldownTimer', rem > 0 ? rem : '✓');
                if (rem <= 0) { clearInterval(cInt); hideOverlay(); }
            }, 1000);
            return;
        }

        // ── Lock UI ──
        state.locked = true;
        lastAnalysisTime[state.pair] = Date.now();
        const analyzeBtn = document.getElementById('analyzeBtn');
        const controls   = document.querySelector('.controls');
        const grid       = document.querySelector('.pairs-container');
        if (analyzeBtn) analyzeBtn.disabled = true;
        if (controls)   controls.classList.add('ui-locked');
        if (grid)       grid.classList.add('ui-locked');

        // ── Show loading overlay (real loading) ──
        showOverlay();
        hideView('resultView'); hideView('cooldownView');
        showView('loadingView');

        // ── Phase 1: Fetch candle data (real network request) ──
        setEl('stepText', '📡 Fetching market data...');
        setEl('processingPairLabel', `${state.pair} — ${state.timeframe.toUpperCase()}`);
        const candles = await API.fetchHistory(state.pair, state.timeframe, 150);

        // ══════════════════════════════════════════════
        // 🧠 DUAL BRAIN CONSENSUS SYSTEM
        // Brain 1 (IA Engine) → 5min analysis
        // Brain 2 (V4 Engine) → 1h analysis
        // Both must AGREE for a valid signal
        // ══════════════════════════════════════════════

        // ── Brain 1: IA Engine — 5min Analysis ──
        setEl('stepText', '🧠 Brain 1: Analyzing 5-Minute chart...');
        let brain1Result = null;
        try {
            const candles5m = await API.fetchHistory(state.pair, '5min', 100);
            if (candles5m && candles5m.length >= 50) {
                // ia/api.js already returns [oldest, ..., newest] due to .reverse()
                // So we send them directly to the engine
                brain1Result = await aiEngine.analyzeBrain5m(state.pair, candles5m);
            }
        } catch (e) {
            console.error('[Brain1 Error]', e);
        }

        // ── Brain 2: V4 Engine — 1h Analysis ──
        setEl('stepText', '🔬 Brain 2: Analyzing 1-Hour chart...');
        let brain2Result = null;
        try {
            const candles1h = await API.fetchHistory(state.pair, '1h', 150);
            if (candles1h && candles1h.length >= 20) {
                // V4 uses oldest-first (same as fetchHistory returns)
                const v4Signal = V4AnalysisEngine.getSignal(candles1h, '1h');
                // Convert V4 signal to common format { direction, confidence, reason }
                brain2Result = {
                    direction: v4Signal.signal === 'UP' ? 'BUY' : (v4Signal.signal === 'DOWN' ? 'SELL' : 'WAIT'),
                    confidence: Math.round(v4Signal.confidence || 0),
                    reason: v4Signal.reason || v4Signal.strategy || 'V4 Analysis',
                    v4Raw: v4Signal
                };
            }
        } catch (e) {
            console.error('[Brain2 Error]', e);
        }

        // ── Consensus Arbitration ──
        setEl('stepText', '⚖️ Running Consensus Engine...');

        // Also fetch the 1-min candles for the V4 stats display (S/R, pattern, etc.)
        const signalForDisplay = await (async () => {
            try {
                const c = await API.fetchHistory(state.pair, '1min', 100);
                return V4AnalysisEngine.getSignal(c || candles, '1min');
            } catch(e) { return V4AnalysisEngine.getSignal(candles, '1min'); }
        })();

        let finalSignal = Object.assign({}, signalForDisplay);
        finalSignal.brain1 = brain1Result;
        finalSignal.brain2 = brain2Result;

        if (!brain1Result || !brain2Result) {
            // If either brain failed to get data, signal WAIT
            finalSignal.signal    = 'WAIT';
            finalSignal.reason    = !brain1Result ? 'Brain 1 (5m): Insufficient data' : 'Brain 2 (1h): Insufficient data';
            finalSignal.consensus = 'DATA_ERROR';
        } else if (brain1Result.direction === 'WAIT' && brain2Result.direction === 'WAIT') {
            finalSignal.signal    = 'WAIT';
            finalSignal.reason    = 'Both brains: Market consolidating';
            finalSignal.consensus = 'BOTH_WAIT';
        } else if (brain1Result.direction === brain2Result.direction && brain1Result.direction !== 'WAIT') {
            // ✅ AGREEMENT — Both say the same direction
            const dir = brain1Result.direction; // 'BUY' or 'SELL'
            finalSignal.signal    = dir === 'BUY' ? 'UP' : 'DOWN';
            finalSignal.reason    = `✅ Consensus: Both brains agree ${dir}`;
            finalSignal.consensus = 'AGREE';
            // Use average confidence
            finalSignal.confidence = Math.round((brain1Result.confidence + brain2Result.confidence) / 2);
        } else {
            // ❌ CONFLICT — Brains disagree
            finalSignal.signal    = 'WAIT';
            finalSignal.reason    = `⚡ Conflict: Brain1(5m)=${brain1Result.direction} ≠ Brain2(1h)=${brain2Result.direction}`;
            finalSignal.consensus = 'CONFLICT';
        }

        if (!finalSignal || finalSignal.error || Object.keys(finalSignal.stats).length === 0) {
            hideView('loadingView');
            showView('cooldownView');
            setEl('cooldownTimer', '!');
            const cMsg = document.querySelector('.cooldown-message');
            const cSub = document.querySelector('.cooldown-sub');
            if (cMsg) cMsg.textContent = 'Insufficient Market Data';
            if (cSub) cSub.textContent = `Need minimum 20 candles`;
        } else {
            // ── Phase 3: Fetch real current price ──
            setEl('stepText', '💰 Syncing live price...');
            const realPrice = await API.fetchCurrentPrice(state.pair);
            if (realPrice) state.currentPrice = realPrice;

            hideView('loadingView');
            showView('resultView');
            showResult(finalSignal);
        }

        // ── Unlock UI ──
        state.locked = false;
        if (analyzeBtn) analyzeBtn.disabled = false;
        if (controls)   controls.classList.remove('ui-locked');
        if (grid)       grid.classList.remove('ui-locked');
    }

    // ==================== Result Display ====================
    function showResult(signal) {
        const textMain = document.getElementById('resTextMain');
        const megaBox  = document.getElementById('megaSignalBox');
        const bgArrows = document.querySelectorAll('.bg-arrow');
        
        const pairEl   = document.getElementById('resPairDisplay');
        const tfEl     = document.getElementById('resTfDisplay');
        const subStat  = document.getElementById('resSubStatus');
        const trdIcon  = document.getElementById('resTrendIcon');
        const subTxt   = document.getElementById('resSubText');
        const trdArrow = document.getElementById('resTrendArrow');

        if (!textMain) return;

        const isWait = signal.signal === 'WAIT';
        const isUp   = signal.signal === 'UP';

        // 1. Update Mega Banner
        if (isWait) {
            textMain.textContent = 'WAIT';
            megaBox.className = 'mega-signal-box wait';
            bgArrows.forEach(el => el.className = `bg-arrow ${el.classList.contains('top-arrow') ? 'top-arrow' : 'bottom-arrow'} wait`);
        } else {
            textMain.textContent = isUp ? 'BUY' : 'SELL';
            megaBox.className = `mega-signal-box ${isUp ? 'up' : 'down'}`;
            bgArrows.forEach(el => el.className = `bg-arrow ${el.classList.contains('top-arrow') ? 'top-arrow' : 'bottom-arrow'} ${isUp ? 'up' : 'down'}`);
        }

        // 2. Update Subheader
        const tfLabel = document.getElementById('tfLabel')?.textContent || state.timeframe;
        if (pairEl) pairEl.textContent = state.pair;
        if (tfEl)   tfEl.textContent = tfLabel;

        if (subStat) {
            if (isWait) {
                subStat.style.color = '#f59e0b';
                subTxt.textContent = 'Wait';
                trdArrow.textContent = '⏸';
                if (trdIcon) {
                    trdIcon.innerHTML = '<line x1="12" y1="5" x2="12" y2="19"></line><polyline points="19 12 12 19 5 12"></polyline>';
                }
            } else {
                subStat.style.color = isUp ? '#10b981' : '#f43f5e';
                subTxt.textContent = isUp ? 'Buy' : 'Sell';
                trdArrow.textContent = isUp ? '▲' : '▼';
                if (trdIcon) {
                    trdIcon.innerHTML = isUp 
                        ? '<polyline points="22 7 13.5 15.5 8.5 10.5 2 17"></polyline><polyline points="16 7 22 7 22 13"></polyline>'
                        : '<polyline points="22 17 13.5 8.5 8.5 13.5 2 7"></polyline><polyline points="16 17 22 17 22 11"></polyline>';
                }
            }
        }

        // --- Dashboard Data Population ---
        const getColorClass = (text) => {
            if (!text) return 'text-neutral';
            const t = text.toLowerCase();
            if (t.includes('bullish') || t.includes('up') || t.includes('bounce') || t.includes('breakout')) return 'text-up';
            if (t.includes('bearish') || t.includes('down') || t.includes('rejection') || t.includes('breakdown')) return 'text-down';
            return 'text-neutral';
        };

        // Card 1: V4 STRATEGY
        setEl('valStrategy', signal.strategy);
        const patEl = document.getElementById('valPattern');
        if (patEl) { patEl.textContent = signal.stats.pattern || "None"; patEl.className = getColorClass(signal.stats.pattern); }
        const fvgEl = document.getElementById('valFVG');
        if (fvgEl) { fvgEl.textContent = signal.stats.fvg || "None"; fvgEl.className = getColorClass(signal.stats.fvg); }

        // Card 2: INDICATORS
        const rsiEl = document.getElementById('valRSI');
        if (rsiEl) { 
            rsiEl.textContent = signal.stats.rsi ? signal.stats.rsi.toFixed(1) : "---"; 
            rsiEl.className = signal.stats.rsi > 70 ? 'text-down' : (signal.stats.rsi < 30 ? 'text-up' : 'text-neutral'); 
        }
        const emaEl = document.getElementById('valEMA');
        if (emaEl) { emaEl.textContent = signal.stats.ema_10 ? signal.stats.ema_10.toFixed(5) : "---"; }
        const stEl = document.getElementById('valSupertrend');
        if (stEl) { stEl.textContent = signal.stats.supertrend ? signal.stats.supertrend.toFixed(5) : "---"; }

        // Card 3: S/R LEVELS
        const resEl = document.getElementById('valRes');
        const supEl = document.getElementById('valSup');
        const rngEl = document.getElementById('valRange');
        if (resEl) { resEl.textContent = signal.stats.resistance ? signal.stats.resistance.toFixed(5) : "---"; resEl.className = 'text-down'; }
        if (supEl) { supEl.textContent = signal.stats.support ? signal.stats.support.toFixed(5) : "---"; supEl.className = 'text-up'; }
        if (rngEl) { 
             if (signal.stats.resistance && signal.stats.support) {
                 const w = ((signal.stats.resistance - signal.stats.support) / signal.stats.support) * 100;
                 rngEl.textContent = w.toFixed(3) + "%";
             } else {
                 rngEl.textContent = "---";
             }
        }

        // Card 4: SIGNAL OUTPUT
        const dirEl = document.getElementById('valDir');
        if (dirEl) { dirEl.textContent = signal.signal; dirEl.className = signal.signal === "UP" ? 'text-up' : (signal.signal==="DOWN" ? 'text-down' : 'text-neutral'); }
        const scoEl = document.getElementById('valScore');
        if (scoEl) { scoEl.textContent = signal.stats.score + "/5"; scoEl.className = signal.stats.score >= 4 ? 'text-up' : 'text-neutral'; }
        setEl('valAccuracy', signal.confidence ? signal.confidence.toFixed(1) + '%' : "---");

        // Card 5: DUAL BRAIN CONSENSUS
        const resNewBr = document.getElementById('resNewBrain');
        const resNewRe = document.getElementById('resNewReason');
        const resOldBr = document.getElementById('resOldBrain');
        const resOldRe = document.getElementById('resOldReason');
        const consensusStatusEl = document.getElementById('consensusStatus');

        // Brain 1: IA Engine (5min)
        if (resNewBr && signal.brain1) {
            const b1 = signal.brain1;
            resNewBr.textContent = b1.direction;
            resNewBr.className   = b1.direction === 'BUY' ? 'text-up' : (b1.direction === 'SELL' ? 'text-down' : 'text-neutral');
        } else if (resNewBr) {
            resNewBr.textContent = '---';
            resNewBr.className   = 'text-neutral';
        }
        if (resNewRe && signal.brain1) {
            resNewRe.textContent = `5m Analysis • Confidence: ${signal.brain1.confidence}%`;
        }

        // Brain 2: V4 Engine (1h)
        if (resOldBr && signal.brain2) {
            const b2 = signal.brain2;
            resOldBr.textContent = b2.direction;
            resOldBr.className   = b2.direction === 'BUY' ? 'text-up' : (b2.direction === 'SELL' ? 'text-down' : 'text-neutral');
        } else if (resOldBr) {
            resOldBr.textContent = '---';
            resOldBr.className   = 'text-neutral';
        }
        if (resOldRe && signal.brain2) {
            resOldRe.textContent = `1h Analysis • ${signal.brain2.reason} • Confidence: ${signal.brain2.confidence}%`;
        }

        // Consensus Status Banner
        if (consensusStatusEl) {
            const cs = signal.consensus;
            if (cs === 'AGREE') {
                consensusStatusEl.textContent = '✅ CONSENSUS REACHED';
                consensusStatusEl.className = 'consensus-badge agree';
            } else if (cs === 'CONFLICT') {
                consensusStatusEl.textContent = '⚡ CONFLICT — WAIT';
                consensusStatusEl.className = 'consensus-badge conflict';
            } else if (cs === 'BOTH_WAIT') {
                consensusStatusEl.textContent = '⏸ BOTH WAITING';
                consensusStatusEl.className = 'consensus-badge wait';
            } else {
                consensusStatusEl.textContent = '⚠ DATA UNAVAILABLE';
                consensusStatusEl.className = 'consensus-badge error';
            }
        }

        // =========================================================
        // Card 6: AI REASONING (Old Website Arabic Summary)
        // =========================================================
        const rCard = document.getElementById('reasoningCard');
        if (rCard) {
            rCard.style.display = 'flex'; // Show card

            const summaryEl = document.getElementById('aiSummary');
            const confEl = document.getElementById('aiConf');
            const momEl = document.getElementById('aiMom');
            const presEl = document.getElementById('aiPres');
            const volEl = document.getElementById('aiVol');
            const flowEl = document.getElementById('aiFlow');
            const entryDirEl = document.getElementById('aiEntryDir');

            if (!signal.brain1 || signal.consensus === 'DATA_ERROR') {
                if (summaryEl) summaryEl.textContent = 'تعذر الحصول على بيانات كافية لإجراء تحليل الذكاء الاصطناعي.';
            } else {
                const b1 = signal.brain1;
                const mods = b1.modules || {};
                
                // 1. Summary logic in Arabic
                let summaryText = "";
                if (signal.signal === 'WAIT') {
                    if (signal.consensus === 'CONFLICT') {
                        summaryText = "تضارب في الإشارات: محرك 5 دقائق ومحرك 1 ساعة لم يتفقا على نفس الاتجاه. محرك الذكاء الاصطناعي يفضل الانتظار لتجنب المخاطرة العالية في هذه الشمعة.";
                    } else {
                        summaryText = "حالة السوق الحالية متذبذبة أو لا توفر سيولة كافية لإصدار إشارة قوية. الضغط الشرائي والبيعي غير واضحين، لذلك يُنصح بالانتظار وتجنب الدخول.";
                    }
                } else if (signal.signal === 'UP') {
                    summaryText = "يُظهر الأصل بنية صعودية قوية. ضغط الشراء يتفوق على أحجام البيع بشكل ملحوظ. محرك الذكاء الاصطناعي يتوقع احتمالية عالية لاستمرار الصعود. الإستراتيجية الأساسية هي تنفيذ صفقة شراء (CALL).";
                } else if (signal.signal === 'DOWN') {
                    summaryText = "يُظهر الأصل بنية هبوطية قوية. ضغط البيع يتفوق على أحجام الشراء بشكل ملحوظ. محرك الذكاء الاصطناعي يتوقع احتمالية عالية لاستمرار الهبوط. الإستراتيجية الأساسية هي تنفيذ صفقة بيع (PUT).";
                }

                if (summaryEl) summaryEl.textContent = summaryText;

                // 2. Core Parameters
                if (confEl) {
                    confEl.textContent = `${b1.confidence}%`;
                    confEl.style.color = b1.confidence > 70 ? '#10b981' : (b1.confidence > 50 ? '#f59e0b' : '#f43f5e');
                }

                // Helper to format module text based on bias and strength
                const formatMod = (mod) => {
                    if (!mod) return "---";
                    if (mod.bias === 1) return `<span style="color: #10b981;">إيجابي (${Math.round(mod.strength * 100)}%)</span>`;
                    if (mod.bias === -1) return `<span style="color: #f43f5e;">سلبي (${Math.round(mod.strength * 100)}%)</span>`;
                    return `<span style="color: #94a3b8;">محايد</span>`;
                };

                if (momEl) momEl.innerHTML = formatMod(mods.momentum);
                if (presEl) presEl.innerHTML = formatMod(mods.pressure);
                if (volEl) volEl.innerHTML = formatMod(mods.volatility);
                if (flowEl) flowEl.innerHTML = formatMod(mods.flow);

                // 3. Entry Direction
                if (entryDirEl) {
                    if (signal.signal === 'WAIT') {
                        entryDirEl.innerHTML = `<span style="color: #f59e0b;">⏸ انتظار (WAIT)</span>`;
                    } else if (signal.signal === 'UP') {
                        entryDirEl.innerHTML = `<span style="color: #10b981;">🟢 شراء (CALL)</span>`;
                    } else {
                        entryDirEl.innerHTML = `<span style="color: #f43f5e;">🔴 بيع (PUT)</span>`;
                    }
                }
            }
        }
    }

    // ==================== Pair Grid ====================
    function renderGrid() {
        const grid = document.getElementById('pairsGrid');
        if (!grid) return;
        grid.innerHTML = '';
        PAIRS_LIST.sort().forEach(pair => {
            const btn = document.createElement('div');
            btn.className = `p-btn ${pair === state.pair ? 'active' : ''}`;
            btn.innerHTML = `<div>${pair}</div>${getFlagsHtml(pair)}`;
            btn.onclick = () => {
                if (state.locked) return;
                state.pair = pair;
                state.currentPrice = null;
                document.querySelectorAll('.p-btn').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                setEl('chartPair', pair);
                setEl('btnPairBadge', `— ${pair}`);
                setEl('supportVal', '---');
                setEl('resistanceVal', '---');
                setEl('upPercent', '0%');
                setEl('downPercent', '0%');
                hideOverlay();
                API.initFeed(pair);
                updateTVChart();
            };
            grid.appendChild(btn);
        });
    }

    // ==================== App Init ====================
    function initApp() {
        checkMarketStatus();
        renderGrid();

        // Initialize Dual-Brain IA Engine
        if (typeof AITradingEngine !== 'undefined') {
            aiEngine = new AITradingEngine(API.apiKey);
            console.log('✅ Dual-Brain IA Engine initialized (Brain1=5m, Brain2=1h)');
        } else {
            console.error('❌ AITradingEngine not found! Check ia/ai_engine.js loading.');
        }

        const tfBtn      = document.getElementById('tfBtn');
        const tfMenu     = document.getElementById('tfMenu');
        const analyzeBtn = document.getElementById('analyzeBtn');

        if (tfBtn && tfMenu) {
            tfBtn.onclick = (e) => {
                if (!state.locked) { e.stopPropagation(); tfMenu.classList.toggle('open'); }
            };
        }

        document.querySelectorAll('.tf-item').forEach(item => {
            item.onclick = () => {
                state.timeframe  = item.dataset.v;
                state.tvInterval = item.dataset.tv || '15';
                setEl('tfLabel', item.textContent.trim());
                if (tfMenu) tfMenu.classList.remove('open');
                hideOverlay();      // Clear previous result
                updateTVChart();
            };
        });

        document.addEventListener('click', () => {
            if (tfMenu) tfMenu.classList.remove('open');
        });

        if (analyzeBtn) analyzeBtn.onclick = startAnalysis;

        const searchInput = document.getElementById('pairSearch');
        if (searchInput) {
            searchInput.addEventListener('input', (e) => {
                const term = e.target.value.trim().toLowerCase();
                document.querySelectorAll('.p-btn').forEach(btn => {
                    const text = btn.querySelector('div:first-child')?.textContent || '';
                    btn.classList.toggle('hidden', !text.toLowerCase().includes(term));
                });
            });
        }

        console.log("✅ UI ready.");
    }

    // ==================== Boot ====================
    document.addEventListener('DOMContentLoaded', () => {
        try {
            initApp();

            // Boot TradingView chart
            initTVChart();

            // Start live WebSocket feed (for price in analysis results)
            API.initFeed(state.pair);
            updateMiniAnalysis();

            setEl('btnPairBadge', `— ${state.pair}`);
            setEl('chartPair', state.pair);

            // Refresh mini analysis every 30 seconds
            setInterval(updateMiniAnalysis, 30000);

            console.log("🚀 Power Bot IA ready.");
        } catch (err) {
            console.error("❌ Boot error:", err);
        }
    });

})();
