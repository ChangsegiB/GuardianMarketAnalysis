/* GuardianMarketAnalysis - swing-range.js
   Idinadagdag sa chart: Swing High / Swing Low (pivot) at Range High / Range Low (may equilibrium 50%).
   Idagdag bago ang </body>, pagkatapos ng chart-settings.js:  <script src="swing-range.js"></script> */
(function () {
    if (typeof drawChartExtras !== 'function' || typeof gpX !== 'function') { console.warn('Swing/Range: kailangan muna ang Chart Pro sa index.html'); return; }
    const KEY = 'sr_cfg';
    const DEF = { swing: true, range: true, eq: true, all: false, k: 5, look: '50' };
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
    function label(ctx, g, text, x, y, col, align, light) {
        const top = g.padTop + 10, bot = g.padTop + g.priceH - 3; let yy = y, arrow = '';
        if (y < g.padTop) { yy = top; arrow = '↑ '; } else if (y > g.padTop + g.priceH) { yy = bot; arrow = '↓ '; }
        ctx.font = 'bold 10px JetBrains Mono, monospace'; ctx.textAlign = align; ctx.fillStyle = col;
        ctx.fillText(arrow + text, x, yy - 4);
    }
    function drawSR(ctx, g) {
        const cs = state.candles, n = cs.length; if (!n || !g) return;
        const dec = state.asset.decimals, plotR = g.width - g.padRight, light = state.chartTheme === 'light';
        const endIdx = Math.min(n - 1, g.viewStart + g.n - 1), py = g.priceToY;
        const inPane = (y) => y >= g.padTop - 1 && y <= g.padTop + g.priceH + 1;
        ctx.save(); ctx.beginPath(); ctx.rect(g.padLeft, g.padTop, g.plotW, g.priceH); ctx.clip();

        if (state.overlays.range) {
            const L = cfg.look === 'view' ? g.n : Math.max(5, parseInt(cfg.look, 10) || 50), start = Math.max(0, endIdx - L + 1);
            let rh = -Infinity, rl = Infinity;
            for (let i = start; i <= endIdx; i++) { if (cs[i].high > rh) rh = cs[i].high; if (cs[i].low < rl) rl = cs[i].low; }
            if (isFinite(rh) && rh > rl) {
                const x0 = Math.max(g.padLeft, Math.min(plotR, gpX(g, start))), yh = py(rh), yl = py(rl), ye = py((rh + rl) / 2);
                const col = light ? '#475569' : '#cbd5e1';
                const top = Math.max(g.padTop, Math.min(yh, yl)), bot = Math.min(g.padTop + g.priceH, Math.max(yh, yl));
                ctx.fillStyle = light ? 'rgba(71,85,105,0.07)' : 'rgba(148,163,184,0.07)'; ctx.fillRect(x0, top, plotR - x0, Math.max(0, bot - top));
                ctx.lineWidth = 1.2; ctx.strokeStyle = col; ctx.setLineDash([7, 4]);
                [yh, yl].forEach(y => { if (inPane(y)) { ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(plotR, y); ctx.stroke(); } });
                if (cfg.eq && inPane(ye)) { ctx.setLineDash([2, 4]); ctx.strokeStyle = light ? 'rgba(71,85,105,0.7)' : 'rgba(203,213,225,0.55)'; ctx.beginPath(); ctx.moveTo(x0, ye); ctx.lineTo(plotR, ye); ctx.stroke(); }
                ctx.setLineDash([]);
                label(ctx, g, `Range High ${rh.toFixed(dec)}`, plotR - 6, yh, col, 'right', light);
                label(ctx, g, `Range Low ${rl.toFixed(dec)}`, plotR - 6, yl + 14, col, 'right', light);
                if (cfg.eq && inPane(ye)) label(ctx, g, `EQ ${((rh + rl) / 2).toFixed(dec)}`, plotR - 6, ye, light ? '#64748b' : '#94a3b8', 'right', light);
                g._sr = { rh, rl, L: endIdx - start + 1 };
            }
        }

        if (state.overlays.swing) {
            const k = Math.max(2, Math.min(20, parseInt(cfg.k, 10) || 5)), pv = pivots(cs, k), vs = g.viewStart;
            const okH = pv.hi.filter(i => i <= endIdx - k), okL = pv.lo.filter(i => i <= endIdx - k);
            const lastH = okH.length ? okH[okH.length - 1] : -1, lastL = okL.length ? okL[okL.length - 1] : -1;
            const cH = light ? '#be185d' : '#f472b6', cL = light ? '#0f766e' : '#2dd4bf';
            const mark = (i, up, col) => {
                if (i < vs || i > endIdx) return;
                const x = gpX(g, i), y = py(up ? cs[i].high : cs[i].low) + (up ? -7 : 7);
                ctx.fillStyle = col; ctx.beginPath();
                if (up) { ctx.moveTo(x, y + 5); ctx.lineTo(x - 5, y - 3); ctx.lineTo(x + 5, y - 3); } else { ctx.moveTo(x, y - 5); ctx.lineTo(x - 5, y + 3); ctx.lineTo(x + 5, y + 3); }
                ctx.closePath(); ctx.fill();
            };
            (cfg.all ? okH : (lastH >= 0 ? [lastH] : [])).forEach(i => mark(i, true, cH));
            (cfg.all ? okL : (lastL >= 0 ? [lastL] : [])).forEach(i => mark(i, false, cL));
            const level = (i, up, col, name) => {
                if (i < 0) return; const p = up ? cs[i].high : cs[i].low, y = py(p), x0 = Math.max(g.padLeft, Math.min(plotR, gpX(g, i)));
                if (inPane(y)) { ctx.strokeStyle = col; ctx.lineWidth = 1.4; ctx.setLineDash([3, 3]); ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(plotR, y); ctx.stroke(); ctx.setLineDash([]); }
                label(ctx, g, `${name} ${p.toFixed(dec)}`, x0 + 6 > plotR - 120 ? plotR - 6 : Math.max(x0 + 6, g.padLeft + 52), up ? y : y + 14, col, x0 + 6 > plotR - 120 ? 'right' : 'left', light);
            };
            level(lastH, true, cH, 'Swing High'); level(lastL, false, cL, 'Swing Low');
            g._sw = { hi: lastH >= 0 ? cs[lastH].high : null, lo: lastL >= 0 ? cs[lastL].low : null, k };
        }
        ctx.restore();

        if (g._sr) {
            const last = cs[n - 1], pos = (last.close - g._sr.rl) / (g._sr.rh - g._sr.rl) * 100;
            ctx.font = '10px JetBrains Mono, monospace'; ctx.textAlign = 'left'; ctx.fillStyle = light ? '#475569' : '#94a3b8';
            ctx.fillText(`Range ${g._sr.L} bar · presyo ${Math.max(0, Math.min(100, pos)).toFixed(0)}% ng range · ${pos >= 50 ? 'Premium (itaas ng EQ)' : 'Discount (ibaba ng EQ)'}`, g.padLeft + 44, 96);
        }
    }
    const orig = window.drawChartExtras;
    window.drawChartExtras = function (ctx, g) { orig(ctx, g); try { drawSR(ctx, g); } catch (e) { console.warn('Swing/Range', e); } };

    // ---- settings popover ----
    const pop = document.createElement('div');
    pop.id = 'sr-pop';
    pop.style.cssText = 'display:none;position:fixed;z-index:10002;width:250px;background:#0b0f19;border:1px solid #2a3447;border-radius:12px;padding:10px;color:#e2e8f0;font:12px ui-monospace,monospace;box-shadow:0 12px 30px rgba(0,0,0,.6)';
    pop.innerHTML = `<div style="font-weight:700;margin-bottom:6px">Swing at Range</div>
        <label style="display:flex;gap:6px;align-items:center;margin-bottom:4px"><input type="checkbox" id="sr-swing"> Swing High / Low</label>
        <div style="display:flex;gap:6px;align-items:center;margin:0 0 4px 20px;color:#94a3b8">Lakas (bar sa bawat gilid) <input id="sr-k" type="number" min="2" max="20" style="width:48px;background:#080b13;border:1px solid #1f2937;border-radius:6px;color:#fff;padding:2px 4px"></div>
        <label style="display:flex;gap:6px;align-items:center;margin:0 0 8px 20px;color:#94a3b8"><input type="checkbox" id="sr-all"> Ipakita ang lahat ng pivot</label>
        <label style="display:flex;gap:6px;align-items:center;margin-bottom:4px"><input type="checkbox" id="sr-range"> Range High / Low</label>
        <div style="display:flex;gap:6px;align-items:center;margin:0 0 4px 20px;color:#94a3b8">Lookback <select id="sr-look" style="background:#080b13;border:1px solid #1f2937;border-radius:6px;color:#fff;padding:2px 4px"><option>20</option><option>30</option><option>50</option><option>100</option><option>200</option><option value="view">Nakikitang bar</option></select></div>
        <label style="display:flex;gap:6px;align-items:center;margin-left:20px;color:#94a3b8"><input type="checkbox" id="sr-eq"> Equilibrium (50%)</label>
        <p style="margin:8px 0 0;font-size:10px;color:#64748b;line-height:1.5">Ang swing ay kumpirmado lang pagkatapos ng ilang bar sa kanan, kaya hindi ito agad lumalabas sa pinakabagong bar.</p>`;
    document.body.appendChild(pop);
    const $ = (id) => pop.querySelector('#' + id);
    function sync() { $('sr-swing').checked = !!state.overlays.swing; $('sr-range').checked = !!state.overlays.range; $('sr-eq').checked = !!cfg.eq; $('sr-all').checked = !!cfg.all; $('sr-k').value = cfg.k; $('sr-look').value = cfg.look; }
    function read() { state.overlays.swing = $('sr-swing').checked; state.overlays.range = $('sr-range').checked; cfg.eq = $('sr-eq').checked; cfg.all = $('sr-all').checked; const k = parseInt($('sr-k').value, 10); if (isFinite(k)) cfg.k = Math.max(2, Math.min(20, k)); cfg.look = $('sr-look').value; save(); drawChart(); }
    pop.addEventListener('input', read); pop.addEventListener('change', read);
    document.addEventListener('click', (e) => { if (pop.style.display !== 'none' && !pop.contains(e.target) && !(e.target.id === 'sr-btn')) pop.style.display = 'none'; });

    function addBtn() {
        if (document.getElementById('sr-btn')) return;
        const b = document.createElement('button'); b.id = 'sr-btn'; b.className = 'gp-b'; b.textContent = '≋'; b.title = 'Swing High/Low at Range High/Low';
        b.onclick = (e) => { e.stopPropagation(); if (pop.style.display === 'block') { pop.style.display = 'none'; return; } sync(); const r = b.getBoundingClientRect(); pop.style.left = Math.min(innerWidth - 262, r.right + 8) + 'px'; pop.style.top = Math.max(8, Math.min(innerHeight - 250, r.top - 20)) + 'px'; pop.style.display = 'block'; };
        const tb = document.getElementById('gp-toolbar');
        if (tb) tb.appendChild(b); else { b.style.cssText = 'position:absolute;left:8px;top:136px;z-index:20;width:28px;height:26px;color:#94a3b8'; const c = document.getElementById('chart-container'); if (c) c.appendChild(b); }
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', addBtn); else addBtn();
    try { drawChart(); } catch (e) {}
})();
