// Power Bot IA Application
// Professional API-Based Analysis Hub

class ForexAnalyzer {
    constructor() {
        this.apiKey = localStorage.getItem('twelveDataApiKey') || 'c076a80b6145420096fe0cf9010a3555';
        this.baseUrl = 'https://api.twelvedata.com';
        this.currentAnalysis = null;
        this.chartWidget = null;
        
        // Initialize Core Mathematical AI Engine
        this.aiEngine = new AITradingEngine(this.apiKey, this.baseUrl);
        this.initializeUI();
    }

    initializeUI() {
        const apiKeyInput = document.getElementById('apiKey');
        if (apiKeyInput) apiKeyInput.value = this.apiKey;

        const analyzeBtn = document.getElementById('analyzeBtn');
        if (analyzeBtn) analyzeBtn.addEventListener('click', () => this.performAnalysis());
        
        const aiBotBtn = document.getElementById('aiBotBtn');
        if (aiBotBtn) aiBotBtn.addEventListener('click', () => this.performAIAnalysis());
        
        const saveApiBtn = document.getElementById('saveApiBtn');
        if (saveApiBtn) saveApiBtn.addEventListener('click', () => this.saveApiKey());

        const currencyPair = document.getElementById('currencyPair');
        if (currencyPair) currencyPair.addEventListener('change', () => this.clearAnalysis());
        
        const timeframe = document.getElementById('timeframe');
        if (timeframe) timeframe.addEventListener('change', () => this.clearAnalysis());

        const aiModulesToggle = document.getElementById('aiModulesToggle');
        if (aiModulesToggle) {
            aiModulesToggle.addEventListener('click', () => {
                const grid  = document.getElementById('aiModulesGrid');
                const arrow = document.getElementById('toggleArrow');
                const isHidden = grid.style.display === 'none';
                grid.style.display  = isHidden ? 'grid' : 'none';
                arrow.textContent   = isHidden ? '▲' : '▼';
            });
        }

        this.updateStatus('Ready', 'ready');
    }

    saveApiKey() {
        const apiKey = document.getElementById('apiKey').value.trim();
        if (apiKey) {
            this.apiKey = apiKey;
            localStorage.setItem('twelveDataApiKey', apiKey);
            this.aiEngine.apiKey = apiKey;
            this.showNotification('API Key saved successfully!', 'success');
        }
    }

    clearAnalysis() {
        const resultsSection = document.getElementById('resultsSection');
        if (resultsSection) resultsSection.style.display = 'none';

        const aiResultSection = document.getElementById('aiResultSection');
        if (aiResultSection) aiResultSection.style.display = 'none';
        
        if (this.eliteEngine && typeof this.eliteEngine.disconnect === 'function') {
            this.eliteEngine.disconnect();
        }

        this.currentAnalysis = null;
    }

    async fetchTimeSeries(pair, interval) {
        const url = `${this.baseUrl}/time_series?symbol=${pair}&interval=${interval}&apikey=${this.apiKey}&outputsize=100`;
        const response = await fetch(url);
        const data = await response.json();

        if (data.status === 'error') {
            throw new Error(data.message || 'API Error');
        }
        return data.values || [];
    }

    // Connects standard analyze button to the new Core Engine to show charts
    async performAnalysis() {
        return this.performAIAnalysis(true); 
    }

    // Main AI Engine Trigger
    async performAIAnalysis(showStandardChart = false) {
        const pair      = document.getElementById('currencyPair').value;
        const timeframe = document.getElementById('timeframe').value;

        const btn = document.getElementById('aiBotBtn');
        const origBtnHtml = btn.innerHTML;
        btn.disabled = true;
        btn.innerHTML = '<span class="btn-icon" style="font-size: 1.2rem; filter: hue-rotate(180deg);">⏳</span> Analyzing...';

        this.showLoading(true);
        this.updateStatus('Fetching API Data & Calculating Weights...', 'analyzing');

        try {
            const timeSeriesData = await this.fetchTimeSeries(pair, timeframe);
            if (!timeSeriesData || timeSeriesData.length < 50) {
                throw new Error('Insufficient data for Mathematical Analysis');
            }
            
            // TwelveData returns newest first. Let's reverse it so [0] is oldest, [last] is newest.
            const candles = [...timeSeriesData].reverse();
            
            // 1. Process Core AI Engine using strict Timeframe Weights
            const result = await this.aiEngine.analyzeMarket(pair, timeframe, candles);
            
            // 2. Display Results
            this.displayAIResults(result, pair, timeframe);

            if (showStandardChart) {
                const standardResults = document.getElementById('resultsSection');
                if (standardResults) standardResults.style.display = 'block';
                this.loadTradingViewChart(pair, timeframe);
            }

            this.updateStatus('AI Analysis Complete', 'ready');
            

        } catch (err) {
            console.error('[AI Engine]', err);
            this.showNotification(`Error: ${err.message}`, 'error');
            this.updateStatus('Error occurred', 'error');
        } finally {
            btn.disabled = false;
            btn.innerHTML = origBtnHtml;
            this.showLoading(false);
        }
    }

    displayAIResults(result, pair, timeframe) {
        const section = document.getElementById('aiResultSection');
        if (section) section.style.display = 'block';

        const day = new Date().getDay();
        const isWeekend = (day === 0 || day === 6);

        const badge = document.getElementById('aiDirectionBadge');
        const fill = document.getElementById('aiConfidenceFill');
        const stateEl = document.getElementById('aiMarketState');
        const descEl = document.getElementById('aiMarketDesc');

        if (isWeekend) {
            if(badge) {
                badge.textContent = 'Market closed';
                badge.className   = 'ai-direction-badge wait';
            }
            const aiConfValue = document.getElementById('aiConfidenceValue');
            if (aiConfValue) aiConfValue.textContent = '0%';
            if(fill) {
                fill.style.width = '0%';
                fill.className   = 'ai-confidence-fill wait';
            }
            if(stateEl) {
                stateEl.textContent = 'MARKET CLOSED';
                stateEl.className   = 'ai-market-state state-ranging';
            }
            if(descEl) descEl.textContent = `السوق مغلق في عطلة نهاية الأسبوع.`;
            
        } else {
            if (result.direction === 'WAIT') {
                if(badge) {
                    badge.textContent = '⏸ WAIT';
                    badge.className   = 'ai-direction-badge wait';
                }
                const aiConfValue = document.getElementById('aiConfidenceValue');
                if (aiConfValue) aiConfValue.textContent = `${result.confidence}%`;
                if(fill) {
                    fill.style.width = `${result.confidence}%`;
                    fill.className   = 'ai-confidence-fill wait';
                }
                if(stateEl) {
                    stateEl.textContent = result.marketState;
                    stateEl.className   = `ai-market-state state-ranging`;
                }
                if(descEl) descEl.innerHTML = `[STANDBY] Signal did not exceed threshold.<br>Price: ${result.currentPrice}`;
            } else {
                if(badge) {
                    badge.textContent = result.direction === 'BUY' ? '↑ BUY' : '↓ SELL';
                    badge.className   = `ai-direction-badge ${result.direction === 'BUY' ? 'up' : 'down'}`;
                }
                const aiConfValue = document.getElementById('aiConfidenceValue');
                if (aiConfValue) aiConfValue.textContent = `${result.confidence}%`;
                if(fill) {
                    fill.style.width = `${result.confidence}%`;
                    fill.className   = `ai-confidence-fill ${result.direction === 'BUY' ? 'up' : 'down'}`;
                }
                if(stateEl) {
                    stateEl.textContent = result.marketState;
                    stateEl.className   = `ai-market-state state-${result.direction === 'BUY' ? 'bullish' : 'bearish'}`;
                }
                if(descEl) descEl.innerHTML = `[TARGET ACQUIRED] Market condition confirmed.<br>Price: ${result.currentPrice}`;
            }

            const reasoningEl = document.getElementById('tradeReasoning');
            if(reasoningEl) {
                let reasons = [];
                if (result.modules.momentum && result.modules.momentum.strength > 0.4) {
                    reasons.push(result.modules.momentum.bias === 1 ? "تشبع بيعي واضح للمؤشرات (RSI/Momentum) يرجح الانعكاس الصعودي." : "زخم هبوطي حاد مع تشبع شرائي عالٍ يرجح الهبوط.");
                }
                if (result.modules.pressure && result.modules.pressure.strength > 0.4) {
                    reasons.push(result.modules.pressure.bias === 1 ? "رفض سعري قوي من الأسفل بذيول شرائية طويلة يؤكد دخول الثيران." : "ضغط بيعي ثقيل من الأعلى وذيول تؤكد قدرة الدببة على السيطرة.");
                }
                if (result.modules.volatility && result.modules.volatility.strength > 0.4) {
                    reasons.push(result.modules.volatility.bias === 1 ? "ارتداد محتمل من أدنى مناطق التذبذب لقناة الأسعار (Bollinger)." : "تحذير: اصطدام بقمة التذبذب مما يعزز فرصة الانتكاس السعري المتوقع.");
                }
                if (result.modules.flow && result.modules.flow.strength > 0.5) {
                    reasons.push(result.modules.flow.bias === 1 ? "تدفق المسار العام (الترند) متوافق تماماً مع إمكانية الصعود." : "تأكيد من المتوسطات المتحركة الكبرى (EMA) باستمرارية الهبوط.");
                }
                
                if (reasons.length === 0) {
                    reasoningEl.innerHTML = "<li>إشارات متضاربة أو ضعيفة جداً. النتيجة الحالية هي انتظار فرصة أوضح في التذبذبات القادمة.</li>";
                } else {
                    reasoningEl.innerHTML = "<ul style='text-align: right; direction: rtl; margin: 0; padding-right: 20px;'>" + 
                                            reasons.map(r => "<li style='margin-bottom: 5px;'>" + r + "</li>").join('') + 
                                            "</ul>";
                }
            }
        }

        // Module Breakdown Update
        const moduleMap = {
            'mod-momentum':   'momentum',
            'mod-pressure':   'pressure',
            'mod-volatility': 'volatility',
            'mod-flow':       'flow'
        };

        Object.entries(moduleMap).forEach(([elemId, key]) => {
            const el = document.getElementById(elemId);
            if (!el || !result.modules[key]) return;
            const mod    = result.modules[key];
            const bar    = el.querySelector('.mod-bar');
            const label  = el.querySelector('.mod-bias');
            const isBull = mod.bias === 1;
            
            // Set weight span from TimeframeConfig to UI
            const weightSpan = el.querySelector('.mod-weight');
            if (weightSpan && TimeframeConfig[timeframe]) {
               const wVal = TimeframeConfig[timeframe].weights[key] * 100;
               weightSpan.textContent = `${Math.round(wVal)}%`;
            }

            if(bar) {
                bar.style.width = `${Math.min(Math.round(mod.strength * 100), 100)}%`;
                bar.className   = `mod-bar ${isBull ? 'bull' : 'bear'}`;
            }
            if(label) {
                label.textContent = isBull ? '▲ Bull' : '▼ Bear';
                label.className   = `mod-bias ${isBull ? 'bull' : 'bear'}`;
            }
            el.title = mod.detail || '';
        });

        if (section) {
            section.scrollIntoView({ behavior: 'smooth' });
        }
    }

    loadTradingViewChart(pair, interval) {
        if (!window.TradingView) {
            const script = document.createElement('script');
            script.src = 'https://s3.tradingview.com/tv.js';
            script.async = true;
            script.onload = () => this.initializeTradingViewChart(pair, interval);
            document.head.appendChild(script);
        } else {
            this.initializeTradingViewChart(pair, interval);
        }
    }

    initializeTradingViewChart(pair, interval) {
        const tvIntervalMap = {
            '1min': '1', '5min': '5', '15min': '15',
            '30min': '30', '45min': '45', '1h': '60',
            '2h': '120', '4h': '240', '1day': 'D', '1week': 'W'
        };

        const tvInterval = tvIntervalMap[interval] || '15';
        const symbol = `FX:${pair.replace('/', '')}`;

        const chartContainer = document.getElementById('tradingview_chart');
        if (!chartContainer) return;
        chartContainer.innerHTML = '';

        this.chartWidget = new window.TradingView.widget({
            container_id: 'tradingview_chart',
            autosize: true,
            symbol: symbol,
            interval: tvInterval,
            timezone: 'Etc/UTC',
            theme: 'dark',
            style: '1',
            locale: 'en',
            toolbar_bg: '#000000',
            enable_publishing: false,
            hide_side_toolbar: false,
            allow_symbol_change: false,
            save_image: false,
            backgroundColor: '#000000',
            gridColor: 'rgba(0, 255, 65, 0.1)',
            studies: [
                'MASimple@tv-basicstudies',
                'RSI@tv-basicstudies'
            ],
            overrides: {
                "paneProperties.background": "#000000",
                "paneProperties.vertGridProperties.color": "rgba(0, 255, 65, 0.1)",
                "paneProperties.horzGridProperties.color": "rgba(0, 255, 65, 0.1)",
                "scalesProperties.textColor": "#00ff41",
                "mainSeriesProperties.candleStyle.upColor": "#00ff41",
                "mainSeriesProperties.candleStyle.downColor": "#ef4444",
                "mainSeriesProperties.candleStyle.borderUpColor": "#00ff41",
                "mainSeriesProperties.candleStyle.borderDownColor": "#ef4444"
            }
        });
    }

    showNotification(message, type = 'info') {
        const toast = document.createElement('div');
        toast.className = `toast toast-${type}`;
        toast.textContent = message;
        document.body.appendChild(toast);
        setTimeout(() => toast.classList.add('show'), 10);
        setTimeout(() => { toast.classList.remove('show'); setTimeout(() => toast.remove(), 400); }, 3500);
    }

    showLoading(show) {
        const spinner = document.getElementById('loadingSpinner');
        if (spinner) spinner.style.display = show ? 'flex' : 'none';
        const btn = document.getElementById('analyzeBtn');
        if (btn) btn.disabled = show;
    }

    updateStatus(text, type = 'ready') {
        const indicator = document.getElementById('statusIndicator');
        const statusText = document.getElementById('statusText');
        if (!indicator || !statusText) return;

        statusText.textContent = text;
        indicator.className = 'status-indicator';
        if (type === 'analyzing') indicator.classList.add('analyzing');
        else if (type === 'error') indicator.classList.add('error');
    }

    resizeChart() {
        if (this.chartWidget && typeof this.chartWidget.onWindowResize === 'function') {
            this.chartWidget.onWindowResize();
        }
    }
}

// Hacker Matrix Background Animation
function initMatrixHackerBackground() {
    const canvas = document.getElementById('matrix-bg');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    
    const chars = '01ABCDEFGHIJKLMNOPQRSTUVWXYZ@#$%^&*'.split('');
    const fontSize = 16;
    const columns = canvas.width / fontSize;
    const drops = [];
    
    for (let x = 0; x < columns; x++) drops[x] = 1;
    
    function draw() {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.05)';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        
        ctx.fillStyle = '#0f0';
        ctx.font = fontSize + 'px monospace';
        
        for (let i = 0; i < drops.length; i++) {
            const text = chars[Math.floor(Math.random() * chars.length)];
            ctx.fillText(text, i * fontSize, drops[i] * fontSize);
            
            if (drops[i] * fontSize > canvas.height && Math.random() > 0.975) {
                drops[i] = 0;
            }
            drops[i]++;
        }
    }
    
    setInterval(draw, 33);
    window.addEventListener('resize', () => {
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;
    });
}

document.addEventListener('DOMContentLoaded', () => {
    initMatrixHackerBackground();
    window.forexAnalyzer = new ForexAnalyzer();

    let resizeTimeout;
    window.addEventListener('resize', () => {
        clearTimeout(resizeTimeout);
        resizeTimeout = setTimeout(() => {
            if (window.forexAnalyzer.chartWidget) {
                window.forexAnalyzer.resizeChart();
            }
        }, 250);
    });
});