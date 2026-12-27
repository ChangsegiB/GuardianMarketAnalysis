/* GuardianMarketAnalysis - chart-full.js
   Fullscreen (MAX) fix lang. Idagdag bago ang </body>:  <script src="chart-full.js"></script> */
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
