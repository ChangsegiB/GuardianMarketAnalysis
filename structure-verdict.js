/* GuardianMarketAnalysis - structure-verdict.js
   Isinasama ang Swing/Range sa verdict signal, sa pre-trade checklist, at sa snapshot ng Groq Advisor.
   Idagdag bago ang </body>, PAGKATAPOS ng swing-range.js:  <script src="structure-verdict.js"></script> */
(function () {
    if (typeof window.srContext !== 'function' || typeof evaluateFourPillars !== 'function' || typeof runFullAnalysis !== 'function') { console.warn('Structure verdict: kailangan ang swing-range.js, evaluateFourPillars at runFullAnalysis'); return; }
    const CAP = 12;
    let inFull = false, last = null;
    const isBull = (v) => /TATAAS|BULL|BUY|LONG/i.test(String(v || ''));
    const isBear = (v) => /BABA|BEAR|SELL|SHORT/i.test(String(v || ''));
    const f = (v) => v === null || v === undefined ? '—' : Number(v).toFixed(state.asset.decimals);

    // tuntunin: nagbabago lang ng confidence (hanggang ±12), hindi binabaliktad ang verdict at hindi nilalampasan ang veto
    function assess(side, c) {
        const notes = []; let d = 0;
        if (side === 'bull') {
            if (c.brokeHigh) { d += 5; notes.push('Nag-breakout sa Range High (+5)'); }
            else if (c.nearHigh) { d -= 8; notes.push('Papalapit sa Range High na hindi pa nababasag: resistance (−8)'); }
            else if (c.aboveSwingHigh) { d += 4; notes.push('Lampas sa huling Swing High: structure break pataas (+4)'); }
            else if (c.pos > 80) { d -= 5; notes.push('Nasa sobrang taas (premium) ng range (−5)'); }
            if (!c.brokeHigh && c.pos < 40) { d += 5; notes.push('Nasa discount zone: mas maganda ang risk/reward (+5)'); }
            if (c.brokeLow || c.belowSwingLow) { d -= 10; notes.push('Bumaba sa Swing/Range Low: kontra sa bullish na verdict (−10)'); }
        } else {
            if (c.brokeLow) { d += 5; notes.push('Nag-breakdown sa Range Low (+5)'); }
            else if (c.nearLow) { d -= 8; notes.push('Papalapit sa Range Low na hindi pa nababasag: support (−8)'); }
            else if (c.belowSwingLow) { d += 4; notes.push('Bumaba sa huling Swing Low: structure break pababa (+4)'); }
            else if (c.pos < 20) { d -= 5; notes.push('Nasa sobrang baba (discount) ng range (−5)'); }
            if (!c.brokeLow && c.pos > 60) { d += 5; notes.push('Nasa premium zone: mas maganda ang risk/reward (+5)'); }
            if (c.brokeHigh || c.aboveSwingHigh) { d -= 10; notes.push('Lumampas sa Swing/Range High: kontra sa bearish na verdict (−10)'); }
        }
        d = Math.max(-CAP, Math.min(CAP, d));
        return { delta: d, notes };
    }

    const origEval = window.evaluateFourPillars;
    window.evaluateFourPillars = function () {
        const res = origEval.apply(this, arguments);
        if (!inFull || !res) return res;
        try {
            const c = window.srContext(); if (!c) { last = null; return res; }
            const side = isBull(res.verdict) ? 'bull' : isBear(res.verdict) ? 'bear' : null;
            let a = { delta: 0, notes: [] };
            if (side && !res.isVeto && typeof res.confidence === 'number') {
                a = assess(side, c);
                res.confidenceBase = res.confidence;
                res.confidence = Math.max(0, Math.min(100, Math.round(res.confidence + a.delta)));
            }
            res.structure = Object.assign({}, c, a, { side });
            last = res.structure;
        } catch (e) { console.warn('Structure verdict', e); }
        return res;
    };

    const origRun = window.runFullAnalysis;
    window.runFullAnalysis = function () {
        inFull = true; last = null;
        try { return origRun.apply(this, arguments); } finally { inFull = false; try { renderNote(); } catch (e) {} }
    };

    function renderNote() {
        const anchor = document.getElementById('verdict-title'); if (!anchor) return;
        let box = document.getElementById('sr-verdict-note');
        if (!box) { box = document.createElement('div'); box.id = 'sr-verdict-note'; box.style.cssText = 'margin-top:8px;padding:8px 10px;border-radius:10px;font:11px/1.55 ui-monospace,monospace;border:1px solid #2a3447;background:rgba(15,21,34,.8);color:#cbd5e1'; (anchor.parentElement || anchor).appendChild(box); }
        const c = last || window.srContext();
        if (!c) { box.style.display = 'none'; return; }
        box.style.display = 'block';
        const zone = c.zone === 'premium' ? '🔺 Premium (itaas ng EQ)' : '🔻 Discount (ibaba ng EQ)';
        const flags = [c.brokeHigh ? '⬆ Breakout sa Range High' : '', c.brokeLow ? '⬇ Breakdown sa Range Low' : '', c.nearHigh && !c.brokeHigh ? '⚠ Malapit sa Range High' : '', c.nearLow && !c.brokeLow ? '⚠ Malapit sa Range Low' : '', c.aboveSwingHigh ? '↗ Lampas sa Swing High' : '', c.belowSwingLow ? '↘ Bumaba sa Swing Low' : ''].filter(Boolean);
        const d = last && last.delta ? ` · epekto sa confidence: <b style="color:${last.delta > 0 ? '#6ee7b7' : '#fda4af'}">${last.delta > 0 ? '+' : ''}${last.delta}</b>` : '';
        box.innerHTML = `<div style="font-weight:700;color:#e2e8f0">📐 Estruktura (Swing/Range)${d}</div>
            <div>${zone} · ${c.pos.toFixed(0)}% ng range (${c.bars} bar)</div>
            <div style="color:#94a3b8">RH ${f(c.rh)} · EQ ${f(c.eq)} · RL ${f(c.rl)} · SH ${f(c.swingHigh)} · SL ${f(c.swingLow)}</div>
            ${flags.length ? `<div>${flags.join(' · ')}</div>` : ''}
            ${last && last.notes && last.notes.length ? `<div style="color:#94a3b8;margin-top:3px">${last.notes.map(n => '• ' + n).join('<br>')}</div>` : ''}`;
    }

    // Pre-trade checklist
    if (typeof gtEvaluate === 'function') {
        const origGt = window.gtEvaluate;
        window.gtEvaluate = function (side) {
            const ev = origGt.apply(this, arguments);
            try {
                const c = window.srContext(); if (!c || !ev || !ev.items) return ev;
                const buy = String(side).toUpperCase() === 'BUY';
                let status = 'ok', detail = `${c.zone === 'premium' ? 'Premium' : 'Discount'} ${c.pos.toFixed(0)}% ng range`;
                if (buy && (c.nearHigh && !c.brokeHigh)) { status = 'warn'; detail += ': papalapit sa Range High (resistance), mababa ang R:R'; }
                else if (!buy && (c.nearLow && !c.brokeLow)) { status = 'warn'; detail += ': papalapit sa Range Low (support), mababa ang R:R'; }
                else if (buy && c.zone === 'premium' && !c.brokeHigh) { status = 'warn'; detail += ': bumibili sa premium'; }
                else if (!buy && c.zone === 'discount' && !c.brokeLow) { status = 'warn'; detail += ': nagbebenta sa discount'; }
                else if ((buy && (c.brokeLow || c.belowSwingLow)) || (!buy && (c.brokeHigh || c.aboveSwingHigh))) { status = 'warn'; detail += ': kontra sa structure break'; }
                ev.items.push({ status, label: 'Estruktura (Swing/Range)', detail });
            } catch (e) {}
            return ev;
        };
    }
    // Groq Advisor snapshot
    if (typeof gxSnapshot === 'function') {
        const origSnap = window.gxSnapshot;
        window.gxSnapshot = function () { const s = origSnap.apply(this, arguments); try { if (s && typeof s === 'object') s.structure = window.srContext(); } catch (e) {} return s; };
    }
    setTimeout(() => { try { runFullAnalysis(); } catch (e) {} }, 800);
})();
