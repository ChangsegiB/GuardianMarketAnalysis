/* GuardianMarketAnalysis - mobile-ui.js
   Mobile polish: pinagsasama ang mga floating button (Journal, Feed, Tools, Account) sa iisang ☰ Menu,
   itinatago ito kapag bukas ang Groq Advisor, at ginagawang full-screen ang mga panel sa maliit na screen.
   Idagdag bago ang </body> (pinakadulo):  <script src="mobile-ui.js"></script> */
(function () {
    const MQ = window.matchMedia('(max-width: 768px)');
    const css = document.createElement('style');
    css.textContent = `
    html,body{overflow-x:hidden}
    .mb-in-sheet{position:static!important;left:auto!important;right:auto!important;bottom:auto!important;top:auto!important;width:100%!important;margin:0!important;transform:none!important;text-align:left!important;justify-content:flex-start!important;display:flex!important;align-items:center;gap:8px;min-height:42px}
    #mb-menu{position:fixed;left:12px;bottom:14px;z-index:90;width:46px;height:46px;border-radius:50%;font-size:20px;color:#fff;background:linear-gradient(135deg,#0ea5e9,#6366f1);box-shadow:0 8px 24px rgba(0,0,0,.5);display:none;align-items:center;justify-content:center}
    #mb-menu .mb-n{position:absolute;top:-4px;right:-4px;min-width:18px;height:18px;border-radius:9px;background:#f43f5e;font-size:10px;font-weight:700;display:none;align-items:center;justify-content:center}
    #mb-sheet{position:fixed;left:12px;bottom:68px;z-index:90;width:210px;display:none;flex-direction:column;gap:6px;padding:8px;border-radius:14px;background:rgba(11,15,25,.96);border:1px solid #1f2937;box-shadow:0 12px 30px rgba(0,0,0,.6)}
    #mb-sheet.open{display:flex}
    @media (max-width:768px){
      #mb-menu{display:flex}
      #gf-modal,#gz-modal{padding:0!important}
      #gf-modal>div,#gz-modal>div{max-width:100%!important;width:100%!important;height:100dvh!important;border-radius:0!important}
      #gz-tabs button{font-size:10px!important;padding:6px 8px!important}
      #gs-panel{width:100vw!important}
      #ga-modal>div{max-width:100%!important}
      .gp-b{width:34px!important;height:32px!important}
      #gp-toolbar{top:3.6rem!important}
      #chart-container{height:min(62vh,460px)}
      table{font-size:10px}
    }`;
    document.head.appendChild(css);

    const menu = document.createElement('button');
    menu.id = 'mb-menu'; menu.innerHTML = '☰<span class="mb-n" id="mb-n"></span>'; menu.setAttribute('aria-label', 'Menu');
    const sheet = document.createElement('div'); sheet.id = 'mb-sheet';
    document.body.appendChild(menu); document.body.appendChild(sheet);
    menu.onclick = () => { sheet.classList.toggle('open'); menu.textContent = sheet.classList.contains('open') ? '✕' : '☰'; refreshBadge(); };
    sheet.addEventListener('click', () => { sheet.classList.remove('open'); menu.textContent = '☰'; refreshBadge(); });

    const moved = [];
    function findFabs() {
        const list = ['gf-fab', 'gz-fab', 'ga-fab'].map(id => document.getElementById(id)).filter(Boolean);
        const j = Array.from(document.querySelectorAll('[onclick*="gjOpen"]')).find(e => getComputedStyle(e).position === 'fixed' && !e.closest('#mb-sheet'));
        if (j) list.unshift(j);
        return list;
    }
    function toSheet() {
        findFabs().forEach(el => { if (moved.some(m => m.el === el)) return; moved.push({ el, parent: el.parentNode, next: el.nextSibling }); el.classList.add('mb-in-sheet'); sheet.appendChild(el); });
    }
    function toDesktop() {
        while (moved.length) { const m = moved.pop(); m.el.classList.remove('mb-in-sheet'); if (m.parent) m.parent.insertBefore(m.el, m.next && m.next.parentNode === m.parent ? m.next : null); }
        sheet.classList.remove('open'); menu.textContent = '☰';
    }
    function apply() { if (MQ.matches) toSheet(); else toDesktop(); }
    (MQ.addEventListener ? MQ.addEventListener.bind(MQ, 'change') : MQ.addListener.bind(MQ))(apply);

    // Groq Advisor: itaas ang panel at itago ang menu kapag bukas
    function advisorOpen() {
        let open = false;
        document.querySelectorAll('[id^="gx-"]').forEach(el => {
            let f = el; while (f && f !== document.body && getComputedStyle(f).position !== 'fixed') f = f.parentElement;
            if (!f || f === document.body) return;
            if (!f.dataset.mbZ) { f.dataset.mbZ = '1'; f.style.zIndex = '10050'; }
            const r = f.getBoundingClientRect(), cs = getComputedStyle(f);
            if (cs.display !== 'none' && cs.visibility !== 'hidden' && r.width > 220 && r.height > 160 && r.bottom > 0 && r.top < innerHeight) open = true;
        });
        return open;
    }
    function refreshBadge() {
        const n = (typeof gzOrders !== 'undefined' && gzOrders.length) ? gzOrders.length : 0, b = document.getElementById('mb-n');
        if (b) { b.textContent = n; b.style.display = n && !sheet.classList.contains('open') ? 'flex' : 'none'; }
    }
    setInterval(() => {
        apply();
        if (!MQ.matches) return;
        const hide = advisorOpen() || (typeof state !== 'undefined' && state.chartMaximized);
        menu.style.display = hide ? 'none' : 'flex';
        if (hide) { sheet.classList.remove('open'); menu.textContent = '☰'; }
        refreshBadge();
    }, 600);
    if (document.readyState === 'complete') setTimeout(apply, 400); else window.addEventListener('load', () => setTimeout(apply, 400));
})();
