/* GuardianMarketAnalysis - account-5m.js
   1) Idinadagdag ang 5m timeframe.  2) Account settings: sariling equity, risk % at daily loss limit.
   Idagdag bago ang </body> (sa pinakadulo):  <script src="account-5m.js"></script> */
(function () {
    // ================= 1. 5-MINUTE TIMEFRAME =================
    function add5m() {
        try { TF_BINANCE_MAP['5m'] = '5m'; TF_TWELVE_MAP['5m'] = '5min'; } catch (e) { console.warn('5m: walang TF maps', e); }
        try { if (typeof GZ_TF_LIST !== 'undefined' && !GZ_TF_LIST.includes('5m')) GZ_TF_LIST.unshift('5m'); } catch (e) {}
        try {
            let src = String(window.getFormattedBarTime).replace(/\r\n/g, '\n');
            if (src.includes("'15m': 15") && !src.includes("'5m'")) { src = src.replace("'15m': 15", () => "'5m': 5, '15m': 15"); window.getFormattedBarTime = (0, eval)('(' + src + ')'); }
        } catch (e) { console.warn('5m: hindi na-patch ang getFormattedBarTime', e); }
        const tabs = document.getElementById('timeframe-tabs'), first = tabs && tabs.querySelector('.tf-btn');
        if (!tabs || !first || tabs.querySelector('[data-tf="5m"]')) return;
        const btn = document.createElement('button');
        btn.dataset.tf = '5m'; btn.textContent = '5m'; btn.className = first.className.replace(/\bactive\b|bg-slate-800|text-emerald-400/g, '').replace(/\s+/g, ' ') + ' text-slate-400';
        btn.classList.add('tf-btn');
        btn.addEventListener('click', () => {
            document.querySelectorAll('.tf-btn').forEach(b => { b.classList.remove('active', 'bg-slate-800', 'text-emerald-400'); b.classList.add('text-slate-400'); });
            btn.classList.add('active', 'bg-slate-800', 'text-emerald-400'); btn.classList.remove('text-slate-400');
            state.timeframe = '5m';
            const badge = document.getElementById('chart-tf-badge'); if (badge) badge.textContent = '5m';
            refreshWorkspaceData();
        });
        tabs.insertBefore(btn, first);
        // fullscreen timeframe bar (kung naka-install ang chart-full)
        setTimeout(() => {
            const bar = document.getElementById('gp-fs-bar'); if (!bar || bar.querySelector('[data-gp-tf="5m"]')) return;
            const b = document.createElement('button'); b.textContent = '5m'; b.className = 'gp-b'; b.style.width = '40px'; b.dataset.gpTf = '5m';
            b.onclick = () => { const t = document.querySelector('.tf-btn[data-tf="5m"]'); if (t) t.click(); setTimeout(() => { if (window.gpFsMark) window.gpFsMark(); }, 150); };
            bar.insertBefore(b, bar.firstChild);
        }, 400);
    }

    // ================= 2. ACCOUNT SETTINGS =================
    const DEF = { equity: 10000, riskPct: 1, maxDailyLossPct: 3 };
    const KEY = 'gs_account';
    const load = () => { try { const s = JSON.parse(localStorage.getItem(KEY) || 'null'); if (s && s.equity > 0) return { equity: +s.equity, riskPct: +s.riskPct || DEF.riskPct, maxDailyLossPct: +s.maxDailyLossPct || DEF.maxDailyLossPct }; } catch (e) {} return null; };
    const money = (v) => (typeof moneyFmt === 'function') ? moneyFmt(v) : '$' + Number(v).toLocaleString(undefined, { maximumFractionDigits: 2 });
    function syncInputs() {
        document.querySelectorAll('input').forEach(i => {
            if (i.closest && i.closest('#ga-modal')) return;
            const id = (i.id || '').toLowerCase();
            if (/equity/.test(id)) i.value = riskSettings.equity;
            else if (/risk.*(pct|percent)|riskpct/.test(id)) i.value = riskSettings.riskPct;
            else if (/daily|maxloss/.test(id)) i.value = riskSettings.maxDailyLossPct;
        });
    }
    function apply(a) {
        riskSettings.equity = a.equity; riskSettings.riskPct = a.riskPct; riskSettings.maxDailyLossPct = a.maxDailyLossPct;
        syncInputs();
        ['renderRiskDashboard', 'renderTradeBlotter', 'gjRenderScore', 'gjRerender'].forEach(fn => { try { if (typeof window[fn] === 'function') window[fn](); } catch (e) {} });
    }
    function save(a) { try { localStorage.setItem(KEY, JSON.stringify(a)); } catch (e) {} }

    const fab = document.createElement('button');
    fab.id = 'ga-fab'; fab.textContent = '💼 Account';
    fab.className = 'fixed bottom-4 left-[22.5rem] z-[90] px-4 py-2.5 rounded-full bg-gradient-to-r from-emerald-500 to-teal-600 text-white text-xs font-mono font-bold shadow-xl shadow-black/50';
    const modal = document.createElement('div');
    modal.id = 'ga-modal';
    modal.style.cssText = 'display:none;position:fixed;inset:0;z-index:10001;background:rgba(0,0,0,.7);backdrop-filter:blur(4px);align-items:center;justify-content:center;padding:12px';
    modal.innerHTML = `<div style="width:100%;max-width:420px;background:#0b0f19;border:1px solid #1f2937;border-radius:16px;padding:16px;color:#e2e8f0;font-family:ui-monospace,monospace">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px"><div><div style="font-size:10px;color:#64748b;text-transform:uppercase;letter-spacing:.08em">Account settings</div><div style="font-size:15px;font-weight:700">Equity at risk limits</div></div><button id="ga-x" style="color:#94a3b8;font-size:16px">✕</button></div>
        <label style="font-size:10px;color:#64748b">Equity (laki ng account mo)</label>
        <input id="ga-eq" type="number" min="1" step="any" style="width:100%;background:#080b13;border:1px solid #1f2937;border-radius:8px;padding:8px;color:#fff;margin:2px 0 10px">
        <div style="display:flex;gap:8px"><div style="flex:1"><label style="font-size:10px;color:#64748b">Risk kada trade (%)</label><input id="ga-rp" type="number" min="0.01" max="100" step="any" style="width:100%;background:#080b13;border:1px solid #1f2937;border-radius:8px;padding:8px;color:#fff;margin-top:2px"></div>
        <div style="flex:1"><label style="font-size:10px;color:#64748b">Max daily loss (%)</label><input id="ga-dl" type="number" min="0.1" max="100" step="any" style="width:100%;background:#080b13;border:1px solid #1f2937;border-radius:8px;padding:8px;color:#fff;margin-top:2px"></div></div>
        <div id="ga-info" style="margin-top:10px;font-size:11px;color:#94a3b8;line-height:1.6"></div>
        <div id="ga-msg" style="margin-top:6px;font-size:11px"></div>
        <div style="display:flex;gap:8px;margin-top:12px"><button id="ga-save" style="flex:1;padding:8px;border-radius:8px;font-weight:700;font-size:12px;color:#ecfdf5;background:rgba(16,185,129,.3);border:1px solid rgba(16,185,129,.6)">Save</button><button id="ga-reset" style="padding:8px 12px;border-radius:8px;font-size:12px;color:#cbd5e1;background:#111827;border:1px solid #2a3447">Ibalik sa default</button></div>
        <p style="margin-top:10px;font-size:10px;color:#64748b;line-height:1.5">Nakaapekto lang ito sa risk limits (laki ng allowed risk bawat trade, daily loss limit, at risk dashboard). Hindi nito binabago ang signals, backtest, o ang mga lumang trade. Naka-save sa browser na ito.</p></div>`;
    const $ = (id) => modal.querySelector('#' + id);
    function vals() { return { equity: parseFloat($('ga-eq').value), riskPct: parseFloat($('ga-rp').value), maxDailyLossPct: parseFloat($('ga-dl').value) }; }
    function info() {
        const v = vals(); if (!(v.equity > 0) || !(v.riskPct > 0) || !(v.maxDailyLossPct > 0)) { $('ga-info').textContent = ''; return; }
        $('ga-info').innerHTML = `Allowed risk kada trade: <b style="color:#fff">${money(v.equity * v.riskPct / 100)}</b><br>Daily loss limit: <b style="color:#fff">${money(v.equity * v.maxDailyLossPct / 100)}</b>`;
    }
    function fill(a) { $('ga-eq').value = a.equity; $('ga-rp').value = a.riskPct; $('ga-dl').value = a.maxDailyLossPct; $('ga-msg').textContent = ''; info(); }
    function open() { fill({ equity: riskSettings.equity, riskPct: riskSettings.riskPct, maxDailyLossPct: riskSettings.maxDailyLossPct }); modal.style.display = 'flex'; }
    function close() { modal.style.display = 'none'; }
    function msg(t, ok) { const m = $('ga-msg'); m.style.color = ok ? '#6ee7b7' : '#fda4af'; m.textContent = t; }
    ['ga-eq', 'ga-rp', 'ga-dl'].forEach(id => $(id).addEventListener('input', info));
    $('ga-x').onclick = close; modal.addEventListener('click', (e) => { if (e.target === modal) close(); });
    $('ga-save').onclick = () => {
        const v = vals();
        if (!(v.equity > 0)) return msg('Maglagay ng equity na mas malaki sa 0.', false);
        if (!(v.riskPct > 0 && v.riskPct <= 100)) return msg('Ang risk % ay dapat 0.01 hanggang 100.', false);
        if (!(v.maxDailyLossPct > 0 && v.maxDailyLossPct <= 100)) return msg('Ang daily loss % ay dapat 0.1 hanggang 100.', false);
        save(v); apply(v); msg(v.riskPct > 5 ? 'Na-save. Babala: mahigit 5% ang risk kada trade, napakataas nito.' : 'Na-save at nailapat na.', true);
    };
    $('ga-reset').onclick = () => { try { localStorage.removeItem(KEY); } catch (e) {} apply(DEF); fill(DEF); msg('Naibalik sa default.', true); };
    fab.onclick = open;

    function init() {
        document.body.appendChild(fab); document.body.appendChild(modal);
        add5m();
        const reapply = () => { const s = load(); if (s) apply(s); };
        if (document.readyState === 'complete') setTimeout(reapply, 300); else window.addEventListener('load', () => setTimeout(reapply, 300));
        setTimeout(reapply, 1500);
        document.querySelectorAll('input').forEach(i => { if (/equity|riskpct|dailyloss|maxloss/i.test(i.id || '') && !(i.closest && i.closest('#ga-modal'))) i.addEventListener('change', () => setTimeout(() => save({ equity: riskSettings.equity, riskPct: riskSettings.riskPct, maxDailyLossPct: riskSettings.maxDailyLossPct }), 50)); });
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
