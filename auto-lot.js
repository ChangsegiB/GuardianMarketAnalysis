/* GuardianMarketAnalysis - auto-lot.js
   Auto-lot: awtomatikong kinukuwenta ang lot size para pasok sa risk % mo at sa natitirang daily loss budget,
   para hindi na lumabas ang "Risk Limit Breached". Idagdag bago ang </body>:  <script src="auto-lot.js"></script> */
(function () {
    const KEY = 'al_on';
    let on = localStorage.getItem(KEY) !== '0';
    const inp = () => document.getElementById('trade-lot-size');
    const contract = () => { try { if (typeof contractMultiplier === 'function') { const c = contractMultiplier(); if (isFinite(c) && c > 0) return c; } } catch (e) {} return state.asset.category === 'forex' ? 100000 : 1; };
    const money = (v) => (typeof moneyFmt === 'function') ? moneyFmt(v) : '$' + v.toFixed(2);

    function openRisk() {
        return (state.trades || []).filter(t => !t.closed).reduce((s, t) => s + Math.abs(t.entry - t.sl) * (t.lots || 0) * (t.category === 'forex' ? 100000 : 1), 0);
    }
    function compute() {
        const perTrade = riskSettings.equity * riskSettings.riskPct / 100;
        const dailyLimit = riskSettings.equity * riskSettings.maxDailyLossPct / 100;
        const open = openRisk(), left = Math.max(0, dailyLimit - open), budget = Math.min(perTrade, left);
        const riskDist = state.asset.step * 1.8, perLot = riskDist * contract();
        if (!(perLot > 0)) return null;
        let lot = Math.floor(budget / perLot * 10000) / 10000, capped = false;
        if (lot < 0.0001) { lot = 0.0001; capped = true; }
        return { lot, risk: lot * perLot, perTrade, dailyLimit, open, left, budget, capped };
    }
    function paint() {
        const el = inp(); if (!el) return;
        const info = document.getElementById('al-info'), chk = document.getElementById('al-chk');
        if (chk) chk.checked = on;
        el.readOnly = on; el.style.opacity = on ? '0.8' : '';
        if (!on) { if (info) info.textContent = 'Manual ang lot size.'; return; }
        const c = compute(); if (!c) return;
        if (document.activeElement !== el) el.value = c.lot.toFixed(4).replace(/0+$/, '').replace(/\.$/, '');
        if (info) {
            info.style.color = c.capped || c.left <= 0 ? '#fda4af' : '#94a3b8';
            info.textContent = c.left <= 0 ? `Naubos na ang daily risk budget (open risk ${money(c.open)} / limit ${money(c.dailyLimit)}). Isara muna ang ilang trade.`
                : `Risk ng trade na ito: ${money(c.risk)} (allowed ${money(c.perTrade)}, natitira sa daily ${money(c.left)})${c.capped ? '. Maaaring mas malaki ang minimum lot ng broker mo.' : ''}`;
        }
    }
    function setup() {
        const el = inp(); if (!el || document.getElementById('al-wrap')) return;
        const w = document.createElement('div');
        w.id = 'al-wrap'; w.style.cssText = 'margin-top:4px;font-size:10px;line-height:1.4;color:#94a3b8';
        w.innerHTML = '<label style="display:flex;gap:6px;align-items:center;cursor:pointer"><input type="checkbox" id="al-chk"> <b style="color:#e2e8f0">Auto-lot</b> (ayon sa risk % at daily limit)</label><div id="al-info"></div>';
        el.insertAdjacentElement('afterend', w);
        document.getElementById('al-chk').addEventListener('change', (e) => { on = e.target.checked; localStorage.setItem(KEY, on ? '1' : '0'); paint(); });
        const orig = window.openTrade;
        if (typeof orig === 'function') window.openTrade = function () { paint(); return orig.apply(this, arguments); };
        setInterval(paint, 1000); paint();
    }
    if (document.readyState === 'complete') setTimeout(setup, 300); else window.addEventListener('load', () => setTimeout(setup, 300));
})();
