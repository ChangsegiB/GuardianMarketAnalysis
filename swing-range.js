/* GuardianMarketAnalysis - swing-range.js (v2)
   Swing High/Low + Range High/Low (may equilibrium), hiwalay na antas (hindi magkapareho), at alert kapag malapit o nag-breakout.
   Idagdag bago ang </body>, pagkatapos ng chart-settings.js:  <script src="swing-range.js"></script> */
(function () {
    if (typeof drawChartExtras !== 'function' || typeof gpX !== 'function') { console.warn('Swing/Range: kailangan muna ang Chart Pro sa index.html'); return; }
    const KEY = 'sr_cfg';
    const DEF = { swing: true, range: true, eq: true, all: false, k: 5, look: '50', distinct: true, alert: true, brk: true, thr: 10 };
    let cfg = Object.assign({}, DEF);
    try { Object.assign(cfg, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) {}
    state.overlays.swing = !!cfg.swing; state.overlays.range = !!cfg.range;
    const save = () => { cfg.swing = !!state.overlays.swing; cfg.range = !!state.overlays.range; try { localStorage.setItem(KEY, JSON.stringify(cfg)); } catch (e) {} };

    function pivots(cs, k) {
        const hi = [], lo = [];
        for (let i = k; i < cs.length - k; i++) {
            let h = true, l = true;
            for (let j = 1; j <= k && (h || l); j++) {
                if (cs[i - j].high >= cs[i].high || cs[i + j].high > cs[i].high) h = false;
                if (cs[i - j].low <= cs[i].low || cs[i + j].low < cs[i].low) l = false;
            }
            if (h) hi.push(i); if (l) lo.push(i);
        }
        return { hi, lo };
    }
    function rangeStats(cs, endIdx, L) {
        const start = Math.max(0, endIdx - L + 1); let rh = -Infinity, rl = Infinity, ih = -1, il = -1;
        for (let i = start; i <= endIdx; i++) { if (cs[i].high > rh) { rh = cs[i].high; ih = i; } if (cs[i].low < rl) { rl = cs[i].low; il = i; } }
        return { start, rh, rl, ih, il, L: endIdx - start + 1 };
    }
    const lookN = (gn) => cfg.look === 'view' ? gn : Math.max(5, parseInt(cfg.look, 10) || 50);
    function pickSwing(cs, list, endIdx, k, up, ext, start) {
        const tol = Math.max(Math.abs(ext.val) * 1e-6, ext.near || 0);
        for (let j = list.length - 1; j >= 0; j--) {
            const i = list[j]; if (i > endIdx - k) continue;
            if (cfg.distinct && i < start) continue;
            if (cfg.distinct && (i === ext.idx || Math.abs((up ? cs[i].high : cs[i].low) - ext.val) <= tol)) continue;
            return i;
        }
        return -1;
    }
    function label(ctx, g, text, x, y, col, align) {
        const top = g.padTop + 10, bot = g.padTop + g.priceH - 3; let yy = y, arrow = '';
        if (y < g.padTop) { yy = top; arrow = '↑ '; } else if (y > g.padTop + g.priceH) { yy = bot; arrow = '↓ '; }
        const LB = g._lbl || (g._lbl = []); let tries = 0;
        while (tries < 4 && LB.some(o => o.a === align && Math.abs(o.y - yy) < 13)) { yy += 13; tries++; }
        LB.push({ a: align, y: yy });
        ctx.font = 'bold 10px JetBrains Mono, monospace'; ctx.textAlign = align; ctx.fillStyle = col; ctx.fillText(arrow + text, x, yy - 4);
    }
    function drawSR(ctx, g) {
        const cs = state.candles, n = cs.length; if (!n || !g) return;
        const dec = state.asset.decimals, plotR = g.width - g.padRight, light = state.chartTheme === 'light';
        const endIdx = Math.min(n - 1, g.viewStart + g.n - 1), py = g.priceToY;
        const inPane = (y) => y >= g.padTop - 1 && y <= g.padTop + g.priceH + 1;
        const R = rangeStats(cs, endIdx, lookN(g.n));
        g._lbl = [];
        ctx.save(); ctx.beginPath(); ctx.rect(g.padLeft, g.padTop, g.plotW, g.priceH); ctx.clip();
        g._sr = null;
        if (state.overlays.range && isFinite(R.rh) && R.rh > R.rl) {
            const x0 = Math.max(g.padLeft, Math.min(plotR, gpX(g, R.start))), yh = py(R.rh), yl = py(R.rl), ye = py((R.rh + R.rl) / 2), col = light ? '#475569' : '#cbd5e1';
            const top = Math.max(g.padTop, Math.min(yh, yl)), bot = Math.min(g.padTop + g.priceH, Math.max(yh, yl));
            ctx.fillStyle = light ? 'rgba(71,85,105,0.07)' : 'rgba(148,163,184,0.07)'; ctx.fillRect(x0, top, plotR - x0, Math.max(0, bot - top));
            ctx.lineWidth = 1.2; ctx.strokeStyle = col; ctx.setLineDash([7, 4]);
            [yh, yl].forEach(y => { if (inPane(y)) { ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(plotR, y); ctx.stroke(); } });
            if (cfg.eq && inPane(ye)) { ctx.setLineDash([2, 4]); ctx.strokeStyle = light ? 'rgba(71,85,105,0.7)' : 'rgba(203,213,225,0.55)'; ctx.beginPath(); ctx.moveTo(x0, ye); ctx.lineTo(plotR, ye); ctx.stroke(); }
            ctx.setLineDash([]);
            label(ctx, g, `Range High ${R.rh.toFixed(dec)}`, plotR - 6, yh, col, 'right');
            label(ctx, g, `Range Low ${R.rl.toFixed(dec)}`, plotR - 6, yl + 14, col, 'right');
            if (cfg.eq && inPane(ye)) label(ctx, g, `EQ ${((R.rh + R.rl) / 2).toFixed(dec)}`, plotR - 6, ye, light ? '#64748b' : '#94a3b8', 'right');
            g._sr = { rh: R.rh, rl: R.rl, L: R.L };
        }
        g._sw = null;
        if (state.overlays.swing) {
            const k0 = Math.max(2, Math.min(20, parseInt(cfg.k, 10) || 5)), vs = g.viewStart, pv = pivots(cs, k0);
            let lastH = -1, lastL = -1, kH = k0, kL = k0;
            for (let kk = k0; kk >= 2 && lastH < 0; kk--) { const p2 = kk === k0 ? pv : pivots(cs, kk); lastH = pickSwing(cs, p2.hi, endIdx, kk, true, { idx: R.ih, val: R.rh, near: (R.rh - R.rl) * 0.05 }, R.start); kH = kk; }
            for (let kk = k0; kk >= 2 && lastL < 0; kk--) { const p2 = kk === k0 ? pv : pivots(cs, kk); lastL = pickSwing(cs, p2.lo, endIdx, kk, false, { idx: R.il, val: R.rl, near: (R.rh - R.rl) * 0.05 }, R.start); kL = kk; }
            const k = k0;
            const cH = light ? '#be185d' : '#f472b6', cL = light ? '#0f766e' : '#2dd4bf';
            const mark = (i, up, col) => {
                if (i < vs || i > endIdx) return;
                const x = gpX(g, i), y = py(up ? cs[i].high : cs[i].low) + (up ? -7 : 7);
                ctx.fillStyle = col; ctx.beginPath();
                if (up) { ctx.moveTo(x, y + 5); ctx.lineTo(x - 5, y - 3); ctx.lineTo(x + 5, y - 3); } else { ctx.moveTo(x, y - 5); ctx.lineTo(x - 5, y + 3); ctx.lineTo(x + 5, y + 3); }
                ctx.closePath(); ctx.fill();
            };
            if (cfg.all) { pv.hi.filter(i => i <= endIdx - k).forEach(i => mark(i, true, cH)); pv.lo.filter(i => i <= endIdx - k).forEach(i => mark(i, false, cL)); }
            else { if (lastH >= 0) mark(lastH, true, cH); if (lastL >= 0) mark(lastL, false, cL); }
            const level = (i, up, col, name) => {
                if (i < 0) return; const p = up ? cs[i].high : cs[i].low, y = py(p), x0 = Math.max(g.padLeft, Math.min(plotR, gpX(g, i)));
                if (inPane(y)) { ctx.strokeStyle = col; ctx.lineWidth = 1.4; ctx.setLineDash([3, 3]); ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(plotR, y); ctx.stroke(); ctx.setLineDash([]); }
                const right = x0 + 6 > plotR - 120;
                label(ctx, g, `${name} ${p.toFixed(dec)}`, right ? plotR - 6 : Math.max(x0 + 6, g.padLeft + 52), up ? y : y + 14, col, right ? 'right' : 'left');
            };
            level(lastH, true, cH, 'Swing High' + (kH < k0 ? ' (k' + kH + ')' : '')); level(lastL, false, cL, 'Swing Low' + (kL < k0 ? ' (k' + kL + ')' : ''));
            if (cfg.distinct && (lastH < 0 || lastL < 0)) g._swNote = (lastH < 0 ? 'walang hiwalay na Swing High' : '') + (lastH < 0 && lastL < 0 ? ' at ' : '') + (lastL < 0 ? 'walang hiwalay na Swing Low' : '') + ' sa loob ng range (malinaw na trend; ang extreme mismo ang swing).'; else g._swNote = null;
            g._sw = { hi: lastH >= 0 ? cs[lastH].high : null, lo: lastL >= 0 ? cs[lastL].low : null, k };
        }
        ctx.restore();
        if (g._swNote && state.overlays.swing) { ctx.font = '10px JetBrains Mono, monospace'; ctx.textAlign = 'left'; ctx.fillStyle = light ? '#64748b' : '#64748b'; ctx.fillText('Swing: ' + g._swNote, g.padLeft + 44, 110); }
        if (g._sr) {
            const last = cs[n - 1], pos = (last.close - g._sr.rl) / (g._sr.rh - g._sr.rl) * 100;
            ctx.font = '10px JetBrains Mono, monospace'; ctx.textAlign = 'left'; ctx.fillStyle = light ? '#475569' : '#94a3b8';
            ctx.fillText(`Range ${g._sr.L} bar · presyo ${Math.max(0, Math.min(100, pos)).toFixed(0)}% ng range · ${pos >= 50 ? 'Premium (itaas ng EQ)' : 'Discount (ibaba ng EQ)'}`, g.padLeft + 44, 96);
        }
    }
    const orig = window.drawChartExtras;
    window.drawChartExtras = function (ctx, g) { orig(ctx, g); try { drawSR(ctx, g); } catch (e) { console.warn('Swing/Range', e); } };


    // ---------- konteksto ng estruktura (ginagamit ng verdict, checklist at Groq) ----------
    window.srContext = function () {
        const cs = state.candles, n = cs.length; if (n < 30) return null;
        const last = cs[n - 1], price = last.close, L = lookN(state.chartBars || 60);
        const Rp = rangeStats(cs, n - 2, L), R = rangeStats(cs, n - 1, L), h = R.rh - R.rl; if (!(h > 0)) return null;
        const thr = Math.max(1, Math.min(40, +cfg.thr || 10)) / 100 * h, k0 = Math.max(2, Math.min(20, parseInt(cfg.k, 10) || 5));
        let hi = -1, lo = -1;
        for (let kk = k0; kk >= 2 && hi < 0; kk--) hi = pickSwing(cs, pivots(cs, kk).hi, n - 1, kk, true, { idx: R.ih, val: R.rh, near: h * 0.05 }, R.start);
        for (let kk = k0; kk >= 2 && lo < 0; kk--) lo = pickSwing(cs, pivots(cs, kk).lo, n - 1, kk, false, { idx: R.il, val: R.rl, near: h * 0.05 }, R.start);
        const pos = (price - R.rl) / h * 100, dH = Rp.rh - price, dL = price - Rp.rl;
        return { price, rh: R.rh, rl: R.rl, eq: (R.rh + R.rl) / 2, pos, zone: pos >= 50 ? 'premium' : 'discount', bars: R.L,
            nearHigh: dH >= 0 && dH <= thr, nearLow: dL >= 0 && dL <= thr, brokeHigh: price > Rp.rh, brokeLow: price < Rp.rl,
            swingHigh: hi >= 0 ? cs[hi].high : null, swingLow: lo >= 0 ? cs[lo].low : null,
            aboveSwingHigh: hi >= 0 && price > cs[hi].high, belowSwingLow: lo >= 0 && price < cs[lo].low };
    };

    // ---------- ALERTS ----------
    const AL = {};
    function fire(key, title, msg, minGap) {
        const a = AL[key] = AL[key] || { on: false, t: 0 };
        if (a.on || Date.now() - a.t < (minGap || 60000)) return;
        a.on = true; a.t = Date.now();
        try { showRiskAlert('warning', title, msg); } catch (e) { console.warn(title, msg); }
    }
    function rearm(key) { if (AL[key]) AL[key].on = false; }
    function check() {
        if (!cfg.alert && !cfg.brk) return;
        const cs = state.candles, n = cs.length; if (n < 30) return;
        const L = cfg.look === 'view' ? (state.chartBars || 60) : lookN(0), endPrev = n - 2;
        const R = rangeStats(cs, endPrev, L), last = cs[n - 1], p = last.close, h = R.rh - R.rl; if (!(h > 0)) return;
        const dec = state.asset.decimals, sym = state.asset.symbol + ' ' + state.timeframe, thr = Math.max(1, Math.min(40, +cfg.thr || 10)) / 100 * h;
        const kH = sym + '|RH', kL = sym + '|RL', bH = sym + '|BH', bL = sym + '|BL';
        // malapit sa range high / low (hysteresis: i-re-arm kapag lumayo ng 1.5x)
        const dH = R.rh - p, dL = p - R.rl;
        if (cfg.alert) {
            if (dH >= 0 && dH <= thr) fire(kH, `Malapit sa Range High — ${sym}`, `Presyo ${p.toFixed(dec)} ay ${dH.toFixed(dec)} (${(dH / h * 100).toFixed(0)}% ng range) na lang sa Range High ${R.rh.toFixed(dec)}. Posibleng reaksyon o breakout.`);
            else if (dH > thr * 1.5 || dH < 0) rearm(kH);
            if (dL >= 0 && dL <= thr) fire(kL, `Malapit sa Range Low — ${sym}`, `Presyo ${p.toFixed(dec)} ay ${dL.toFixed(dec)} (${(dL / h * 100).toFixed(0)}% ng range) na lang sa Range Low ${R.rl.toFixed(dec)}. Posibleng reaksyon o breakdown.`);
            else if (dL > thr * 1.5 || dL < 0) rearm(kL);
        }
        if (cfg.brk) {
            if (p > R.rh) fire(bH, `Breakout sa Range High — ${sym}`, `Lumampas ang presyo (${p.toFixed(dec)}) sa Range High ${R.rh.toFixed(dec)}. Hintayin ang close at retest bago magdesisyon.`, 120000);
            else if (p < R.rh - thr * 0.5) rearm(bH);
            if (p < R.rl) fire(bL, `Breakdown sa Range Low — ${sym}`, `Bumaba ang presyo (${p.toFixed(dec)}) sa ilalim ng Range Low ${R.rl.toFixed(dec)}. Hintayin ang close at retest bago magdesisyon.`, 120000);
            else if (p > R.rl + thr * 0.5) rearm(bL);
        }
    }
    window.srCheckAlerts = check;
    setInterval(() => { try { check(); } catch (e) {} }, 1000);

    // ---------- settings popover ----------
    const pop = document.createElement('div');
    pop.id = 'sr-pop';
    pop.style.cssText = 'display:none;position:fixed;z-index:10002;width:270px;max-height:90vh;overflow-y:auto;background:#0b0f19;border:1px solid #2a3447;border-radius:12px;padding:10px;color:#e2e8f0;font:12px ui-monospace,monospace;box-shadow:0 12px 30px rgba(0,0,0,.6)';
    const inS = 'background:#080b13;border:1px solid #1f2937;border-radius:6px;color:#fff;padding:2px 4px';
    pop.innerHTML = `<div style="font-weight:700;margin-bottom:6px">Swing at Range</div>
        <label style="display:flex;gap:6px;align-items:center;margin-bottom:4px"><input type="checkbox" id="sr-swing"> Swing High / Low</label>
        <div style="display:flex;gap:6px;align-items:center;margin:0 0 4px 20px;color:#94a3b8">Lakas (bar/gilid) <input id="sr-k" type="number" min="2" max="20" style="width:48px;${inS}"></div>
        <label style="display:flex;gap:6px;align-items:center;margin:0 0 4px 20px;color:#94a3b8"><input type="checkbox" id="sr-distinct"> Iwasan ang kapareho ng Range</label>
        <label style="display:flex;gap:6px;align-items:center;margin:0 0 8px 20px;color:#94a3b8"><input type="checkbox" id="sr-all"> Ipakita ang lahat ng pivot</label>
        <label style="display:flex;gap:6px;align-items:center;margin-bottom:4px"><input type="checkbox" id="sr-range"> Range High / Low</label>
        <div style="display:flex;gap:6px;align-items:center;margin:0 0 4px 20px;color:#94a3b8">Lookback <select id="sr-look" style="${inS}"><option>20</option><option>30</option><option>50</option><option>100</option><option>200</option><option value="view">Nakikitang bar</option></select></div>
        <label style="display:flex;gap:6px;align-items:center;margin:0 0 8px 20px;color:#94a3b8"><input type="checkbox" id="sr-eq"> Equilibrium (50%)</label>
        <div style="font-weight:700;margin:4px 0">Alerts</div>
        <label style="display:flex;gap:6px;align-items:center;margin-bottom:4px"><input type="checkbox" id="sr-alert"> Kapag lumapit sa Range High/Low</label>
        <div style="display:flex;gap:6px;align-items:center;margin:0 0 4px 20px;color:#94a3b8">Layo (% ng range) <input id="sr-thr" type="number" min="1" max="40" style="width:52px;${inS}"></div>
        <label style="display:flex;gap:6px;align-items:center;margin-bottom:6px"><input type="checkbox" id="sr-brk"> Kapag nag-breakout / breakdown</label>
        <button id="sr-test" style="padding:4px 8px;border-radius:6px;background:#111827;border:1px solid #2a3447;color:#cbd5e1;font-size:11px">Subukan ang alert</button>
        <p style="margin:8px 0 0;font-size:10px;color:#64748b;line-height:1.5">Gumagana lang ang alert habang bukas ang tab at ang asset ang nasa chart. Napupunta rin sa Telegram kung naka-set up na. Hindi ito signal; desisyon mo pa rin ang trade.</p>`;
    document.body.appendChild(pop);
    const $ = (id) => pop.querySelector('#' + id);
    function sync() { $('sr-swing').checked = !!state.overlays.swing; $('sr-range').checked = !!state.overlays.range; $('sr-eq').checked = !!cfg.eq; $('sr-all').checked = !!cfg.all; $('sr-distinct').checked = !!cfg.distinct; $('sr-k').value = cfg.k; $('sr-look').value = cfg.look; $('sr-alert').checked = !!cfg.alert; $('sr-brk').checked = !!cfg.brk; $('sr-thr').value = cfg.thr; }
    function read() {
        state.overlays.swing = $('sr-swing').checked; state.overlays.range = $('sr-range').checked; cfg.eq = $('sr-eq').checked; cfg.all = $('sr-all').checked; cfg.distinct = $('sr-distinct').checked;
        const k = parseInt($('sr-k').value, 10); if (isFinite(k)) cfg.k = Math.max(2, Math.min(20, k)); cfg.look = $('sr-look').value;
        cfg.alert = $('sr-alert').checked; cfg.brk = $('sr-brk').checked; const t = parseFloat($('sr-thr').value); if (isFinite(t)) cfg.thr = Math.max(1, Math.min(40, t));
        save(); drawChart();
    }
    pop.addEventListener('input', read); pop.addEventListener('change', read);
    $('sr-test').onclick = () => { try { showRiskAlert('warning', 'Subok na alert — Range', 'Ganito lalabas ang alert kapag lumapit ang presyo sa Range High o Range Low.'); } catch (e) { alert('Subok na alert'); } };
    document.addEventListener('click', (e) => { if (pop.style.display !== 'none' && !pop.contains(e.target) && e.target.id !== 'sr-btn') pop.style.display = 'none'; });
    function addBtn() {
        if (document.getElementById('sr-btn')) return;
        const b = document.createElement('button'); b.id = 'sr-btn'; b.className = 'gp-b'; b.textContent = '≋'; b.title = 'Swing High/Low, Range High/Low at alerts';
        b.onclick = (e) => { e.stopPropagation(); if (pop.style.display === 'block') { pop.style.display = 'none'; return; } sync(); const r = b.getBoundingClientRect(); pop.style.left = Math.max(8, Math.min(innerWidth - 282, r.right + 8)) + 'px'; pop.style.top = Math.max(8, Math.min(innerHeight - 440, r.top - 20)) + 'px'; pop.style.display = 'block'; };
        const tb = document.getElementById('gp-toolbar');
        if (tb) tb.appendChild(b); else { b.style.cssText = 'position:absolute;left:8px;top:136px;z-index:20;width:28px;height:26px;color:#94a3b8'; const c = document.getElementById('chart-container'); if (c) c.appendChild(b); }
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', addBtn); else addBtn();
    try { drawChart(); } catch (e) {}
})();
