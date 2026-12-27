/* GuardianMarketAnalysis - chart-settings.js
   Settings/editor para sa lahat ng drawing sa chart (Horizontal line, Trendline, Fib, Measure).
   Idagdag bago ang </body> (pagkatapos ng Chart Pro na nasa index.html):  <script src="chart-settings.js"></script> */
(function () {
    if (typeof gpList !== 'function' || typeof drawChartExtras !== 'function') { console.warn('Chart Settings: kailangan muna ang Chart Pro (gpList/drawChartExtras) sa index.html'); return; }
    const GS = { magnet: localStorage.getItem('gs_magnet') !== '0', open: false, sel: -1, key: '' };
    const DEF = { h: '#38bdf8', trend: '#facc15', fib: '#a855f7', measure: '#10b981' };
    const DASH = { solid: [], dashed: [6, 4], dotted: [2, 3] };
    const NAME = { h: '─ Horizontal line', trend: '╱ Trendline', fib: 'Fib retracement', measure: '↕ Measure' };
    const dec = () => state.asset.decimals;
    const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const fgFor = (hex) => { const m = /^#?([0-9a-f]{6})$/i.exec(hex || ''); if (!m) return '#fff'; const n = parseInt(m[1], 16), l = (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255; return l > 0.62 ? '#0b0f19' : '#fff'; };

    // ---- magnet: i-snap ang click sa pinakamalapit na O/H/L/C ng bar ----
    const origPoint = window.gpPoint;
    window.gpPoint = function (x, y) {
        const r = origPoint(x, y), g = state._geom;
        if (!r || !g || !GS.magnet) return r;
        const bar = state.candles[Math.max(0, Math.min(state.candles.length - 1, state.candles.length - 1 - r.e))];
        if (!bar) return r;
        const py = g.priceToY(r.p); let best = null, bd = 14;
        [bar.open, bar.high, bar.low, bar.close].forEach(v => { const d = Math.abs(g.priceToY(v) - py); if (d < bd) { bd = d; best = v; } });
        if (best !== null) r.p = best;
        return r;
    };

    // ---- renderer ng lahat ng drawing (may custom color/width/style/label) ----
    const origExtras = window.drawChartExtras;
    window.drawChartExtras = function (ctx, g) {
        if (GP.measure) { gpList().push({ type: 'measure', a: GP.measure.a, b: GP.measure.b }); gpSave(); GP.measure = null; if (GS.open) renderPanel(); }
        const k = gpKey(), all = gpList(); GP.dr[k] = [];
        try { origExtras(ctx, g); } finally { GP.dr[k] = all; }
        if (!all.length || !g) return;
        const plotR = g.width - g.padRight, d0 = dec(), tags = [];
        ctx.save(); ctx.beginPath(); ctx.rect(g.padLeft, g.padTop, g.plotW, g.priceH); ctx.clip();
        all.forEach((d, i) => {
            const col = d.color || DEF[d.type], w = +d.width || 1.5, dash = DASH[d.dash] || [], sel = GS.open && GS.sel === i;
            ctx.lineWidth = sel ? w + 1.5 : w; ctx.strokeStyle = col; ctx.setLineDash(dash);
            if (d.type === 'h') {
                const y = g.priceToY(d.p); ctx.beginPath(); ctx.moveTo(g.padLeft, y); ctx.lineTo(plotR, y); ctx.stroke(); ctx.setLineDash([]);
                if (d.label) { ctx.fillStyle = col; ctx.font = 'bold 10px JetBrains Mono, monospace'; ctx.textAlign = 'left'; ctx.fillText(d.label, g.padLeft + 46, y - 4); }
                tags.push([d.p.toFixed(d0), y, col]);
            } else if (d.type === 'trend') {
                const x1 = gpX(g, gpRes(d.a)), y1 = g.priceToY(d.a.p), x2 = gpX(g, gpRes(d.b)), y2 = g.priceToY(d.b.p); let xe = x2, ye = y2;
                if (d.ext !== false && x2 !== x1) { const m = (y2 - y1) / (x2 - x1); xe = plotR; ye = y1 + m * (plotR - x1); }
                ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(xe, ye); ctx.stroke(); ctx.setLineDash([]); ctx.fillStyle = col;
                [[x1, y1], [x2, y2]].forEach(([x, y]) => { ctx.beginPath(); ctx.arc(x, y, sel ? 5 : 3, 0, 7); ctx.fill(); });
                if (d.label) { ctx.font = 'bold 10px JetBrains Mono, monospace'; ctx.textAlign = 'left'; ctx.fillText(d.label, Math.min(x2, plotR - 80) + 6, y2 - 6); }
            } else if (d.type === 'fib') {
                const lv = d.levels && d.levels.length ? d.levels : GP_FIB, hi = Math.max(d.a.p, d.b.p), lo = Math.min(d.a.p, d.b.p), up = d.b.p >= d.a.p, x1 = gpX(g, gpRes(d.a));
                lv.forEach(l => { const p = up ? hi - (hi - lo) * l : lo + (hi - lo) * l, y = g.priceToY(p); ctx.setLineDash(l === 0 || l === 1 ? [] : (dash.length ? dash : [4, 3])); ctx.beginPath(); ctx.moveTo(Math.min(x1, plotR - 20), y); ctx.lineTo(plotR, y); ctx.stroke(); ctx.setLineDash([]); ctx.fillStyle = col; ctx.font = '9px JetBrains Mono, monospace'; ctx.textAlign = 'left'; ctx.fillText(`${l} (${p.toFixed(d0)})`, Math.min(x1, plotR - 120) + 4, y - 2); });
                if (d.label) { ctx.font = 'bold 10px JetBrains Mono, monospace'; ctx.fillText(d.label, g.padLeft + 46, g.priceToY(up ? hi : lo) - 14); }
            } else if (d.type === 'measure') {
                ctx.setLineDash([]); gpMeasureDraw(ctx, g, d.a, d.b);
                if (d.label) { ctx.fillStyle = col; ctx.font = 'bold 10px JetBrains Mono, monospace'; ctx.textAlign = 'left'; ctx.fillText(d.label, Math.min(gpX(g, gpRes(d.a)), gpX(g, gpRes(d.b))) + 4, Math.max(g.padTop + 12, Math.min(g.priceToY(d.a.p), g.priceToY(d.b.p)) - 28)); }
            }
        });
        ctx.restore(); ctx.setLineDash([]);
        tags.forEach(([t, y, c]) => { if (y >= g.padTop && y <= g.padTop + g.priceH) gpTag(ctx, g, t, null, y, c, fgFor(c)); });
    };

    // ---- panel ----
    const panel = document.createElement('div');
    panel.id = 'gs-panel';
    panel.style.cssText = 'display:none;position:fixed;top:0;right:0;bottom:0;width:340px;max-width:100vw;z-index:10000;background:#0b0f19;border-left:1px solid #1f2937;box-shadow:-10px 0 30px rgba(0,0,0,.5);flex-direction:column;color:#e2e8f0;font-family:ui-monospace,monospace';
    panel.innerHTML = `<div style="padding:10px 12px;border-bottom:1px solid #1f2937;display:flex;align-items:center;justify-content:space-between;gap:6px">
        <div><div style="font-size:9px;color:#64748b;text-transform:uppercase;letter-spacing:.08em">Chart settings</div><div id="gs-title" style="font-size:13px;font-weight:700"></div></div>
        <div style="display:flex;gap:6px"><button data-act="magnet" id="gs-magnet" class="gs-btn"></button><button data-act="close" class="gs-btn">✕</button></div></div>
        <div id="gs-body" style="flex:1;overflow-y:auto;padding:10px 12px"></div>`;
    document.body.appendChild(panel);
    const st = document.createElement('style');
    st.textContent = '#gs-panel .gs-btn{padding:4px 8px;border-radius:6px;font-size:11px;font-weight:700;color:#cbd5e1;background:#111827;border:1px solid #2a3447;cursor:pointer}#gs-panel .gs-btn.on{color:#a7f3d0;border-color:rgba(16,185,129,.5);background:rgba(16,185,129,.15)}#gs-panel .gs-btn.sm{padding:2px 6px;font-size:10px}'
        + '#gs-panel .gs-in{width:100%;background:#080b13;border:1px solid #1f2937;border-radius:6px;padding:4px 6px;font-size:12px;color:#fff;font-family:inherit}#gs-panel .gs-card{border:1px solid #1f2937;border-radius:10px;padding:8px;margin-bottom:8px;background:#0f1522}#gs-panel .gs-card.sel{border-color:#38bdf8;box-shadow:0 0 0 1px #38bdf8}#gs-panel label{font-size:9px;color:#64748b;display:block;margin-bottom:2px}#gs-panel .gs-row{display:flex;gap:6px;margin-bottom:6px;align-items:flex-end}#gs-panel .gs-row>div{flex:1;min-width:0}#gs-panel input[type=color]{padding:0;height:26px}';
    document.head.appendChild(st);

    function card(d, i) {
        const D = dec(), step = Math.pow(10, -D).toFixed(D), col = d.color || DEF[d.type], n = state.candles.length;
        const num = (f, v) => `<input type="number" step="${step}" data-i="${i}" data-f="${f}" class="gs-in" value="${(+v).toFixed(D)}">`;
        const anchor = (w, a, nm) => {
            const e = Math.max(0, Math.min(n - 1, a.e)), bar = state.candles[n - 1 - e] || {};
            return `<div class="gs-row"><div style="flex:2"><label>${nm}: presyo</label>${num(w + 'P', a.p)}</div><div style="flex:none;display:flex;gap:3px"><button class="gs-btn sm" data-act="snap" data-i="${i}" data-w="${w}" data-m="high" title="Gamitin ang high ng bar">H</button><button class="gs-btn sm" data-act="snap" data-i="${i}" data-w="${w}" data-m="low" title="Gamitin ang low ng bar">L</button><button class="gs-btn sm" data-act="snap" data-i="${i}" data-w="${w}" data-m="close" title="Gamitin ang close ng bar">C</button></div><div style="flex:1.2"><label>Bar (0=bago) <span data-hint="${i}${w}" style="color:#38bdf8">${esc(bar.time || '')}</span></label><input type="number" min="0" step="1" data-i="${i}" data-f="${w}E" class="gs-in" value="${e}"></div></div>`;
        };
        let body = '';
        if (d.type === 'h') body += `<div class="gs-row"><div style="flex:2"><label>Presyo</label>${num('p', d.p)}</div><button class="gs-btn sm" data-act="now" data-i="${i}">= ngayon</button></div>`;
        else { body += anchor('a', d.a, d.type === 'measure' ? 'Simula' : 'Punto A') + anchor('b', d.b, d.type === 'measure' ? 'Dulo' : 'Punto B'); }
        if (d.type === 'trend') body += `<label style="display:flex;gap:6px;align-items:center;margin-bottom:6px"><input type="checkbox" data-i="${i}" data-f="ext" ${d.ext !== false ? 'checked' : ''}> I-extend pakanan</label>`;
        if (d.type === 'fib') body += `<div style="margin-bottom:6px"><label>Levels (hiwalay ng kuwit)</label><input data-i="${i}" data-f="levels" class="gs-in" value="${esc((d.levels && d.levels.length ? d.levels : GP_FIB).join(', '))}"></div>`;
        if (d.type === 'measure') { const df = d.b.p - d.a.p; body += `<div style="font-size:11px;color:#94a3b8;margin-bottom:6px">Δ ${df >= 0 ? '+' : ''}${df.toFixed(D)} (${df >= 0 ? '+' : ''}${(df / d.a.p * 100).toFixed(2)}%)</div>`; }
        body += `<div class="gs-row"><div style="flex:none;width:44px"><label>Kulay</label><input type="color" data-i="${i}" data-f="color" class="gs-in" value="${esc(col)}"></div><div><label>Kapal</label><select data-i="${i}" data-f="width" class="gs-in">${[1, 1.5, 2, 3, 4].map(w => `<option ${(+d.width || 1.5) === w ? 'selected' : ''}>${w}</option>`).join('')}</select></div><div><label>Estilo</label><select data-i="${i}" data-f="dash" class="gs-in">${['solid', 'dashed', 'dotted'].map(s => `<option ${(d.dash || 'solid') === s ? 'selected' : ''}>${s}</option>`).join('')}</select></div></div>`;
        body += `<div><label>Label / tala</label><input data-i="${i}" data-f="label" class="gs-in" placeholder="hal. Resistance H4" value="${esc(d.label || '')}"></div>`;
        return `<div class="gs-card ${GS.sel === i ? 'sel' : ''}" id="gs-card-${i}"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px"><b style="font-size:12px;color:${esc(col)}" data-act="sel" data-i="${i}">${NAME[d.type] || d.type} #${i + 1}</b><button class="gs-btn sm" data-act="del" data-i="${i}">🗑 Burahin</button></div>${body}</div>`;
    }
    function renderPanel() {
        GS.key = gpKey();
        document.getElementById('gs-title').textContent = state.asset.symbol + ' · ' + state.timeframe;
        const m = document.getElementById('gs-magnet'); m.textContent = '🧲 ' + (GS.magnet ? 'ON' : 'OFF'); m.classList.toggle('on', GS.magnet); m.title = 'Magnet: i-snap ang bagong drawing sa open/high/low/close ng pinakamalapit na bar';
        const L = gpList();
        document.getElementById('gs-body').innerHTML = (L.length ? L.map(card).join('') + '<button class="gs-btn" data-act="clear" style="width:100%">🗑 Burahin lahat ng drawing dito</button>' : '<div style="font-size:12px;color:#94a3b8;line-height:1.6">Wala pang drawing sa asset at timeframe na ito.<br>Gamitin ang tools sa kaliwa ng chart (─ ╱ Fib ↕), tapos bumalik dito para ayusin ang eksaktong presyo, bar, kulay at label.<br><br>Tip: i-double-click ang kahit anong linya sa chart para buksan ang settings nito.</div>');
    }
    window.gsOpen = function (i) {
        GS.open = true; GS.sel = (typeof i === 'number') ? i : -1; panel.style.display = 'flex'; renderPanel(); drawChart();
        if (GS.sel >= 0) { const c = document.getElementById('gs-card-' + GS.sel); if (c && c.scrollIntoView) c.scrollIntoView({ block: 'nearest' }); }
    };
    window.gsClose = function () { GS.open = false; GS.sel = -1; panel.style.display = 'none'; drawChart(); };
    function field(e) {
        const t = e.target, f = t.dataset && t.dataset.f; if (f === undefined) return;
        const d = gpList()[+t.dataset.i]; if (!d) return;
        const v = t.type === 'checkbox' ? t.checked : t.value;
        if (f === 'p' || f === 'aP' || f === 'bP') { const x = parseFloat(v); if (!isFinite(x)) return; if (f === 'p') d.p = x; else d[f[0]].p = x; }
        else if (f === 'aE' || f === 'bE') { let x = parseInt(v, 10); if (!isFinite(x) || x < 0) return; const n = state.candles.length; x = Math.min(x, n - 1); const a = d[f[0]]; a.e = x; a.t = state.candles[n - 1 - x].time; const h = document.querySelector(`[data-hint="${t.dataset.i}${f[0]}"]`); if (h) h.textContent = a.t; }
        else if (f === 'width') d.width = parseFloat(v);
        else if (f === 'dash') d.dash = v;
        else if (f === 'color') d.color = v;
        else if (f === 'label') d.label = v;
        else if (f === 'ext') d.ext = !!v;
        else if (f === 'levels') { const arr = String(v).split(/[ ,;]+/).map(parseFloat).filter(x => isFinite(x)); d.levels = arr.length ? arr : undefined; }
        GS.sel = +t.dataset.i; gpSave(); drawChart();
    }
    const body = document.getElementById('gs-body');
    body.addEventListener('input', field); body.addEventListener('change', field);
    panel.addEventListener('click', (e) => {
        const b = e.target.closest('[data-act]'); if (!b) return; const act = b.dataset.act, i = +b.dataset.i, L = gpList(), d = L[i];
        if (act === 'close') return gsClose();
        if (act === 'magnet') { GS.magnet = !GS.magnet; localStorage.setItem('gs_magnet', GS.magnet ? '1' : '0'); return renderPanel(); }
        if (act === 'clear') { if (confirm('Burahin ang lahat ng drawing sa ' + state.asset.symbol + ' ' + state.timeframe + '?')) { GP.dr[gpKey()] = []; gpSave(); GS.sel = -1; renderPanel(); drawChart(); } return; }
        if (!d) return;
        if (act === 'del') { L.splice(i, 1); gpSave(); GS.sel = -1; renderPanel(); drawChart(); }
        else if (act === 'sel') { GS.sel = i; renderPanel(); drawChart(); }
        else if (act === 'now') { const last = state.candles[state.candles.length - 1]; if (last) { d.p = last.close; gpSave(); renderPanel(); drawChart(); } }
        else if (act === 'snap') { const a = d[b.dataset.w], bar = state.candles[gpRes(a)]; if (bar) { a.p = bar[b.dataset.m]; GS.sel = i; gpSave(); renderPanel(); drawChart(); } }
    });
    // double-click sa linya = buksan ang settings (sa halip na burahin)
    const cv = document.getElementById('marketCanvas');
    if (cv) cv.addEventListener('dblclick', (e) => { const p = gpPos(e), i = gpHit(p.x, p.y); if (i >= 0) { e.stopImmediatePropagation(); e.preventDefault(); gsOpen(i); } }, true);
    // toolbar button
    const tb = document.getElementById('gp-toolbar'), btn = document.createElement('button');
    btn.className = 'gp-b'; btn.textContent = '⚙'; btn.title = 'Settings ng lahat ng drawing (presyo, bar, kulay, label)'; btn.onclick = () => (GS.open ? gsClose() : gsOpen());
    if (tb) tb.appendChild(btn); else { btn.style.cssText = 'position:absolute;left:8px;top:104px;z-index:20;width:28px;height:26px;color:#94a3b8'; const c = document.getElementById('chart-container'); if (c) c.appendChild(btn); }
    setInterval(() => { if (GS.open && GS.key !== gpKey()) { GS.sel = -1; renderPanel(); } }, 1000);
})();
