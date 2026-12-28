/* GuardianMarketAnalysis - orders-fix.js
   Ayos para sa Tools > Pending orders: mas mabilis at mas maaasahang pagpuno (nakikita ang wick sa pagitan ng tick),
   live status kung bakit hindi pa napupuno, at button na "Isagawa ngayon (market)" para sa agarang BUY/SELL.
   Idagdag bago ang </body>, pagkatapos ng account-5m.js:  <script src="orders-fix.js"></script> */
(function () {
    if (typeof gzOrdPoll !== 'function' || typeof gzOrders === 'undefined' || typeof gzRenderOrders !== 'function') { console.warn('Orders Fix: kailangan muna ang Tools > Pending orders sa index.html'); return; }

    function track(o, last) { if (o.cBar === undefined) { o.cBar = last.time; o.hi0 = last.high; o.lo0 = last.low; } }
    function reached(o, last) {
        const p = last.close; let hi = p, lo = p;
        if (last.time === o.cBar) { if (last.high > o.hi0) hi = last.high; if (last.low < o.lo0) lo = last.low; }
        else { hi = Math.max(last.high, p); lo = Math.min(last.low, p); }
        return o.side === 'BUY' ? (o.type === 'LIMIT' ? lo <= o.entry : hi >= o.entry) : (o.type === 'LIMIT' ? hi >= o.entry : lo <= o.entry);
    }
    function openFill(o, fp, tag) {
        const shift = fp - o.entry;
        const t = { id: tradeSeq++, symbol: o.symbol, category: o.category, side: o.side, entry: fp, sl: o.sl + shift, tp1: o.tp1 + shift, tp2: o.tp2 + shift, lots: o.lots, sl0: o.sl + shift,
            ctx: (typeof gjCaptureContext === 'function') ? gjCaptureContext(o.side) : null, barIndex: state.candles.length - 1, exit: null, reason: null, tp1Hit: false, closed: false, time: new Date().toISOString() };
        t.ctx = t.ctx || { tags: [] }; t.ctx.tags = (t.ctx.tags || []).filter(g => g !== 'MANUAL'); t.ctx.tags.push(tag);
        if (!/LIVE|CACHED/.test(String(state.liveFeedSource || ''))) t.ctx.tags.push('SIM_FEED');
        state.trades.push(t); saveTradeHistory(); renderTradeBlotter(); drawChart();
        try { showRiskAlert('success', `Napuno ang order — ${o.symbol}`, `${o.side} ${o.type} #${t.id} sa ${fp.toFixed(o.decimals)}.`); } catch (e) {}
        return t;
    }
    function blocksFor(side) { try { const ev = gtEvaluate(side); return (ev && ev.blocks) || []; } catch (e) { return []; } }

    window.gzOrdPoll = function () {
        if (!gzOrders.length || !state.candles.length) return;
        const last = state.candles[state.candles.length - 1], price = last.close;
        [...gzOrders].forEach(o => {
            if (o.symbol !== state.asset.symbol) return;
            track(o, last);
            const done = (status, note) => { gzOrders = gzOrders.filter(x => x.id !== o.id); gzHist.push({ ...o, status, note, at: Date.now() }); gzSaveOrders(); if (gzOpenFlag && gzTab === 'orders') gzRender(); };
            if (o.expiresAt && Date.now() > o.expiresAt) return done('NAG-EXPIRE');
            if (!reached(o, last)) return;
            const blocks = blocksFor(o.side);
            if (blocks.length) { try { showRiskAlert('warning', `Hindi napuno ang order — ${o.symbol}`, `${o.side} ${o.type} ay na-trigger pero hinarang ng risk rules: ${blocks[0]}`, true); } catch (e) {} return done('HINARANG', blocks[0]); }
            let fp = o.entry;
            if (o.type === 'STOP') fp = o.side === 'BUY' ? (price >= o.entry ? price : o.entry) : (price <= o.entry ? price : o.entry);
            const t = openFill(o, fp, 'PENDING_ORDER');
            done('NAPUNO', 'Trade #' + t.id);
        });
    };

    window.gzOrdNow = function () {
        const msg = document.getElementById('gz-o-msg'), g = (id) => parseFloat(document.getElementById(id).value);
        const bad = (t) => { msg.className = 'text-[12px] text-rose-300 mt-2'; msg.textContent = '❌ ' + t; };
        const last = state.candles[state.candles.length - 1]; if (!last) return bad('Walang kasalukuyang presyo.');
        const side = document.getElementById('gz-o-side').value, sl = g('gz-o-sl'), tp1 = g('gz-o-tp1'), tp2 = g('gz-o-tp2'), p = last.close;
        const lots = g('gz-o-lots') || currentLotSize();
        if (![sl, tp1, tp2].every(isFinite)) return bad('Ilagay ang SL, TP1 at TP2 (o pindutin ang Auto SL/TP).');
        if (side === 'BUY' && !(sl < p && p < tp1 && tp1 < tp2)) return bad('Para sa BUY ngayon: SL < presyo ngayon < TP1 < TP2.');
        if (side === 'SELL' && !(sl > p && p > tp1 && tp1 > tp2)) return bad('Para sa SELL ngayon: SL > presyo ngayon > TP1 > TP2.');
        const blocks = blocksFor(side); if (blocks.length) return bad('Hinarang ng risk rules: ' + blocks[0]);
        const o = { symbol: state.asset.symbol, category: state.asset.category, decimals: state.asset.decimals, side, type: 'MARKET', entry: p, sl, tp1, tp2, lots };
        const t = openFill(o, p, 'ORDER_PANEL');
        gzHist.push({ ...o, id: 'o' + Date.now(), status: 'NAPUNO', note: 'Market · Trade #' + t.id, at: Date.now() }); gzSaveOrders(); gzRender();
        const m2 = document.getElementById('gz-o-msg'); if (m2) { m2.className = 'text-[12px] text-emerald-300 mt-2'; m2.textContent = `✅ Bukas na ang ${side} #${t.id} sa ${p.toFixed(state.asset.decimals)}.`; }
    };

    const origRender = window.gzRenderOrders;
    window.gzRenderOrders = function () {
        let h = origRender();
        h = h.replace('Ilagay ang order</button>', 'Ilagay ang order</button><button onclick="gzOrdNow()" class="px-3 py-1.5 rounded-lg text-[11px] font-bold text-emerald-100 bg-emerald-600/40 border border-emerald-500/50" title="Magbukas agad ng trade sa presyo ngayon, gamit ang SL/TP sa form">⚡ Isagawa ngayon (market)</button>');
        h = h.replace('<div class="text-xs font-bold text-white mb-1">Nakapila (', '<div id="of-status" class="mb-3 p-2 rounded-lg bg-[#111827] border border-[#1f2937] text-[11px] leading-relaxed"></div><div class="text-xs font-bold text-white mb-1">Nakapila (');
        return h;
    };
    function status() {
        const box = document.getElementById('of-status'); if (!box) return;
        const last = state.candles[state.candles.length - 1], feed = String(state.liveFeedSource || '');
        const mine = gzOrders.filter(o => o.symbol === state.asset.symbol);
        const tick = (typeof gfLastTick !== 'undefined') ? gfLastTick[state.asset.symbol] : null, age = tick ? Math.round((Date.now() - tick) / 1000) : null;
        let h = `<div><b style="color:#e2e8f0">Presyo ngayon:</b> ${last ? last.close.toFixed(state.asset.decimals) : '—'} · <b style="color:#e2e8f0">Feed:</b> ${feed || '—'}${age !== null ? ` · huling tick ${age}s ang nakalipas` : ''}</div>`;
        if (!/LIVE/.test(feed)) h += '<div style="color:#fbbf24">⚠ Hindi live ang feed, kaya mabagal o hindi gumagalaw ang presyo at hindi mapupuno ang order hangga’t walang bagong presyo.</div>';
        else if (age !== null && age > 30) h += `<div style="color:#fbbf24">⚠ Walang bagong tick sa loob ng ${age}s (maaaring sarado ang market o mabagal ang source).</div>`;
        mine.forEach(o => {
            const d = last ? (o.entry - last.close) / last.close * 100 : null, bl = blocksFor(o.side);
            h += `<div style="margin-top:3px">• <b style="color:${o.side === 'BUY' ? '#6ee7b7' : '#fda4af'}">${o.side} ${o.type}</b> @ ${o.entry.toFixed(o.decimals)}: mapupuno kapag ${o.side === 'BUY' ? (o.type === 'LIMIT' ? 'bumaba' : 'tumaas') : (o.type === 'LIMIT' ? 'tumaas' : 'bumaba')} ang presyo sa antas na ito${d !== null ? ` (${d >= 0 ? '+' : ''}${d.toFixed(3)}% ang layo)` : ''}.${bl.length ? ` <span style="color:#fda4af">⛔ Hahadlangan ito ngayon: ${bl[0]}</span>` : ''}</div>`;
        });
        if (!mine.length) h += '<div style="color:#94a3b8">Walang pending order sa asset na ito. Gamitin ang ⚡ Isagawa ngayon para sa agarang trade.</div>';
        box.innerHTML = h;
    }
    setInterval(() => { try { window.gzOrdPoll(); } catch (e) {} }, 300);
    setInterval(() => { try { if (gzOpenFlag && gzTab === 'orders') status(); } catch (e) {} }, 1000);
    const origTab = window.gzSetTab; if (typeof origTab === 'function') window.gzSetTab = function (t) { origTab(t); setTimeout(status, 0); };
    const origOpen = window.gzOpen; if (typeof origOpen === 'function') window.gzOpen = function () { origOpen(); setTimeout(status, 0); };
})();
