/* GuardianMarketAnalysis - hide-indicators.js
   Button (👁) na nagtatago/nagbabalik ng lahat ng indicator, at nag-aalis ng "MAG-INGAT" banner sa taas.
   Idagdag bago ang </body>:  <script src="hide-indicators.js"></script> */
(function () {
    const st = document.createElement('style');
    st.textContent = '#gf-banner{display:none!important}';
    document.head.appendChild(st);

    let saved = null;
    window.toggleAllIndicators = function () {
        const first = document.querySelector('.ind-btn'), pane = first && first.closest ? first.closest('.rounded-xl') : null;
        if (!saved) {
            saved = Object.assign({}, state.overlays);
            Object.keys(state.overlays).forEach(k => { state.overlays[k] = false; });
            if (pane) pane.style.display = 'none';
        } else {
            Object.assign(state.overlays, saved); saved = null;
            if (pane) pane.style.display = '';
        }
        const b = document.getElementById('gp-hide-ind'); if (b) b.classList.toggle('on', !!saved);
        try { if (typeof gpUI === 'function') gpUI(); } catch (e) {}
        drawChart();
    };

    function addBtn() {
        if (document.getElementById('gp-hide-ind')) return;
        const b = document.createElement('button');
        b.id = 'gp-hide-ind'; b.className = 'gp-b'; b.textContent = '👁';
        b.title = 'Itago / ibalik ang lahat ng indicators (EMA, BB, VWAP, SMC, Fib, S/R, RSI/MACD pane)';
        b.onclick = window.toggleAllIndicators;
        const tb = document.getElementById('gp-toolbar');
        if (tb) tb.appendChild(b);
        else { b.style.cssText = 'position:absolute;left:8px;top:72px;z-index:20;width:28px;height:26px;color:#94a3b8'; const c = document.getElementById('chart-container'); if (c) c.appendChild(b); }
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', addBtn); else addBtn();
})();
