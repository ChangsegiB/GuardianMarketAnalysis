/* GuardianMarketAnalysis — Chart Pro (patch)
   Idagdag sa index.html bago ang </body>:  <script src="chart-pro.js"></script>
   Nagdadagdag ng: free crosshair na may price/time labels, last-price tag + countdown, drag-to-pan,
   drawing tools (H-line, trendline, Fib, measure), chart types (Candles/Heikin Ashi/Line/Area),
   EMA200, legend, pending-order lines, at resizable na taas ng chart. */

const GP = { tool: 'cursor', pts: [], dr: {}, cursor: null, drag: null, measure: null, ok: false };
const GP_TYPES = ['candle', 'heikin', 'line', 'area'], GP_LBL = { candle: 'CDL', heikin: 'HA', line: 'LINE', area: 'AREA' };
const GP_FIB = [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1];

function gpFlex(s) { return new RegExp(s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+')); }

function gpPatchDrawChart() {
    let src = String(window.drawChart).replace(/\r\n/g, '\n');
    const edits = [
        ['const candleW = Math.max(3, stepX * 0.62);',
            'const candleW = Math.max(3, stepX * 0.62);\n state._geom = { padLeft, padRight, padTop, padBottom, width, height, plotW, priceH, volTop, volH, minP, maxP, stepX, n, viewStart, view, theme: chartTheme, priceToY };'],
        ['// Draw Candlesticks\n view.forEach((c, i) => {\n const x = padLeft + i * stepX + stepX / 2;\n const isUp = c.close >= c.open;',
            '// Draw Candlesticks\n const altType = state.chartType && state.chartType !== "candle";\n if (altType && typeof gpDrawAlt === "function") gpDrawAlt(ctx, state._geom);\n view.forEach((c, i) => {\n const x = padLeft + i * stepX + stepX / 2;\n if (altType) { if (i % 8 === 0 || i === n - 1) { ctx.fillStyle = chartTheme.axis; ctx.textAlign = "center"; ctx.fillText(c.time, x, height - 6); } return; }\n const isUp = c.close >= c.open;'],
        ['if (state.hoverIndex >= 0 && state.hoverIndex < n) {\n const bar = view[state.hoverIndex];',
            'if (false && state.hoverIndex >= 0 && state.hoverIndex < n) {\n const bar = view[state.hoverIndex];'],
        ['ctx.restore();\n drawIndicatorPane();',
            'try { if (typeof drawChartExtras === "function") drawChartExtras(ctx, state._geom); } catch (e) { console.warn("chart extras", e); }\n ctx.restore();\n drawIndicatorPane();']
    ];
    for (const [from, to] of edits) {
        const re = gpFlex(from);
        if (!re.test(src)) { console.warn('Chart Pro: hindi tumugma ang bahagi ng drawChart:', from.slice(0, 40)); return false; }
        src = src.replace(re, () => to);
    }
    try { window.drawChart = (0, eval)('(' + src + ')'); return true; }
    catch (e) { console.warn('Chart Pro: error sa pag-patch', e); return false; }
}

const gpKey = () => 'gp_dr_' + state.asset.symbol + '_' + state.timeframe;
function gpList() { const k = gpKey(); if (!GP.dr[k]) { try { GP.dr[k] = JSON.parse(localStorage.getItem(k) || '[]'); } catch (e) { GP.dr[k] = []; } } return GP.dr[k]; }
function gpSave() { try { localStorage.setItem(gpKey(), JSON.stringify(gpList())); } catch (e) {} }
function gpUI() {
    document.querySelectorAll('#gp-toolbar [data-gp]').forEach(b => b.classList.toggle('on', b.dataset.gp === GP.tool));
    const t = document.getElementById('gp-type'); if (t) t.textContent = GP_LBL[state.chartType] || 'CDL';
    const e = document.getElementById('gp-e200'); if (e) e.classList.toggle('on', !!state.overlays.ema200);
    const c = document.getElementById('chart-container'); if (c) c.style.cursor = GP.tool === 'cursor' ? 'crosshair' : 'copy';
}
function gpTool(t) { GP.tool = t; GP.pts = []; GP.measure = null; gpUI(); drawChart(); }
function gpClear() { if (!gpList().length) return; if (!confirm('Burahin ang lahat ng drawing sa ' + state.asset.symbol + ' ' + state.timeframe + '?')) return; GP.dr[gpKey()] = []; gpSave(); drawChart(); }
function gpCycleType() { state.chartType = GP_TYPES[(GP_TYPES.indexOf(state.chartType) + 1) % GP_TYPES.length]; localStorage.setItem('gp_ctype', state.chartType); gpUI(); drawChart(); }
function gpToggleE200() { state.overlays.ema200 = !state.overlays.ema200; localStorage.setItem('gp_e200', state.overlays.ema200 ? '1' : '0'); gpUI(); drawChart(); }
function gpLatest() { state.chartOffset = 0; drawChart(); }

function gpRes(a) {
    const cs = state.candles, n = cs.length, exp = n - 1 - a.e; let best = -1, bd = 1e9;
    for (let i = 0; i < n; i++) if (cs[i].time === a.t) { const d = Math.abs(i - exp); if (d < bd) { bd = d; best = i; } }
    return best >= 0 ? best : Math.max(0, Math.min(n - 1, exp));
}
const gpX = (g, gi) => g.padLeft + (gi - g.viewStart) * g.stepX + g.stepX / 2;
function gpPoint(x, y) {
    const g = state._geom; if (!g || !state.candles.length) return null;
    let gi = g.viewStart + Math.floor((x - g.padLeft) / g.stepX); gi = Math.max(0, Math.min(state.candles.length - 1, gi));
    const p = g.maxP - ((Math.max(g.padTop, Math.min(g.padTop + g.priceH, y)) - g.padTop) / g.priceH) * (g.maxP - g.minP);
    return { t: state.candles[gi].time, e: state.candles.length - 1 - gi, p };
}
let gpHA = { key: '', arr: [] };
function gpHeikin() {
    const cs = state.candles, key = cs.length + '|' + (cs[cs.length - 1] && cs[cs.length - 1].close) + '|' + state.asset.symbol + state.timeframe;
    if (gpHA.key === key) return gpHA.arr;
    const arr = []; let po = cs[0].open, pc = cs[0].close;
    cs.forEach((c, i) => { const hc = (c.open + c.high + c.low + c.close) / 4, ho = i === 0 ? (c.open + c.close) / 2 : (po + pc) / 2; arr.push({ o: ho, c: hc, h: Math.max(c.high, ho, hc), l: Math.min(c.low, ho, hc) }); po = ho; pc = hc; });
    gpHA = { key, arr }; return arr;
}
function gpDrawAlt(ctx, g) {
    const t = state.chartType, view = g.view, y = g.priceToY, X = (i) => g.padLeft + i * g.stepX + g.stepX / 2;
    if (t === 'line' || t === 'area') {
        const path = () => { ctx.beginPath(); view.forEach((c, i) => { i ? ctx.lineTo(X(i), y(c.close)) : ctx.moveTo(X(i), y(c.close)); }); };
        if (t === 'area') {
            path(); const grd = ctx.createLinearGradient(0, g.padTop, 0, g.padTop + g.priceH); grd.addColorStop(0, 'rgba(56,189,248,0.30)'); grd.addColorStop(1, 'rgba(56,189,248,0.02)');
            ctx.lineTo(X(view.length - 1), g.padTop + g.priceH); ctx.lineTo(X(0), g.padTop + g.priceH); ctx.closePath(); ctx.fillStyle = grd; ctx.fill();
        }
        path(); ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 1.8; ctx.stroke(); return;
    }
    const ha = gpHeikin(), w = Math.max(3, g.stepX * 0.62);
    view.forEach((c, i) => {
        const h = ha[g.viewStart + i]; if (!h) return; const up = h.c >= h.o, col = up ? '#10b981' : '#f43f5e', x = X(i);
        ctx.strokeStyle = col; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(x, y(h.h)); ctx.lineTo(x, y(h.l)); ctx.stroke();
        const top = y(Math.max(h.o, h.c)), bot = y(Math.min(h.o, h.c)); ctx.fillStyle = col; ctx.fillRect(x - w / 2, top, w, Math.max(2, bot - top));
    });
}
function gpTag(ctx, g, text, sub, yy, bg, fg) {
    const h = sub ? 27 : 16, y0 = Math.max(g.padTop - 2, Math.min(g.padTop + g.priceH - h + 2, yy - h / 2));
    ctx.fillStyle = bg; ctx.fillRect(g.width - g.padRight, y0, g.padRight - 2, h);
    ctx.fillStyle = fg; ctx.font = 'bold 10px JetBrains Mono, monospace'; ctx.textAlign = 'left'; ctx.fillText(text, g.width - g.padRight + 4, y0 + 11);
    if (sub) { ctx.font = '9px JetBrains Mono, monospace'; ctx.fillText(sub, g.width - g.padRight + 4, y0 + 22); }
}
function gpSeg(ctx, g, x1, y1, x2, y2, col, ext) {
    if (ext && x2 !== x1) { const k = (y2 - y1) / (x2 - x1), xe = g.width - g.padRight; x2 = xe; y2 = y1 + k * (xe - x1); }
    ctx.strokeStyle = col; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
}
function gpMeasureDraw(ctx, g, a, b) {
    const ai = gpRes(a), bi = b.t !== undefined ? gpRes(b) : ai, x1 = gpX(g, ai), x2 = gpX(g, bi), y1 = g.priceToY(a.p), y2 = g.priceToY(b.p), up = b.p >= a.p;
    ctx.fillStyle = up ? 'rgba(16,185,129,0.14)' : 'rgba(244,63,94,0.14)'; ctx.strokeStyle = up ? 'rgba(16,185,129,0.8)' : 'rgba(244,63,94,0.8)'; ctx.lineWidth = 1;
    ctx.fillRect(Math.min(x1, x2), Math.min(y1, y2), Math.abs(x2 - x1), Math.abs(y2 - y1)); ctx.strokeRect(Math.min(x1, x2), Math.min(y1, y2), Math.abs(x2 - x1), Math.abs(y2 - y1));
    const d = b.p - a.p, txt = `${d >= 0 ? '+' : ''}${d.toFixed(state.asset.decimals)}  (${d >= 0 ? '+' : ''}${(d / a.p * 100).toFixed(2)}%)  ·  ${Math.abs(bi - ai)} bar`;
    ctx.font = 'bold 10px JetBrains Mono, monospace'; const w = ctx.measureText(txt).width + 12, bx = Math.max(g.padLeft, Math.min(g.width - g.padRight - w, (x1 + x2) / 2 - w / 2)), by = Math.max(g.padTop + 2, Math.min(y1, y2) - 22);
    ctx.fillStyle = up ? '#047857' : '#be123c'; ctx.fillRect(bx, by, w, 17); ctx.fillStyle = '#fff'; ctx.textAlign = 'left'; ctx.fillText(txt, bx + 6, by + 12);
}
function drawChartExtras(ctx, g) {
    const cs = state.candles; if (!cs.length || !g) return;
    const last = cs[cs.length - 1], dec = state.asset.decimals, plotR = g.width - g.padRight, light = state.chartTheme === 'light';
    if (state.overlays.ema200) {
        ctx.save(); ctx.beginPath(); ctx.rect(g.padLeft, g.padTop, g.plotW, g.priceH); ctx.clip();
        ctx.strokeStyle = '#e879f9'; ctx.lineWidth = 1.8; ctx.beginPath(); let st = false;
        g.view.forEach((c, i) => { if (!c.ema200Valid) return; const x = g.padLeft + i * g.stepX + g.stepX / 2, y = g.priceToY(c.ema200); st ? ctx.lineTo(x, y) : ctx.moveTo(x, y); st = true; }); ctx.stroke(); ctx.restore();
    }
    ctx.save(); ctx.beginPath(); ctx.rect(g.padLeft, g.padTop, g.plotW, g.priceH); ctx.clip();
    try {
        (typeof gzOrders !== 'undefined' ? gzOrders : []).filter(o => o.symbol === state.asset.symbol).forEach(o => {
            const y = g.priceToY(o.entry); ctx.setLineDash([6, 4]); ctx.strokeStyle = 'rgba(251,191,36,0.9)'; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(g.padLeft, y); ctx.lineTo(plotR, y); ctx.stroke();
            [[o.sl, 'rgba(244,63,94,0.5)'], [o.tp1, 'rgba(16,185,129,0.4)'], [o.tp2, 'rgba(20,184,166,0.5)']].forEach(([p, col]) => { ctx.strokeStyle = col; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(g.padLeft, g.priceToY(p)); ctx.lineTo(plotR, g.priceToY(p)); ctx.stroke(); });
            ctx.setLineDash([]); ctx.font = 'bold 10px JetBrains Mono, monospace'; ctx.textAlign = 'right'; ctx.fillStyle = '#fbbf24'; ctx.fillText(`⏳ ${o.side} ${o.type} ${o.entry.toFixed(dec)}`, plotR - 6, y - 4);
        });
    } catch (e) {}
    gpList().forEach(d => {
        if (d.type === 'h') { const y = g.priceToY(d.p); ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 1.4; ctx.setLineDash([]); ctx.beginPath(); ctx.moveTo(g.padLeft, y); ctx.lineTo(plotR, y); ctx.stroke(); ctx.fillStyle = '#38bdf8'; ctx.font = '10px JetBrains Mono, monospace'; ctx.textAlign = 'left'; ctx.fillText(d.p.toFixed(dec), g.padLeft + 46, y - 3); }
        else if (d.type === 'trend') { const x1 = gpX(g, gpRes(d.a)), x2 = gpX(g, gpRes(d.b)); gpSeg(ctx, g, x1, g.priceToY(d.a.p), x2, g.priceToY(d.b.p), '#facc15', true); ctx.fillStyle = '#facc15'; [[x1, d.a.p], [x2, d.b.p]].forEach(([x, p]) => { ctx.beginPath(); ctx.arc(x, g.priceToY(p), 3, 0, 7); ctx.fill(); }); }
        else if (d.type === 'fib') {
            const x1 = gpX(g, gpRes(d.a)), hi = Math.max(d.a.p, d.b.p), lo = Math.min(d.a.p, d.b.p), up = d.b.p >= d.a.p;
            GP_FIB.forEach((lv, k) => { const p = up ? hi - (hi - lo) * lv : lo + (hi - lo) * lv, y = g.priceToY(p); ctx.strokeStyle = k === 0 || k === 6 ? 'rgba(148,163,184,0.8)' : 'rgba(168,85,247,0.7)'; ctx.lineWidth = 1; ctx.setLineDash(k === 0 || k === 6 ? [] : [4, 3]); ctx.beginPath(); ctx.moveTo(Math.min(x1, plotR - 20), y); ctx.lineTo(plotR, y); ctx.stroke(); ctx.setLineDash([]); ctx.fillStyle = '#c084fc'; ctx.font = '9px JetBrains Mono, monospace'; ctx.textAlign = 'left'; ctx.fillText(`${lv} (${p.toFixed(dec)})`, Math.min(x1, plotR - 120) + 4, y - 2); });
        }
    });
    if (GP.measure) gpMeasureDraw(ctx, g, GP.measure.a, GP.measure.b);
    if (GP.pts.length && GP.cursor && GP.tool !== 'cursor') {
        const pv = gpPoint(GP.cursor.x, GP.cursor.y);
        if (pv) {
            const a = GP.pts[0];
            if (GP.tool === 'measure') gpMeasureDraw(ctx, g, a, pv);
            else if (GP.tool === 'trend') gpSeg(ctx, g, gpX(g, gpRes(a)), g.priceToY(a.p), gpX(g, gpRes(pv)), g.priceToY(pv.p), 'rgba(250,204,21,0.7)', false);
            else if (GP.tool === 'fib') { ctx.strokeStyle = 'rgba(168,85,247,0.7)'; ctx.setLineDash([4, 3]); [a.p, pv.p].forEach(p => { ctx.beginPath(); ctx.moveTo(gpX(g, gpRes(a)), g.priceToY(p)); ctx.lineTo(plotR, g.priceToY(p)); ctx.stroke(); }); ctx.setLineDash([]); }
        }
    }
    ctx.restore();
    const ly = g.priceToY(last.close), up = last.close >= last.open; g.lastY = ly;
    if (ly >= g.padTop && ly <= g.padTop + g.priceH) {
        ctx.setLineDash([2, 3]); ctx.strokeStyle = up ? 'rgba(16,185,129,0.8)' : 'rgba(244,63,94,0.8)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(g.padLeft, ly); ctx.lineTo(plotR, ly); ctx.stroke(); ctx.setLineDash([]);
        gpTag(ctx, g, last.close.toFixed(dec), null, ly, up ? '#059669' : '#e11d48', '#fff');
    }
    const cu = GP.cursor;
    if (cu && cu.x >= g.padLeft && cu.x <= plotR && cu.y >= g.padTop && cu.y <= g.volTop + g.volH) {
        const idx = Math.max(0, Math.min(g.n - 1, Math.floor((cu.x - g.padLeft) / g.stepX))), hx = g.padLeft + idx * g.stepX + g.stepX / 2, bar = g.view[idx];
        ctx.setLineDash([3, 3]); ctx.strokeStyle = g.theme.crosshair; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(hx, g.padTop); ctx.lineTo(hx, g.volTop + g.volH); ctx.moveTo(g.padLeft, cu.y); ctx.lineTo(plotR, cu.y); ctx.stroke(); ctx.setLineDash([]);
        if (cu.y <= g.padTop + g.priceH) {
            const p = g.maxP - ((cu.y - g.padTop) / g.priceH) * (g.maxP - g.minP), pct = (p / last.close - 1) * 100;
            gpTag(ctx, g, p.toFixed(dec), `${pct >= 0 ? '+' : ''}${pct.toFixed(2)}%`, cu.y, '#334155', '#f8fafc');
        }
        if (bar) { ctx.font = 'bold 10px JetBrains Mono, monospace'; const w = ctx.measureText(bar.time).width + 12, bx = Math.max(g.padLeft, Math.min(plotR - w, hx - w / 2)); ctx.fillStyle = '#334155'; ctx.fillRect(bx, g.height - 20, w, 16); ctx.fillStyle = '#f8fafc'; ctx.textAlign = 'center'; ctx.fillText(bar.time, bx + w / 2, g.height - 8); }
    }
    const hb = (state.hoverIndex >= 0 && cs[state.hoverIndex]) ? cs[state.hoverIndex] : last, items = [];
    if (state.overlays.ema20) items.push(['EMA20', hb.ema20, '#22d3ee']);
    if (state.overlays.ema50) items.push(['EMA50', hb.ema50, '#fbbf24']);
    if (state.overlays.ema200) items.push(['EMA200', hb.ema200Valid ? hb.ema200 : null, '#e879f9']);
    if (state.overlays.vwap) items.push(['VWAP', hb.vwap, '#fb923c']);
    if (state.overlays.bb) items.push(['BB', hb.bbMid, '#38bdf8']);
    ctx.font = '10px JetBrains Mono, monospace'; ctx.textAlign = 'left'; let lx = g.padLeft + 44;
    items.forEach(([nm, v, col]) => { const t = `${nm} ${v ? v.toFixed(dec) : '—'}`; ctx.fillStyle = col; ctx.fillText(t, lx, 68); lx += ctx.measureText(t).width + 14; });
    const chg = ((last.close / g.view[0].open) - 1) * 100;
    ctx.fillStyle = '#64748b'; ctx.fillText(`${GP_LBL[state.chartType] || 'CDL'} · ${g.n} bar · view ${chg >= 0 ? '+' : ''}${chg.toFixed(2)}%`, g.padLeft + 44, 82);
}

function gpPos(e) { const r = document.getElementById('marketCanvas').getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
function gpPan(x) { const g = state._geom; if (!g || !GP.drag) return; const bars = Math.round((x - GP.drag.x0) / g.stepX), maxO = Math.max(0, state.candles.length - (state.chartBars || 60)); state.chartOffset = Math.max(0, Math.min(maxO, GP.drag.off0 + bars)); }
function gpHit(x, y) {
    const g = state._geom; if (!g) return -1; const L = gpList(); let best = -1, bd = 7;
    L.forEach((d, i) => {
        let dist = 1e9;
        if (d.type === 'h') dist = Math.abs(g.priceToY(d.p) - y);
        else if (d.type === 'trend') { const x1 = gpX(g, gpRes(d.a)), y1 = g.priceToY(d.a.p), x2 = gpX(g, gpRes(d.b)), y2 = g.priceToY(d.b.p), dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy) || 1; dist = Math.abs(dy * (x - x1) - dx * (y - y1)) / len; }
        else if (d.type === 'fib') { const hi = Math.max(d.a.p, d.b.p), lo = Math.min(d.a.p, d.b.p); GP_FIB.forEach(lv => { dist = Math.min(dist, Math.abs(g.priceToY(lo + (hi - lo) * lv) - y)); }); }
        if (dist < bd) { bd = dist; best = i; }
    });
    return best;
}

function gpInit() {
    const cv = document.getElementById('marketCanvas'), box = document.getElementById('chart-container');
    if (!cv || !box || typeof state === 'undefined') { console.warn('Chart Pro: walang chart sa pahina'); return; }
    state.chartType = localStorage.getItem('gp_ctype') || 'candle';
    state.overlays.ema200 = localStorage.getItem('gp_e200') === '1';
    const st = document.createElement('style');
    st.textContent = '.gp-b{width:28px;height:26px;border-radius:6px;font-size:12px;font-family:monospace;font-weight:700;color:#94a3b8;background:transparent;border:1px solid transparent}.gp-b:hover{color:#fff;background:#1f2937}.gp-b.on{color:#a7f3d0;background:rgba(16,185,129,.18);border-color:rgba(16,185,129,.5)}';
    document.head.appendChild(st);
    cv.style.touchAction = 'pan-y';
    const ui = document.createElement('div');
    ui.innerHTML = `<div id="gp-toolbar" class="absolute left-2 top-[4.4rem] z-20 flex flex-col gap-1 p-1 rounded-lg bg-[#0b0f19]/85 border border-[#1f2937] backdrop-blur">
        <button data-gp="cursor" onclick="gpTool('cursor')" title="Cursor: i-drag para mag-pan" class="gp-b">✛</button>
        <button data-gp="hline" onclick="gpTool('hline')" title="Horizontal line: isang click" class="gp-b">─</button>
        <button data-gp="trend" onclick="gpTool('trend')" title="Trendline: dalawang click" class="gp-b">╱</button>
        <button data-gp="fib" onclick="gpTool('fib')" title="Fib retracement: dalawang click" class="gp-b" style="font-size:9px">Fib</button>
        <button data-gp="measure" onclick="gpTool('measure')" title="Measure: dalawang click" class="gp-b">↕</button>
        <button onclick="gpClear()" title="Burahin ang lahat ng drawing ng asset/TF na ito" class="gp-b">🗑</button>
        <div style="height:1px;background:#1f2937;margin:2px 0"></div>
        <button id="gp-type" onclick="gpCycleType()" title="Uri ng chart: Candles / Heikin Ashi / Line / Area" class="gp-b" style="font-size:9px">CDL</button>
        <button id="gp-e200" onclick="gpToggleE200()" title="EMA200 (balido pagkatapos ng 150 bar)" class="gp-b" style="font-size:9px">200</button>
        <button onclick="gpLatest()" title="Bumalik sa pinakabagong bar" class="gp-b">⇥</button></div>
        <div id="gp-cd" class="hidden absolute right-0 z-10 text-center pointer-events-none" style="width:68px;font:9px monospace;color:#94a3b8"></div>
        <div id="gp-resize" title="I-drag para baguhin ang taas" class="absolute bottom-0 left-0 right-0 z-20 flex items-center justify-center" style="height:10px;cursor:ns-resize"><div style="width:40px;height:2px;border-radius:2px;background:#475569"></div></div>`;
    while (ui.firstChild) box.appendChild(ui.firstChild);

    cv.addEventListener('mousemove', (e) => { GP.cursor = gpPos(e); if (GP.drag) gpPan(GP.cursor.x); if (GP.pts.length) drawChart(); }, true);
    cv.addEventListener('mouseleave', () => { GP.cursor = null; }, true);
    cv.addEventListener('mousedown', (e) => { if (e.button !== 0 || GP.tool !== 'cursor') return; const p = gpPos(e), g = state._geom; if (!g || p.x < g.padLeft || p.x > g.width - g.padRight) return; GP.drag = { x0: p.x, off0: state.chartOffset || 0 }; cv.style.cursor = 'grabbing'; });
    window.addEventListener('mouseup', () => { if (GP.drag) { GP.drag = null; cv.style.cursor = ''; } });
    cv.addEventListener('click', (e) => {
        if (GP.tool === 'cursor') return; const p = gpPos(e), pt = gpPoint(p.x, p.y); if (!pt) return;
        if (GP.tool === 'hline') { gpList().push({ type: 'h', p: pt.p }); gpSave(); GP.tool = 'cursor'; gpUI(); drawChart(); return; }
        if (GP.tool === 'measure' && GP.measure) { GP.measure = null; GP.pts = []; drawChart(); return; }
        GP.pts.push(pt);
        if (GP.pts.length === 2) {
            if (GP.tool === 'measure') GP.measure = { a: GP.pts[0], b: GP.pts[1] };
            else { gpList().push({ type: GP.tool, a: GP.pts[0], b: GP.pts[1] }); gpSave(); GP.tool = 'cursor'; gpUI(); }
            GP.pts = [];
        }
        drawChart();
    });
    cv.addEventListener('dblclick', (e) => { const p = gpPos(e), i = gpHit(p.x, p.y); if (i >= 0) { gpList().splice(i, 1); gpSave(); } else { state.chartOffset = 0; } drawChart(); });
    cv.addEventListener('touchstart', (e) => { if (GP.tool === 'cursor' && e.touches.length === 1) GP.drag = { x0: e.touches[0].clientX - cv.getBoundingClientRect().left, off0: state.chartOffset || 0 }; }, { passive: true });
    cv.addEventListener('touchmove', (e) => { if (GP.drag && e.touches.length === 1) { gpPan(e.touches[0].clientX - cv.getBoundingClientRect().left); drawChart(); } }, { passive: true });
    cv.addEventListener('touchend', () => { GP.drag = null; });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && (GP.pts.length || GP.measure || GP.tool !== 'cursor')) { GP.pts = []; GP.measure = null; GP.tool = 'cursor'; gpUI(); drawChart(); } });

    const h = document.getElementById('gp-resize'); let rs = null;
    const sv = parseInt(localStorage.getItem('gp_h') || '0', 10); if (sv >= 280) { box.style.height = sv + 'px'; }
    const start = (y) => { if (state.chartMaximized) return; rs = { y0: y, h0: box.getBoundingClientRect().height }; };
    h.addEventListener('mousedown', (e) => { start(e.clientY); e.preventDefault(); });
    h.addEventListener('touchstart', (e) => { start(e.touches[0].clientY); }, { passive: true });
    const move = (y) => { if (!rs) return; const nh = Math.max(280, Math.min(1100, rs.h0 + y - rs.y0)); box.style.height = nh + 'px'; localStorage.setItem('gp_h', String(Math.round(nh))); resizeCanvas(); };
    window.addEventListener('mousemove', (e) => move(e.clientY)); window.addEventListener('touchmove', (e) => { if (rs) move(e.touches[0].clientY); }, { passive: true });
    window.addEventListener('mouseup', () => { rs = null; }); window.addEventListener('touchend', () => { rs = null; });

    const TFS = { '15m': 900, '1H': 3600, '4H': 14400, '1D': 86400 };
    setInterval(() => {
        const cd = document.getElementById('gp-cd'), g = state._geom; if (!cd) return;
        const sec = TFS[state.timeframe];
        if (!sec || !g || g.lastY === undefined || g.lastY < g.padTop || g.lastY > g.padTop + g.priceH || !/LIVE/.test(String(state.liveFeedSource || ''))) { cd.classList.add('hidden'); return; }
        const left = sec - (Math.floor(Date.now() / 1000) % sec), hh = Math.floor(left / 3600), m = Math.floor(left % 3600 / 60), s = left % 60, p2 = (v) => String(v).padStart(2, '0');
        cd.textContent = hh ? `${hh}:${p2(m)}:${p2(s)}` : `${p2(m)}:${p2(s)}`; cd.style.top = Math.min(g.padTop + g.priceH - 4, g.lastY + 10) + 'px'; cd.classList.remove('hidden');
    }, 1000);

    GP.ok = gpPatchDrawChart();
    gpUI();
    if (GP.ok) { try { resizeCanvas(); } catch (e) { drawChart(); } }
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', gpInit); else gpInit();


/* ===== TOTOONG FULLSCREEN (MAX) =====
   Nililipat ang chart sa <body> kapag nag-MAX para hindi ito maipit sa column ng layout,
   at pinipilit ang buong viewport. Bumabalik sa dating pwesto kapag nag-RESTORE o Esc. */
function gpFullInit() {
    const st = document.createElement('style');
    st.textContent = '.gp-full{position:fixed!important;top:0!important;left:0!important;right:0!important;bottom:0!important;width:100vw!important;height:100vh!important;height:100dvh!important;max-width:none!important;max-height:none!important;margin:0!important;border-radius:0!important;border:0!important;z-index:9999!important}'
        + '#gp-fs-bar{display:none}.gp-full #gp-fs-bar{display:flex}';
    document.head.appendChild(st);
    const cont = document.getElementById('chart-container'); if (!cont) return;
    const bar = document.createElement('div');
    bar.id = 'gp-fs-bar';
    bar.className = 'absolute top-2 left-1/2 z-20 gap-1 p-1 rounded-lg bg-[#0b0f19]/85 border border-[#1f2937]';
    bar.style.transform = 'translateX(-50%)';
    ['15m', '1H', '4H', '1D', '1W'].forEach(tf => {
        const b = document.createElement('button'); b.textContent = tf; b.className = 'gp-b'; b.style.width = '40px'; b.dataset.gpTf = tf;
        b.onclick = () => { const t = document.querySelector('.tf-btn[data-tf="' + tf + '"]'); if (t) t.click(); setTimeout(gpFsMark, 150); };
        bar.appendChild(b);
    });
    cont.appendChild(bar);
    window.gpFsMark = function () { bar.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.gpTf === state.timeframe)); };
    let home = null;
    window.toggleChartMaximize = function () {
        const exitBtn = document.getElementById('chart-exit-max');
        state.chartMaximized = !state.chartMaximized;
        if (state.chartMaximized) {
            home = { parent: cont.parentNode, next: cont.nextSibling };
            document.body.appendChild(cont);
            cont.classList.add('gp-full');
            if (exitBtn) exitBtn.classList.remove('hidden');
            document.body.style.overflow = 'hidden';
            gpFsMark();
        } else {
            cont.classList.remove('gp-full');
            if (home && home.parent) home.parent.insertBefore(cont, home.next && home.next.parentNode === home.parent ? home.next : null);
            const sv = parseInt(localStorage.getItem('gp_h') || '0', 10);
            cont.style.height = state.chartMinimized ? '240px' : (sv >= 280 ? sv + 'px' : '');
            if (exitBtn) exitBtn.classList.add('hidden');
            document.body.style.overflow = '';
        }
        setTimeout(() => { try { resizeCanvas(); } catch (e) {} }, 60);
        setTimeout(() => { try { resizeCanvas(); } catch (e) {} }, 300);
    };
    window.addEventListener('resize', () => { if (state.chartMaximized) { try { resizeCanvas(); } catch (e) {} } });
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', gpFullInit); else gpFullInit();
