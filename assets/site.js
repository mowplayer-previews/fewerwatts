(function () {
  var $ = function (s, c) { return (c || document).querySelector(s); }, $$ = function (s, c) { return [].slice.call((c || document).querySelectorAll(s)); };
  var ev = function (n, p) { try { window.gtag && window.gtag('event', n, p || {}); } catch (e) {} };
  /* menu */
  var dr = $('.drawer');
  $$('[data-menu]').forEach(function (b) { b.addEventListener('click', function () { dr.hidden = !dr.hidden; }); });
  if (dr) dr.addEventListener('click', function (e) { if (e.target === dr) dr.hidden = true; });
  /* search */
  var sh = $('.search'), q = sh && $('input', sh), res = sh && $('.search-res', sh), IDX = null, sel = 0;
  function render(v) {
    if (!IDX) { res.innerHTML = '<p>Loading…</p>'; return; }
    v = v.trim().toLowerCase();
    var list = !v ? IDX.slice(0, 6) : IDX.filter(function (x) { return (x.t + ' ' + x.d + ' ' + x.c).toLowerCase().indexOf(v) > -1; }).slice(0, 10);
    sel = 0;
    res.innerHTML = list.length ? list.map(function (x, i) { return '<a href="' + x.u + '"' + (i ? '' : ' class="sel"') + '><small>' + x.c + '</small><b>' + x.t + '</b></a>'; }).join('') : '<p>No guides match “' + v.replace(/</g, '') + '”. Try “solar”, “heat pump” or “water”.</p>';
  }
  function open() { sh.hidden = false; q.value = ''; render(''); setTimeout(function () { q.focus(); }, 30); if (!IDX) fetch('/assets/search.json').then(function (r) { return r.json(); }).then(function (j) { IDX = j; render(q.value); }); }
  if (sh) {
    $$('[data-open-search]').forEach(function (b) { b.addEventListener('click', open); });
    $$('[data-close-search]').forEach(function (b) { b.addEventListener('click', function () { sh.hidden = true; }); });
    sh.addEventListener('click', function (e) { if (e.target === sh) sh.hidden = true; });
    q.addEventListener('input', function () { render(q.value); });
    q.addEventListener('keydown', function (e) { var a = $$('a', res); if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); sel = Math.max(0, Math.min(a.length - 1, sel + (e.key === 'ArrowDown' ? 1 : -1))); a.forEach(function (x, i) { x.classList.toggle('sel', i === sel); }); } if (e.key === 'Enter' && a.length) { ev('search', { search_term: q.value }); location.href = (a[sel] || a[0]).href; } if (e.key === 'Escape') sh.hidden = true; });
    document.addEventListener('keydown', function (e) { if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) { e.preventDefault(); open(); } });
  }
  /* collapse TOC on mobile */
  if (window.innerWidth < 860) $$('.toc').forEach(function (t) { t.open = false; });
  /* home pulse: typical TOU period from local time */
  var pu = $('.pulse');
  if (pu) {
    var d = new Date(), h = d.getHours(), wd = d.getDay() > 0 && d.getDay() < 6, st, head, sub;
    if (wd && h >= 16 && h < 21) { st = 'peak'; head = 'It’s typical peak time — run the dishwasher and laundry later.'; sub = 'On many time-of-use plans, 4–9 pm on weekdays is the most expensive period.'; }
    else if (h >= 10 && h < 16) { st = 'solar'; head = 'Midday: the best time to run big loads if you have solar.'; sub = 'Solar output peaks now, and many plans price these hours off-peak.'; }
    else { st = 'off'; head = 'Typical off-peak hours — a good time for laundry, dishes and EV charging.'; sub = 'Common off-peak windows run overnight and on weekends. Check your utility’s exact hours.'; }
    pu.setAttribute('data-state', st);
    $('[data-tou-label]').textContent = 'Right now · ' + d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    $('[data-tou-head]').textContent = head; $('[data-tou-sub]').textContent = sub;
  }
  var money = function (v) { return '$' + (v >= 100 ? Math.round(v).toLocaleString('en-US') : v.toFixed(2)); };
  /* appliance calculator */
  var fa = $('form[data-calc=appliance]');
  if (fa) {
    var REF = [['LED bulb (9 W, 5 h)', 9 * 5], ['Wi-Fi router', 240], ['Refrigerator', 150 * 24 * 0.4], ['Space heater (3 h)', 4500]];
    var calcA = function (used) {
      var w = +fa.w.value || 0, hrs = +fa.h.value || 0, p = +fa.p.value || 0, wh = w * hrs * (fa.preset.selectedOptions[0] && /Refrigerator/.test(fa.preset.selectedOptions[0].text) ? 0.4 : 1), k = wh / 1000;
      $('[data-o=d]', fa).textContent = money(k * p); $('[data-o=m]', fa).textContent = money(k * p * 30.4); $('[data-o=y]', fa).textContent = money(k * p * 365); $('[data-o=k]', fa).textContent = Math.round(k * 365).toLocaleString('en-US');
      var rows = [['Your appliance', wh, 1]].concat(REF.map(function (r) { return [r[0], r[1], 0]; })), max = Math.max.apply(null, rows.map(function (r) { return r[1]; })) || 1;
      $('[data-o=bars]', fa).innerHTML = '<span class="hint">Yearly cost compared with common devices</span>' + rows.map(function (r) { return '<div class="bar' + (r[2] ? ' me' : '') + '"><span>' + r[0] + '</span><i style="width:' + Math.max(2, r[1] / max * 100) + '%"></i><em>' + money(r[1] / 1000 * p * 365) + '</em></div>'; }).join('');
      if (used) ev('tool_use', { tool_name: 'appliance_energy_cost' });
    };
    fa.preset.addEventListener('change', function () { var v = fa.preset.value.split('|'); if (v[0]) { fa.w.value = v[0]; fa.h.value = v[1]; } calcA(1); });
    fa.addEventListener('input', function (e) { if (e.target !== fa.preset) calcA(1); }); calcA();
  }
  /* solar estimator */
  var fs = $('form[data-calc=solar]');
  if (fs) {
    var calcS = function (used) {
      var use = +fs.use.value || 0, p = +fs.p.value || 0, sun = +fs.sun.value, cpw = +fs.cpw.value || 0, off = (+fs.off.value || 0) / 100, exp = (+fs.exp.value || 0) / 100, reb = +fs.reb.value || 0;
      var kw = use * off / sun, prod = kw * sun, n = Math.ceil(kw * 1000 / 420), cost = Math.max(0, kw * 1000 * cpw - reb);
      var sav = prod * 0.4 * p + prod * 0.6 * p * exp, life = 0;
      for (var y = 0; y < 25; y++) life += sav * Math.pow(0.995, y) * Math.pow(1.02, y);
      $('[data-o=kw]', fs).textContent = kw.toFixed(1) + ' kW'; $('[data-o=n]', fs).textContent = n; $('[data-o=cost]', fs).textContent = money(cost); $('[data-o=sav]', fs).textContent = money(sav) + '/yr';
      $('[data-o=pb]', fs).textContent = sav > 0 ? (cost / sav).toFixed(1) + ' yrs' : '—'; $('[data-o=life]', fs).textContent = money(life - cost);
      if (used) ev('tool_use', { tool_name: 'solar_savings' });
    };
    fs.addEventListener('input', function () { calcS(1); }); fs.addEventListener('change', function () { calcS(1); }); calcS();
  }
  /* ad slot fill detection */
  var mark = function () { $$('.ad').forEach(function (a) { if (a.children.length || a.querySelector('iframe')) a.classList.add('filled'); }); };
  setTimeout(mark, 2500); setTimeout(mark, 6000);
})();
