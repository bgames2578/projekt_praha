/* ==========================================================================
   UŽIVATELSKÉ ROZHRANÍ
   ========================================================================== */
(function () {
  'use strict';
  var L = window.Logika, P = window.Pamet, store = window.vytvorUloziste();
  var $app = document.getElementById('app'), $sheet = document.getElementById('sheet'), $toasty = document.getElementById('toasty');

  var VERZE = '6. 12. 2026 · pravidla a karty';
  var S = null;                 // stav hry
  var cerstvy = false;          // true = data přišla ze serveru (ne jen z mezipaměti)
  var sit = { online: false };
  var teamId = P.cti('hra_tym');
  var admin = P.cti('hra_admin') === '1';
  var obrazovka = admin && !teamId ? 'admin' : 'hra';
  var zalozka = 'ukoly', pohled = 'provincie';
  var sheet = null;             // { html: fn, ... }
  var frontaOznameni = [], posledniFaze = '', zaneprazdnen = false;

  /* ---- Pomůcky ----------------------------------------------------------- */
  function e(x) { return String(x == null ? '' : x).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function dve(n) { return (n < 10 ? '0' : '') + n; }
  function trvani(ms) {
    var s = Math.max(0, Math.ceil(ms / 1000)), h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60);
    return h ? h + ':' + dve(m) + ':' + dve(s % 60) : m + ':' + dve(s % 60);
  }
  function hodiny(t) { var d = new Date(t); return d.getHours() + ':' + dve(d.getMinutes()); }
  function proInput(t) { if (!t) return ''; var d = new Date(t); return d.getFullYear() + '-' + dve(d.getMonth() + 1) + '-' + dve(d.getDate()) + 'T' + dve(d.getHours()) + ':' + dve(d.getMinutes()); }
  function prov(id) { return window.PROVINCIE.find(function (p) { return p.id === id; }); }
  function tymy() { return Object.keys(S.teams).map(function (k) { return S.teams[k]; }).sort(function (a, b) { return a.name.localeCompare(b.name, 'cs'); }); }
  function puntik(barva) { return '<span class="puntik" style="background:' + e(barva) + '"></span>'; }
  function ted() { return store.now(); }

  function toast(text, chyba) {
    var d = document.createElement('div');
    d.className = 'toast' + (chyba ? ' chyba' : '');
    d.textContent = text;
    $toasty.appendChild(d);
    while ($toasty.children.length > 2) $toasty.firstChild.remove();
    setTimeout(function () { d.remove(); }, chyba ? 6000 : 4000);
  }

  function akce(a, po) {
    if (zaneprazdnen) return;
    if (!cerstvy) { toast('Ještě nejsem připojený k serveru.', true); return; }
    zaneprazdnen = true;
    document.body.style.cursor = 'progress';
    var zamcena = Array.prototype.filter.call($sheet.querySelectorAll('button'), function (b) { return !b.disabled; });
    zamcena.forEach(function (b) { b.disabled = true; });
    store.proved(a).then(function (r) {
      zaneprazdnen = false;
      zavri();
      if (po) po(r || {});
      else if (r && r.zprava) toast(r.zprava);
    }).catch(function (err) {
      zaneprazdnen = false;
      toast(err.message || 'Něco se pokazilo.', true);
      zamcena.forEach(function (b) { b.disabled = false; });
    }).then(function () { document.body.style.cursor = ''; });
  }

  /* ---- Panely ------------------------------------------------------------- */
  function otevri(def) { sheet = def; vykresliSheet(); var p = $sheet.querySelector('.panel'); if (p) p.scrollTop = 0; }
  function zavri() { sheet = null; $sheet.innerHTML = ''; dalsiOznameni(); }
  function vykresliSheet() {
    if (!sheet) { $sheet.innerHTML = ''; return; }
    var p = $sheet.querySelector('.panel'), y = p ? p.scrollTop : 0;
    $sheet.innerHTML = '<div class="zastineni" data-a="pozadi"><div class="panel" role="dialog" aria-modal="true">' + sheet.html() + '</div></div>';
    $sheet.querySelector('.panel').scrollTop = y;
  }
  function tlacitka(ano, trida, vypnuto) {
    return '<div class="akce"><button class="btn sekundarni" data-a="zavrit">Zpět</button>' +
      (ano ? '<button class="btn ' + (trida || 'hlavni') + '" data-a="potvrdit"' + (vypnuto ? ' disabled' : '') + '>' + ano + '</button>' : '') + '</div>';
  }
  function potvrd(nadpis, text, ano, fn, trida) {
    otevri({ html: function () { return '<h2>' + e(nadpis) + '</h2><div class="box">' + e(text) + '</div>' + tlacitka(e(ano), trida); }, potvrdit: fn });
  }

  function dalsiOznameni() {
    if (sheet || !frontaOznameni.length) return;
    var z = frontaOznameni.shift();
    var ikona = z.typ === 'prokleti' ? '💀' : z.typ === 'karta' ? '🎁' : '🛡️';
    otevri({ html: function () { return '<div class="box prazdno"><div class="velke">' + ikona + '</div><h3>' + e(z.text) + '</h3></div><div class="akce"><button class="btn" data-a="zavrit">Rozumím</button></div>'; } });
  }
  function zkontrolujOznameni() {
    if (!S || !teamId || !cerstvy || !S.teams[teamId]) return;
    var klic = 'hra_videno_' + S.game.id + '_' + teamId, videno = P.cti(klic);
    var log = S.teams[teamId].log, max = log.length ? log[log.length - 1].id : 0;
    if (videno !== null) {
      log.filter(function (z) { return z.id > Number(videno); }).forEach(function (z) {
        /* vlastní akci potvrzuje výsledek akce, hláška z historie je hlavně pro parťáka */
        if (z.typ !== 'info') frontaOznameni.push(z); else if (!zaneprazdnen) toast(z.text);
      });
    }
    P.pis(klic, String(max));
    dalsiOznameni();
  }

  /* ---- Hlavní vykreslení -------------------------------------------------- */
  function pruhy() {
    var h = '';
    if (store.rezim === 'demo') h += '<div class="pruh demo">DEMO režim – data jsou jen v tomto prohlížeči</div>';
    else if (sit.chyba) h += '<div class="pruh offline">' + e(sit.chyba) + '</div>';
    else if (!sit.online) h += '<div class="pruh offline">Offline – zobrazuji poslední známý stav</div>';
    return h;
  }

  function render() {
    if (!S) { $app.innerHTML = pruhy() + '<div class="nacitani">Připojuji se ke hře…</div>'; return; }
    document.title = L.cfg(S).nazevHry;
    if (cerstvy && teamId && !S.teams[teamId]) { odhlas(); toast('Hra byla resetována nebo byl tým smazán. Přihlas se znovu.'); }
    if (obrazovka === 'admin' && admin) return renderAdmin();
    if (!teamId || !S.teams[teamId]) return renderLogin();
    renderHra();
  }

  /* ---- Přihlášení --------------------------------------------------------- */
  function seznamTymu() {
    var l = tymy();
    if (!l.length) return '<p class="tlumeny">Zatím žádný tým. Buďte první!</p>';
    return l.map(function (t) { return '<button class="volba" data-a="vstoupit" data-name="' + e(t.name) + '">' + puntik(t.color) + e(t.name) + '</button>'; }).join('');
  }
  function renderLogin() {
    if (!document.getElementById('login')) {
      $app.innerHTML = '<div id="pruhy"></div><div class="uvod" id="login">' +
        '<div class="titul"><h1 id="nazev"></h1><p>Městská hra po Praze pro dvojice</p><div class="metro"><i></i><i></i><i></i></div></div>' +
        '<form class="box" id="formLogin"><label class="pole">Název týmu<input id="jmeno" maxlength="24" autocomplete="off" placeholder="např. Rychlí holubi"></label>' +
        '<button class="btn siroke" type="submit">Hrát</button><p class="tlumeny mezera">Parťák zadá na svém telefonu stejný název a uvidí totéž.</p></form>' +
        '<h2>Už přihlášené týmy</h2><div id="tymy"></div>' +
        '<button class="btn sekundarni siroke mezera" data-a="adminVstup">🔑 Organizátor</button><p class="tlumeny mezera" style="text-align:center">Verze: ' + e(VERZE) + '</p></div>';
    }
    document.getElementById('pruhy').innerHTML = pruhy();
    document.getElementById('nazev').textContent = L.cfg(S).nazevHry;
    document.getElementById('tymy').innerHTML = seznamTymu();
  }
  function prihlas(name) {
    akce({ typ: 'prihlasit', name: name }, function (r) {
      teamId = r.teamId; obrazovka = 'hra'; zalozka = 'ukoly';
      P.pis('hra_tym', teamId);
      var log = S.teams[teamId].log;
      P.pis('hra_videno_' + S.game.id + '_' + teamId, String(log.length ? log[log.length - 1].id : 0));
      render(); window.scrollTo(0, 0);
    });
  }
  function zkusPrihlasit(name) {
    name = String(name).trim();
    if (!name) { toast('Napiš název týmu.', true); return; }
    if (L.slug(name) === L.slug(window.ADMIN.tajnyNazevTymu)) { vstupAdmin(); return; }
    var t = S.teams[L.slug(name)];
    if (t) prihlas(t.name);
    else potvrd('Založit nový tým?', 'Tým „' + name + '“ ještě neexistuje. Pokud se připojujete k parťákovi, zkontrolujte překlepy.', 'Založit tým', function () { prihlas(name); });
  }
  function odhlas() { teamId = null; P.smaz('hra_tym'); frontaOznameni = []; sheet = null; $sheet.innerHTML = ''; }

  /* ---- Hra ---------------------------------------------------------------- */
  function textOdpoctu(f) {
    if (f.id === 'pred') return 'Start za ' + trvani(f.start - ted());
    if (f.hraje) return '⏱ Do konce ' + trvani(f.end - ted());
    if (f.id === 'nenastaveno') return 'Čeká se na start';
    return '🏁 Konec hry';
  }
  function stitekFaze(f) {
    if (f.id === 'zmrazeno') return '<span class="stitek-faze mraz">❄️ Tabulka zmrazena</span>';
    if (f.id === 'bezi') return '<span class="stitek-faze">Konec v ' + hodiny(f.end) + '</span>';
    if (f.id === 'vysledky') return '<span class="stitek-faze">Výsledky</span>';
    return '';
  }

  function renderHra() {
    var t = S.teams[teamId], f = L.faze(S, ted());
    var skore = f.id === 'vysledky' ? L.vysledek(S, teamId).celkem : L.body(t);
    var obsah = zalozka === 'ukoly' ? tabUkoly(t, f) : zalozka === 'karty' ? tabKarty(t, f) : zalozka === 'mapa' ? tabMapa(t, f) : tabInfo(f);
    function nav(id, ik, text, odznak) {
      return '<button data-a="zalozka" data-id="' + id + '" class="' + (zalozka === id ? 'akt' : '') + '"><span>' + ik + '</span>' + text + (odznak ? '<i class="odznak">' + odznak + '</i>' : '') + '</button>';
    }
    $app.innerHTML = '<header class="hlava"><div class="radek"><div class="tym-jmeno">' + puntik(t.color) + '<span>' + e(t.name) + '</span></div><div class="skore">' + skore + ' <small>b.</small></div></div>' +
      '<div class="radek"><div class="odpocet" id="odpocet">' + textOdpoctu(f) + '</div>' + stitekFaze(f) + '</div></header>' + pruhy() +
      '<main>' + obsah + '</main><nav class="dole">' + nav('ukoly', '🎯', 'Úkoly') + nav('karty', '🃏', 'Karty', t.cards.length) + nav('mapa', '🗺️', 'Provincie') + nav('info', 'ℹ️', 'Pravidla') + '</nav>';
    tikCasovace();
  }

  function ukazatelKarty(t) {
    var n = Math.max(1, L.cfg(S).ukoluNaKartu), p = Math.min(t.progress, n), i, dilky = '';
    for (i = 0; i < n; i++) dilky += '<i class="' + (i < p ? 'plny' : '') + '"></i>';
    return '<div class="box"><b>Další karta za: ' + p + '/' + n + ' úkolu</b><div class="postup">' + dilky + '</div></div>';
  }

  function tabUkoly(t, f) {
    var c = L.cfg(S);
    if (f.id === 'nenastaveno' || f.id === 'pred') {
      return '<div class="box prazdno"><div class="velke">⏳</div><h3>' + (f.id === 'pred' ? 'Start v ' + hodiny(f.start) : 'Čeká se, až organizátor spustí hru') + '</h3><p class="tlumeny">Úkoly se odkryjí po startu. Zatím si projděte pravidla.</p></div>';
    }
    if (!f.hraje) {
      return '<div class="box prazdno"><div class="velke">🏁</div><h3>Hra skončila!</h3><p>' + (f.id === 'vysledky' ? 'Výsledky najdete v záložce Provincie → Pořadí.' : 'Počkejte na vyhlášení od organizátora.') + '</p></div>' + boxSraz(f) + historie(t);
    }
    var h = ukazatelKarty(t);
    if (t.curseQueue.length && c.varovatOProkleti) h += '<div class="box prokl-varovani">💀 Čeká na vás prokletí. Dorazí po příštím splněném úkolu.</div>';
    var pripravene = t.cards.filter(function (k) { return k.armed; }).map(function (k) { var d = L.karta(S, k.id); return d.ikona + ' ' + d.nazev; });
    if (pripravene.length) h += '<div class="box pripraveno">Připraveno na další úkol: ' + e(pripravene.join(', ')) + '</div>';
    t.slots.forEach(function (x, i) {
      var u = x.ukol && L.ukol(S, x.ukol);
      if (!u) { h += '<div class="box prazdno">Pro tento slot už nejsou žádné úkoly. 👏</div>'; return; }
      var kat = window.KATEGORIE[u.kat];
      var od = x.prokl && c.ukazatOdesilatele && S.teams[x.od] ? '<p class="bonusek">Poslal: ' + e(S.teams[x.od].name) + '</p>' : '';
      h += '<article class="ukol ' + (x.prokl ? 'prokl' : u.kat) + '"><div class="pas"><span>' + (x.prokl ? '💀 PROKLETÍ' : kat.ikona + ' ' + kat.nazev) + '</span><span>' + u.body + ' b.</span></div><div class="telo">' +
        '<h3>' + e(u.nazev) + '</h3><p class="zadani">' + e(u.text) + '</p>' +
        (u.bonus ? '<p class="bonusek">⭐ Bonus +' + u.bonus.body + ' b.: ' + e(u.bonus.text) + '</p>' : '') + od;
      if (x.prokl && (u.casovac || u.kostky)) {
        h += '<div class="tlacitka">';
        if (u.casovac) h += '<button class="btn sekundarni maly" data-a="casovac" data-slot="' + i + '">' + (x.timer ? '⏱ <span data-konec="' + (x.timer + u.casovac * 60000) + '"></span> · znovu' : '⏱ Spustit ' + u.casovac + ' min') + '</button>';
        if (u.kostky) h += '<button class="btn sekundarni maly" data-a="kostka" data-n="' + u.kostky + '">🎲 Hodit</button>';
        h += '</div>';
      }
      h += '<div class="tlacitka"><button class="btn hlavni" data-a="splnit" data-slot="' + i + '">✔ Splněno</button>' +
        (!x.prokl ? '<button class="btn sekundarni" data-a="vymenit" data-slot="' + i + '">🔄 −' + c.cenaVymeny + ' b.</button>' : '') +
        (x.prokl && u.postih ? '<button class="btn sekundarni" data-a="nepovedlo" data-slot="' + i + '">✖ Nepovedlo se −' + u.postih + '</button>' : '') +
        '</div></div></article>';
    });
    return h + historie(t);
  }

  function historie(t) {
    return '<button class="btn sekundarni siroke" data-a="historie">📜 Naše historie (' + t.doneCount + ' splněno)</button>';
  }
  function sheetHistorie(id) {
    otevri({ html: function () {
      var t = S.teams[id];
      var d = t.done.slice().reverse().map(function (x) {
        return '<div class="box"><b>' + (x.prokl ? '💀 ' : '') + e(x.nazev) + '</b><div class="tlumeny">' + hodiny(x.t) + ' · ' + prov(x.province).cislo + '. ' + e(prov(x.province).nazev) + ' · +' + x.body + ' b.' + (x.karty ? ' · ' + e(x.karty) : '') + '</div></div>';
      }).join('') || '<div class="box">Zatím nic splněného.</div>';
      var body = t.score.slice().reverse().map(function (z) { return '<div class="vliv"><div><span>' + hodiny(z.t) + ' ' + e(z.popis) + '</span><b>' + (z.d > 0 ? '+' : '') + z.d + '</b></div></div>'; }).join('');
      return '<h2>Splněné úkoly – ' + e(t.name) + '</h2>' + d + '<h2>Pohyb bodů</h2><div class="box">' + (body || 'Zatím nic.') + '</div>' + tlacitka();
    } });
  }

  function tabKarty(t, f) {
    var h = ukazatelKarty(t);
    if (!t.cards.length) h += '<div class="box prazdno"><div class="velke">🃏</div><h3>Zatím žádné karty</h3><p class="tlumeny">Kartu dostanete za každé ' + L.cfg(S).ukoluNaKartu + ' splněné úkoly.</p></div>';
    t.cards.forEach(function (k) {
      var d = L.karta(S, k.id); if (!d) return;
      var btn, nahled = '';
      if (d.akce === 'prokleti') {
        var pk = k.prokl ? L.ukol(S, k.prokl) : null;
        if (pk && pk.prokl && pk.aktivni) nahled = '<p class="mezera"><b>💀 Padlo vám: ' + e(pk.nazev) + '</b><br>' + e(pk.text) + '</p>';
      }
      if (d.typ === 'pasivni') btn = '<p class="tlumeny mezera">✅ Aktivní sama od sebe, nic nemačkejte.</p>';
      else if (d.typ === 'pred_splnenim') btn = '<button class="btn siroke ' + (k.armed ? 'sekundarni' : '') + '" data-a="pripravit" data-uid="' + k.uid + '" data-armed="' + (k.armed ? '0' : '1') + '">' + (k.armed ? 'Zrušit aktivaci' : 'Aktivovat na další úkol') + '</button>';
      else btn = '<button class="btn siroke ' + (d.typ === 'utok' ? 'nebezpeci' : '') + '" data-a="pouzit" data-uid="' + k.uid + '"' + (f.hraje ? '' : ' disabled') + '>' + (d.typ === 'utok' ? 'Vybrat oběť' : 'Použít') + '</button>';
      h += '<div class="box karta-vyhody ' + (k.armed ? 'armed' : '') + '"><div class="ikona">' + d.ikona + '</div><div class="obsah"><h3>' + e(d.nazev) + '</h3><p>' + e(L.popisKarty(d)) + '</p>' + nahled + btn + '</div></div>';
    });
    if (t.bets.length) {
      h += '<h2>Vaše sázky</h2>' + t.bets.map(function (b) {
        var drzime = L.drzitel(S, b.province) === t.id;
        return '<div class="box">🎲 ' + prov(b.province).cislo + '. ' + e(prov(b.province).nazev) + ' · +' + b.hodnota + ' b. <b>' + (drzime ? '(zatím vychází ✔)' : '(zatím nevychází)') + '</b></div>';
      }).join('');
    }
    return h;
  }

  /* Schematická mapa: trojúhelník uprostřed, kolem 6 výsečí mezi konečnými metra. */
  function mapa() {
    var F = '215,112', Mz = '215,188', Mu = '145,150', Le = '232,14', CM = '350,72', DH = '350,208', Ha = '262,288', Zl = '22,232', NM = '22,78';
    var tvary = {
      p1: [[F, Mz, Mu], 192, 155], p2: [[Le, CM, F], 266, 70], p3: [[CM, DH, Mz, F], 285, 146], p4: [[DH, Ha, Mz], 260, 232],
      p5: [[Ha, Zl, Mu, Mz], 160, 222], p6: [[Zl, NM, Mu], 64, 155], p7: [[NM, Le, F, Mu], 150, 82]
    };
    var h = '<svg class="mapa" viewBox="0 0 372 308" role="img" aria-label="Schéma provincií">';
    var popisky = '';
    window.PROVINCIE.forEach(function (p) {
      var g = tvary[p.id], d = L.drzitel(S, p.id), barva = d ? S.teams[d].color : '#cbd4e1';
      h += '<polygon class="sektor" data-a="naProvincii" data-id="' + p.id + '" points="' + g[0].join(' ') + '" fill="' + barva + '" fill-opacity="' + (d ? 0.85 : 1) + '"/>';
      popisky += '<g pointer-events="none"><circle cx="' + g[1] + '" cy="' + (g[2] - 5) + '" r="13" fill="#fff"/><text x="' + g[1] + '" y="' + g[2] + '" text-anchor="middle" font-size="15" font-weight="900" fill="#0b1220">' + p.cislo + '</text></g>';
    });
    function cara(b, body) { return '<polyline pointer-events="none" fill="none" stroke="' + b + '" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" points="' + body.join(' ') + '"/>'; }
    h += cara('#00a562', [NM, Mu, Mz, DH]) + cara('#f8b322', [Zl, Mu, F, CM]) + cara('#e2231a', [Le, F, Mz, Ha]) + popisky;
    [['Letňany', 238, 12, 'start'], ['Černý Most', 368, 60, 'end'], ['Depo Hostivař', 368, 228, 'end'], ['Háje', 270, 303, 'start'], ['Zličín', 4, 252, 'start'], ['Motol', 4, 66, 'start'],
     ['Florenc', 221, 108, 'start'], ['Muzeum', 214, 205, 'end'], ['Můstek', 141, 141, 'end']].forEach(function (s) {
      h += '<text x="' + s[1] + '" y="' + s[2] + '" text-anchor="' + s[3] + '" font-size="12" font-weight="800" fill="#0b1220" stroke="#fff" stroke-width="3" paint-order="stroke" pointer-events="none">' + s[0] + '</text>';
    });
    return h + '</svg>';
  }

  function seznamProvincii(mujId) {
    var c = L.cfg(S);
    return window.PROVINCIE.map(function (p) {
      var l = L.vProvincii(S, p.id), vede = l[0], drz = vede && S.teams[vede.teamId];
      var remiza = l.length > 1 && l[1].n === vede.n;
      var h = '<div class="box" id="' + p.id + '"><div class="prov-hlava"><div class="cislo" ' + (drz ? 'style="background:' + e(drz.color) + ';color:#fff"' : '') + '>' + p.cislo + '</div><div><h3>' + e(p.nazev) + '</h3><div class="tlumeny">' + e(p.hranice) + '</div></div></div>';
      if (!drz) return h + '<div class="drzi tlumeny">Zatím nikdo · +' + c.bonusProvincie + ' b. čeká</div></div>';
      h += '<div class="drzi">👑 Drží: ' + e(drz.name) + (remiza ? ' 🛡️ <span class="tlumeny">(remíza – byli tam dřív)</span>' : '') + '</div><div class="vliv">';
      h += l.map(function (x) { var t = S.teams[x.teamId]; return '<div class="' + (x.teamId === mujId ? 'moje' : '') + '">' + puntik(t.color) + '<span>' + e(t.name) + ' <span class="tlumeny">od ' + hodiny(x.t) + '</span></span><b>' + x.n + '</b></div>'; }).join('');
      return h + '</div></div>';
    }).join('');
  }

  function tabulkaPoradi(f, mujId) {
    var c = L.cfg(S), rows = L.zebricek(S, ted()), h = '';
    if (f.id === 'zmrazeno' || f.id === 'konec') {
      h += '<div class="box mraz"><h3>❄️ Tabulka bodů je zmrazená</h3><p>Body ostatních ukazují stav v ' + hodiny(f.freezeAt) + '. Provincie běží dál živě.' + (mujId ? ' Vaše skutečné body: <b>' + L.body(S.teams[mujId]) + '</b>.' : '') + '</p></div>';
    } else if (f.id === 'bezi') {
      h += '<p class="tlumeny" style="margin-bottom:10px">Tabulka zamrzne v ' + hodiny(f.freezeAt) + '. Bonusy za provincie (+' + c.bonusProvincie + ') se přičtou až na konci.</p>';
    } else if (f.id === 'vysledky') {
      h += '<div class="box pripraveno">🏆 Konečné výsledky včetně bonusů za provincie</div>';
    }
    if (!rows.length) return h + '<div class="box">Zatím žádné týmy.</div>';
    return h + rows.map(function (r) {
      var d = r.detail;
      var pod = d ? 'úkoly ' + d.ukoly + ' · karty ' + d.karty + ' · výměny a postihy ' + d.vymeny + ' · úpravy ' + d.admin + ' · provincie ' + d.provincie + '× = ' + d.zaProvincie + ' · sázky ' + d.sazky
        : 'drží provincie: ' + r.provincie;
      var medaile = f.id === 'vysledky' && r.poradi <= 3 ? ['🥇', '🥈', '🥉'][r.poradi - 1] : r.poradi + '.';
      return '<div class="zebr ' + (r.teamId === mujId ? 'moje' : '') + '"><div class="misto">' + medaile + '</div>' + puntik(r.color) + '<div class="jm">' + e(r.name) + '<small>' + pod + '</small></div><div class="pts">' + r.body + '</div></div>';
    }).join('');
  }

  function tabMapa(t, f) {
    var h = '<div class="prepinac"><button data-a="pohled" data-id="provincie" class="' + (pohled === 'provincie' ? 'akt' : '') + '">Provincie</button><button data-a="pohled" data-id="poradi" class="' + (pohled === 'poradi' ? 'akt' : '') + '">Pořadí ' + (f.id === 'zmrazeno' || f.id === 'konec' ? '❄️' : '') + '</button></div>';
    if (pohled === 'poradi') return h + tabulkaPoradi(f, t.id);
    return h + '<div class="box">' + mapa() + '<p class="tlumeny">Barva = kdo provincii právě drží. Ťukni na ni pro detail.</p></div>' + seznamProvincii(t.id);
  }

  /* ---- Pravidla: výchozí texty (organizátor je může v aplikaci upravit) ------ */
  function pravidlaVychozi() {
    return [
      { id: 'zakaz', styl: 'zakaz', nadpis: '🚫 PŘÍSNÝ ZÁKAZ POUŽÍVÁNÍ AI PŘI HŘE', text: 'Platí po celou dobu hry. Nepoužívejte chatboty ani jiné AI nástroje.' },
      { id: 'sraz', styl: 'pozor', nadpis: '🚆 Sraz před odjezdem vlaku', text: '**Kde:** {srazMisto}\n**Kdy:** {srazCas}\n\n{vlakInfo}\n\n**Penalizace za zpoždění: −{penaleZaMinutu} b. za každou započatou minutu.**' },
      { id: 'pomucky', styl: '', nadpis: '✅ Povolené pomůcky', text: '- Mapy.cz\n- IDOS a PID Lítačka' },
      { id: 'ukoly', styl: '', nadpis: '🎯 Úkoly', text: '- Máte vždy 3 úkoly: lehký, střední a těžký. Když kategorie dojde, přijde úkol z jiné.\n- Po splnění ťukněte na „Splněno“ a vyberte provincii, kde jste úkol dokončili.\n- Fotky a videa posílejte do {skupinaProFotky}.\n- Výměna úkolu stojí {cenaVymeny} b. a nepočítá se do zisku karty.\n- Za každé {ukoluNaKartu} splněné úkoly dostanete náhodnou kartu.' },
      { id: 'provincie', styl: '', nadpis: '🗺️ Provincie', text: 'Praha je rozdělená linkami metra A, B a C na 7 provincií. Hranice si hlídejte v Mapy.cz.\n\n{seznamProvincii}\n\nSplněný úkol = +{vlivZaUkol} vliv v dané provincii. Drží ji tým s nejvyšším vlivem.\n\n**Remíza – obránce drží:** kdo daného počtu dosáhl první, ten provincii drží. Musíte ho překonat, dorovnat nestačí.\n\nKaždá držená provincie na konci hry = **+{bonusProvincie} bodů**.' },
      { id: 'karty', styl: '', nadpis: '🃏 Karty', text: '{seznamKaret}' },
      { id: 'prokleti', styl: '', nadpis: '💀 Prokleté úkoly', text: 'Prokletí dorazí do slotu po vašem příštím splněném úkolu. Je za méně bodů a nejde vyměnit za body (jen kartou Mulligan). Tým může mít nejvýš {maxProkleti} prokletí najednou.' },
      { id: 'zmrazeni', styl: '', nadpis: '❄️ Zmrazení tabulky', text: '{zmrazeniMinut} minut před koncem zamrzne veřejné pořadí bodů. Vlastní body vidíte dál a provincie zůstávají živé až do konce.' },
      { id: 'bezpecnost', styl: '', nadpis: '⚠️ Bezpečnost', text: window.BEZPECNOST.map(function (x) { return '- ' + x; }).join('\n') }
    ];
  }
  function pravidlaPromenne(f) {
    var c = L.cfg(S), v = {};
    Object.keys(c).forEach(function (k) { v[k] = typeof c[k] === 'boolean' ? (c[k] ? 'ano' : 'ne') : c[k]; });
    v.srazCas = c.srazCas || (f.end ? hodiny(f.end) : 'upřesní organizátor');
    v.konecHry = f.end ? hodiny(f.end) : '(čas konce ještě není nastaven)';
    v.zmrazeniCas = f.end ? hodiny(f.freezeAt) : '(čas zmrazení ještě není nastaven)';
    v.seznamProvincii = window.PROVINCIE.map(function (p) { return '- **' + p.cislo + '. ' + p.nazev + '** – ' + p.hranice; }).join('\n');
    v.seznamKaret = L.karty(S).filter(function (k) { return k.aktivni; }).map(function (k) { return '- ' + k.ikona + ' **' + k.nazev + '**: ' + L.popisKarty(k); }).join('\n');
    return v;
  }
  /* Výchozí sekce (případně upravené v aplikaci) a za nimi sekce přidané organizátorem. */
  function pravidlaSekce() {
    var r = S.rules || {};
    var l = pravidlaVychozi().map(function (d) {
      var ed = r[d.id] || {};
      return { id: d.id, styl: d.styl, nadpis: ed.nadpis || d.nadpis, text: ed.text || d.text, skryta: !!ed.skryta, vlastni: false, upraveno: !!r[d.id] };
    });
    Object.keys(r).filter(function (id) { return r[id].vlastni; }).sort(function (a, b) { return (r[a].poradi || 0) - (r[b].poradi || 0); }).forEach(function (id) {
      l.push({ id: id, styl: '', nadpis: r[id].nadpis || 'Bez názvu', text: r[id].text || '', skryta: !!r[id].skryta, vlastni: true, upraveno: true });
    });
    return l;
  }
  function dosad(text, v) { return text.replace(/\{(\w+)\}/g, function (m, k) { return Object.prototype.hasOwnProperty.call(v, k) ? String(v[k]) : m; }); }
  function mdHtml(raw) {
    var out = '', ul = [], p = [];
    function inl(x) { return e(x).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>'); }
    function odstavec() { if (p.length) { out += '<p>' + p.join('<br>') + '</p>'; p = []; } }
    function seznam() { if (ul.length) { out += '<ul>' + ul.map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ul>'; ul = []; } }
    String(raw).split('\n').forEach(function (r) {
      r = r.replace(/\s+$/, '');
      if (/^\s*[-•] /.test(r)) { odstavec(); ul.push(inl(r.replace(/^\s*[-•] /, ''))); }
      else if (!r.trim()) { odstavec(); seznam(); }
      else { seznam(); p.push(inl(r)); }
    });
    odstavec(); seznam();
    return out;
  }
  function vykresliSekci(sec, v) {
    return '<div class="box ' + sec.styl + '"><h3 style="margin-bottom:6px">' + e(sec.nadpis) + '</h3>' + mdHtml(dosad(sec.text, v)) + '</div>';
  }
  function boxSraz(f) {
    var sec = pravidlaSekce().find(function (x) { return x.id === 'sraz'; });
    return sec && !sec.skryta ? vykresliSekci(sec, pravidlaPromenne(f)) : '';
  }

  function tabInfo(f) {
    var v = pravidlaPromenne(f);
    return pravidlaSekce().filter(function (x) { return !x.skryta; }).map(function (x) { return vykresliSekci(x, v); }).join('') +
      '<div class="sloupec"><button class="btn sekundarni" data-a="kostka" data-n="1">🎲 Hodit kostkou</button><button class="btn sekundarni" data-a="kostka" data-n="2">🎲🎲 Hodit dvěma</button><button class="btn sekundarni" data-a="adminVstup">🔑 Organizátor</button><button class="btn nebezpeci" data-a="odhlasit">Odhlásit tým z tohoto telefonu</button></div>';
  }

  /* ---- Dialogy hry --------------------------------------------------------- */
  function sheetSplnit(i) {
    var t = S.teams[teamId], x = t.slots[i], u = L.ukol(S, x.ukol), c = L.cfg(S);
    var vybrane = [], povoleno = !x.prokl || c.kartyNaProklete;
    if (povoleno) t.cards.forEach(function (k) { if (k.armed && vybrane.length < c.maxKaretNaUkol) vybrane.push(k.uid); });
    otevri({
      prov: null, bonus: false, karty: vybrane,
      html: function () {
        var me = this, tm = S.teams[teamId];
        var pouzitelne = povoleno && c.maxKaretNaUkol > 0 ? tm.cards.filter(function (k) { var d = L.karta(S, k.id); return d && d.typ === 'pred_splnenim'; }) : [];
        var b = u.body + (me.bonus && u.bonus ? u.bonus.body : 0), v = c.vlivZaUkol;
        pouzitelne.forEach(function (k) { if (me.karty.indexOf(k.uid) < 0) return; var d = L.karta(S, k.id); if (d.akce === 'nasobic') b *= d.hodnota; if (d.akce === 'vliv') v = Math.max(v, d.hodnota); });
        return '<h2>Splněno: ' + e(u.nazev) + '</h2><p><b>Kde jste úkol dokončili?</b> (povinné)</p><div class="mezera">' +
          window.PROVINCIE.map(function (p) { return '<button class="volba ' + (me.prov === p.id ? 'vybrano' : '') + '" data-a="volbaProv" data-id="' + p.id + '"><span class="cislo">' + p.cislo + '</span><span>' + e(p.nazev) + '<small>' + e(p.hranice) + '</small></span></button>'; }).join('') + '</div>' +
          (u.bonus ? '<h2 class="mezera">Bonus</h2><button class="volba ' + (me.bonus ? 'vybrano' : '') + '" data-a="volbaBonus">' + (me.bonus ? '☑' : '☐') + ' <span>' + e(u.bonus.text) + '<small>+' + u.bonus.body + ' b.</small></span></button>' : '') +
          (pouzitelne.length ? '<h2 class="mezera">Použít kartu (nepovinné)</h2>' + pouzitelne.map(function (k) { var d = L.karta(S, k.id), on = me.karty.indexOf(k.uid) >= 0; return '<button class="volba ' + (on ? 'vybrano' : '') + '" data-a="volbaKarta" data-uid="' + k.uid + '">' + (on ? '☑' : '☐') + ' <span>' + d.ikona + ' ' + e(d.nazev) + '<small>' + e(L.popisKarty(d)) + '</small></span></button>'; }).join('') : '') +
          '<div class="box mezera"><b>Získáte: +' + Math.round(b) + ' b. a +' + v + ' vliv</b></div>' + tlacitka(me.prov ? '✔ Potvrdit' : 'Vyber provincii', 'hlavni', !me.prov);
      },
      potvrdit: function () {
        var maji = S.teams[teamId].cards.map(function (k) { return k.uid; });
        akce({ typ: 'splnit', teamId: teamId, slot: i, ukol: x.ukol, province: this.prov, bonus: this.bonus, karty: this.karty.filter(function (k) { return maji.indexOf(k) >= 0; }) });
      }
    });
  }

  function sheetPouzit(uid) {
    var t = S.teams[teamId], k = t.cards.find(function (x) { return x.uid === uid; }); if (!k) return;
    var d = L.karta(S, k.id);
    function poslat(extra) { akce(Object.assign({ typ: 'pouzitKartu', teamId: teamId, uid: uid }, extra)); }
    if (d.akce === 'body') return potvrd(d.nazev, L.popisKarty(d), 'Použít', function () { poslat(); });
    if (d.akce === 'mulligan') return potvrd(d.nazev, 'Opravdu zahodit všechny 3 úkoly a rozdat nové?', 'Rozdat nové', function () { poslat(); });
    var utok = d.akce === 'prokleti';
    var cur = null;
    if (utok) {
      cur = k.prokl ? L.ukol(S, k.prokl) : null;
      if (!cur || !cur.prokl || !cur.aktivni) return akce({ typ: 'losujProkleti', teamId: teamId, uid: uid }, function () { sheetPouzit(uid); });
    }
    otevri({
      volba: null,
      html: function () {
        var me = this, tm = S.teams[teamId], l;
        if (utok) {
          var max = L.cfg(S).maxProkleti;
          l = tymy().filter(function (x) { return x.id !== teamId; }).map(function (x) {
            var plny = L.pocetProkleti(x) >= max, videl = x.curseSeen && x.curseSeen[cur.id];
            return '<button class="volba ' + (me.volba === x.id ? 'vybrano' : '') + '" data-a="volbaCil" data-id="' + x.id + '"' + (plny ? ' disabled' : '') + '>' + puntik(x.color) + '<span>' + e(x.name) + (plny ? '<small>už má prokletí</small>' : videl ? '<small>tohle prokletí už jednou dostali</small>' : '') + '</span></button>';
          }).join('') || '<div class="box">Žádný jiný tým zatím nehraje.</div>';
        } else {
          l = window.PROVINCIE.filter(function (p) {
            if (d.akce === 'vysadek') return tm.done.some(function (z) { return z.province === p.id; });
            return !tm.bets.some(function (b) { return b.province === p.id; });
          }).map(function (p) { return '<button class="volba ' + (me.volba === p.id ? 'vybrano' : '') + '" data-a="volbaCil" data-id="' + p.id + '"><span class="cislo">' + p.cislo + '</span><span>' + e(p.nazev) + '<small>' + e(p.hranice) + '</small></span></button>'; }).join('') || '<div class="box">Nejdřív musíte v některé provincii splnit úkol.</div>';
        }
        var ukazka = utok ? '<article class="ukol prokl"><div class="pas"><span>💀 PROKLETÍ, které pošleš</span><span>' + cur.body + ' b.</span></div><div class="telo"><h3>' + e(cur.nazev) + '</h3><p class="zadani">' + e(cur.text) + '</p>' + (cur.postih ? '<p class="bonusek">Když se nepovede: −' + cur.postih + ' b.</p>' : '') + '</div></article><h2>Komu ho pošleš?</h2>' : '<p class="tlumeny" style="margin-bottom:12px">' + e(L.popisKarty(d)) + '</p>';
        return '<h2>' + d.ikona + ' ' + e(d.nazev) + '</h2>' + ukazka + l + tlacitka(utok ? '💀 Poslat' : 'Použít', utok ? 'nebezpeci' : 'hlavni', !me.volba);
      },
      potvrdit: function () { poslat(utok ? { cil: this.volba, ukol: cur.id } : { province: this.volba }); }
    });
  }

  function sheetKostka(n) {
    function hod() { var a = []; for (var i = 0; i < n; i++) a.push(1 + Math.floor(Math.random() * 6)); return a; }
    otevri({ h: hod(), html: function () {
      return '<h2>🎲 Hod</h2><div class="box"><div class="kostka">' + this.h.map(function (x) { return '⚀⚁⚂⚃⚄⚅'[x - 1]; }).join('') + '</div><h3 style="text-align:center">Celkem: ' + this.h.reduce(function (a, b) { return a + b; }, 0) + '</h3></div>' + tlacitka('Hodit znovu', 'hlavni');
    }, potvrdit: function () { this.h = hod(); vykresliSheet(); } });
  }

  /* ---- Organizátor --------------------------------------------------------- */
  function vstupAdmin() {
    if (admin) { obrazovka = 'admin'; zavri(); $app.innerHTML = ''; render(); return; }
    if (S && document.getElementById('jmeno') && L.slug(document.getElementById('jmeno').value) === L.slug(window.ADMIN.tajnyNazevTymu)) return povolAdmin();
    otevri({ html: function () { return '<h2>🔑 Organizátor</h2><label class="pole">PIN<input id="pin" type="password" inputmode="numeric" autocomplete="off"></label>' + tlacitka('Vstoupit', 'hlavni'); },
      potvrdit: function () { if (document.getElementById('pin').value === String(window.ADMIN.pin)) povolAdmin(); else toast('Špatný PIN.', true); } });
  }
  function povolAdmin() { admin = true; P.pis('hra_admin', '1'); obrazovka = 'admin'; zavri(); $app.innerHTML = ''; render(); window.scrollTo(0, 0); }

  function renderAdmin() {
    var f = L.faze(S, ted());
    var nazvy = { nenastaveno: 'Čas není nastaven', pred: 'Před startem', bezi: 'Hra běží', zmrazeno: 'Běží, veřejná tabulka zmrazena', konec: 'Skončila, výsledky skryté', vysledky: 'Výsledky odhaleny' };
    var radky = tymy().map(function (t) { var v = L.vysledek(S, t.id); return { t: t, v: v }; }).sort(function (a, b) { return b.v.celkem - a.v.celkem; });
    $app.innerHTML = '<header class="hlava"><div class="radek"><div class="tym-jmeno">🔑 Organizátor</div><button class="btn sekundarni maly" data-a="adminZpet">Zpět do hry</button></div><div class="radek"><div class="odpocet" id="odpocet">' + textOdpoctu(f) + '</div><span class="stitek-faze">' + nazvy[f.id] + '</span></div></header>' + pruhy() +
      '<main class="bez-navigace"><h2>Čas hry</h2><div class="box"><p>Start: <b>' + (f.start ? new Date(f.start).toLocaleString('cs-CZ') : '–') + '</b></p><p>Konec: <b>' + (f.end ? new Date(f.end).toLocaleString('cs-CZ') : '–') + '</b></p><p>Zmrazení: <b>' + (f.end ? hodiny(f.freezeAt) : '–') + '</b></p>' +
      '<div class="mrizka mezera"><button class="btn" data-a="adminStart">▶ Spustit teď</button><button class="btn sekundarni" data-a="adminCasy">🕒 Nastavit časy</button></div>' +
      '<button class="btn siroke mezera ' + (S.game.revealed ? 'sekundarni' : 'hlavni') + '" data-a="adminOdhalit">' + (S.game.revealed ? 'Skrýt výsledky' : '🏆 Odhalit výsledky všem') + '</button></div>' +
      '<h2>Skutečné skóre (vidíš jen ty)</h2>' + (radky.map(function (r, i) {
        return '<button class="zebr" style="width:100%;text-align:left" data-a="adminTym" data-id="' + r.t.id + '"><span class="misto">' + (i + 1) + '.</span>' + puntik(r.t.color) + '<span class="jm">' + e(r.t.name) + '<small>body ' + L.body(r.t) + ' + provincie ' + r.v.zaProvincie + ' + sázky ' + r.v.sazky + ' · splněno ' + r.t.doneCount + (L.pocetProkleti(r.t) ? ' · 💀' : '') + '</small></span><span class="pts">' + r.v.celkem + '</span></button>';
      }).join('') || '<div class="box">Zatím se nikdo nepřihlásil.</div>') +
      '<p class="tlumeny">Ťukni na tým pro úpravu bodů, vlivu a karet.</p>' +
      '<h2>Nastavení</h2><div class="sloupec"><button class="btn sekundarni" data-a="adminPromenne">⚙️ Všechny proměnné</button><button class="btn sekundarni" data-a="adminUkoly">📝 Úkoly a bodování</button><button class="btn sekundarni" data-a="adminKarty">🃏 Karty a šance na ně</button><button class="btn sekundarni" data-a="adminPravidla">📖 Texty pravidel</button></div>' +
      '<h2>Provincie</h2><div class="box">' + mapa() + '</div>' + seznamProvincii(null) +
      '<h2>Nebezpečná zóna</h2><div class="sloupec"><button class="btn nebezpeci" data-a="adminReset">🗑 Resetovat hru</button><button class="btn sekundarni" data-a="adminOdejit">Odhlásit organizátora</button></div><p class="tlumeny mezera" style="text-align:center">Verze aplikace: ' + e(VERZE) + '</p></main>';
  }

  function sheetCasy() {
    var c = L.cfg(S), start = S.game.start || Math.ceil(ted() / 900000) * 900000, end = S.game.end || start + c.delkaHryMinut * 60000;
    otevri({ html: function () { return '<h2>🕒 Časy hry</h2><label class="pole">Start<input id="casStart" type="datetime-local" value="' + proInput(start) + '"></label><label class="pole">Konec (dojezd na nádraží)<input id="casKonec" type="datetime-local" value="' + proInput(end) + '"></label>' + tlacitka('Uložit', 'hlavni'); },
      potvrdit: function () {
        var a = new Date(document.getElementById('casStart').value).getTime(), b = new Date(document.getElementById('casKonec').value).getTime();
        if (!a || !b) return toast('Vyplň oba časy.', true);
        akce({ typ: 'adminCas', start: a, end: b });
      } });
  }

  function sheetTym(id) {
    otevri({ html: function () {
      var t = S.teams[id]; if (!t) return '<h2>Tým neexistuje</h2>' + tlacitka();
      var c = L.cfg(S), v = L.vysledek(S, id);
      return '<h2>' + e(t.name) + '</h2><div class="box">Body teď: <b>' + L.body(t) + '</b> · s provinciemi a sázkami: <b>' + v.celkem + '</b></div>' +
        '<div class="box"><h3>Úprava bodů</h3><label class="pole mezera">Počet (záporný = trest)<input id="adjD" type="number" inputmode="numeric" placeholder="-10"></label><div class="mrizka"><button class="btn sekundarni" data-a="adjZnamenko">+ / −</button><button class="btn" data-a="adjUloz">Zapsat</button></div><label class="pole mezera">Důvod<input id="adjR" placeholder="oprava překlepu"></label></div>' +
        '<div class="box"><h3>🚆 Pozdní příchod</h3><label class="pole mezera">Minut zpoždění (−' + c.penaleZaMinutu + ' b./min)<input id="pozdeM" type="number" min="0" inputmode="numeric"></label><button class="btn nebezpeci siroke" data-a="adjPozde">Udělit penalizaci</button></div>' +
        '<div class="box"><h3>Vliv v provinciích</h3>' + window.PROVINCIE.map(function (p) { var n = ((S.influence[p.id] || {})[id] || []).length; return '<div class="vliv"><div><span>' + p.cislo + '. ' + e(p.nazev) + '</span><b>' + n + '</b><button class="btn sekundarni maly" data-a="adjVliv" data-p="' + p.id + '" data-d="-1">−1</button><button class="btn sekundarni maly" data-a="adjVliv" data-p="' + p.id + '" data-d="1">+1</button></div></div>'; }).join('') + '</div>' +
        '<div class="box"><h3>Karty (' + t.cards.length + ')</h3><p class="tlumeny">' + (t.cards.map(function (k) { return e(L.karta(S, k.id).nazev); }).join(', ') || 'žádné') + '</p><label class="pole mezera">Přidat kartu<select id="adjK"><option value="">náhodnou</option>' + L.karty(S).map(function (k) { return '<option value="' + k.id + '">' + e(k.nazev) + '</option>'; }).join('') + '</select></label><button class="btn siroke" data-a="adjKarta">Přidat</button></div>' +
        '<div class="sloupec"><button class="btn sekundarni" data-a="adjHistorie">📜 Historie týmu</button>' + (L.pocetProkleti(t) ? '<button class="btn sekundarni" data-a="adjProkleti">Zrušit prokletí</button>' : '') + '<button class="btn nebezpeci" data-a="adjSmaz">Smazat tým</button></div>' + tlacitka();
    }, tym: id });
  }
  function adminTymAkce(a) {
    var id = sheet.tym; a.teamId = id;
    akce(a, function (r) { toast(r.zprava || 'Hotovo.'); sheetTym(id); });
  }

  function sheetPromenne() {
    var c = L.cfg(S), skupina = '', h = '';
    window.PROMENNE.forEach(function (p) {
      if (p.skupina !== skupina) { skupina = p.skupina; h += '<h2 class="mezera">' + e(skupina) + '</h2>'; }
      if (typeof p.hodnota === 'boolean') h += '<label class="zaskrt"><input type="checkbox" data-klic="' + p.klic + '"' + (c[p.klic] ? ' checked' : '') + '>' + e(p.popis) + '</label>';
      else h += '<label class="pole">' + e(p.popis) + '<input data-klic="' + p.klic + '" type="' + (typeof p.hodnota === 'number' ? 'number" min="0" step="any' : 'text') + '" value="' + e(c[p.klic]) + '"></label>';
    });
    otevri({ html: function () { return '<h2>⚙️ Všechny proměnné</h2>' + h + '<button class="btn sekundarni siroke" data-a="promenneVychozi">Obnovit hodnoty ze souboru</button>' + tlacitka('Uložit', 'hlavni'); },
      potvrdit: function () {
        var v = {};
        $sheet.querySelectorAll('[data-klic]').forEach(function (i) { v[i.dataset.klic] = i.type === 'checkbox' ? i.checked : i.value; });
        akce({ typ: 'adminNastaveni', hodnoty: v });
      } });
  }

  function sheetUkoly() {
    otevri({ html: function () {
      function r(u) { return '<button class="volba" data-a="adminUkol" data-id="' + u.id + '"><span style="flex:1">' + (u.aktivni ? '' : '🚫 ') + e(u.nazev) + '<small>' + e(u.text) + '</small></span><b>' + u.body + '</b></button>'; }
      return '<h2>📝 Úkoly</h2><button class="btn siroke" data-a="ukolNovy">➕ Přidat nové úkoly</button>' + Object.keys(window.KATEGORIE).map(function (k) { var l = L.ukoly(S).filter(function (u) { return u.kat === k; }); return '<h2 class="mezera">' + window.KATEGORIE[k].nazev + ' (' + l.filter(function (u) { return u.aktivni; }).length + ' aktivních)</h2>' + l.map(r).join(''); }).join('') + '<h2 class="mezera">💀 Prokleté</h2>' + L.prokleteUkoly(S).map(r).join('') + tlacitka();
    } });
  }
  function sheetUkolNovy() {
    otevri({ html: function () {
      return '<h2>➕ Nové úkoly</h2><label class="pole">Kategorie<select id="nK"><option value="lehky">Lehký</option><option value="stredni">Střední</option><option value="tezky">Těžký</option><option value="prokleti">💀 Prokletý</option></select></label>' +
        '<label class="pole">Body za každý z nich<input id="nB" type="number" min="0" value="20"></label>' +
        '<label class="pole">Úkoly – každý na nový řádek<textarea id="nT" rows="8" placeholder="Pozdrav pět lidí\nHolubí tanec: Natoč 10s video, jak tančíš s holubem."></textarea></label>' +
        '<p class="tlumeny">Řádek může být jen zadání, nebo <b>Název: zadání</b>. Doporučené body: lehký 10–15, střední 20–25, těžký 35–45, prokletý 10–20. Cokoli půjde dál upravit v seznamu úkolů.</p>' + tlacitka('Přidat', 'hlavni');
    }, potvrdit: function () {
      var polozky = document.getElementById('nT').value.split('\n').map(function (r) { return r.trim(); }).filter(Boolean).map(function (r) {
        var i = r.indexOf(': ');
        return i > 0 && i <= 40 ? { nazev: r.slice(0, i), text: r.slice(i + 2) } : { nazev: '', text: r };
      });
      akce({ typ: 'adminUkolNove', kat: document.getElementById('nK').value, body: document.getElementById('nB').value, polozky: polozky }, function (r) { toast(r.zprava); sheetUkoly(); });
    } });
  }
  function sheetUkol(id) {
    var u = L.ukol(S, id);
    otevri({ html: function () {
      return '<h2>' + e(u.nazev) + '</h2><label class="pole">Název<input id="uN" value="' + e(u.nazev) + '"></label><label class="pole">Zadání<textarea id="uT" rows="5">' + e(u.text) + '</textarea></label><label class="pole">Body<input id="uB" type="number" min="0" value="' + u.body + '"></label>' +
        (u.prokl ? '<label class="pole">Postih za nepovedení (0 = nelze vzdát)<input id="uP" type="number" min="0" value="' + (u.postih || 0) + '"></label>' : '<label class="pole">Kategorie<select id="uK">' + Object.keys(window.KATEGORIE).map(function (k) { return '<option value="' + k + '"' + (u.kat === k ? ' selected' : '') + '>' + window.KATEGORIE[k].nazev + '</option>'; }).join('') + '</select></label>') +
        (u.bonus ? '<label class="pole">Body za bonus<input id="uX" type="number" min="0" value="' + u.bonus.body + '"></label>' : '') +
        '<label class="zaskrt"><input id="uA" type="checkbox"' + (u.aktivni ? ' checked' : '') + '>Úkol je aktivní (vypnutý se týmům zdarma nahradí)</label>' + (S.customTasks[id] ? '<button class="btn nebezpeci siroke" data-a="ukolSmaz" data-id="' + id + '">🗑 Smazat tento úkol</button>' : '<button class="btn sekundarni siroke" data-a="ukolVychozi" data-id="' + id + '">Obnovit ze souboru</button>') + tlacitka('Uložit', 'hlavni');
    }, potvrdit: function () {
      function v(x) { return document.getElementById(x); }
      var p = { nazev: v('uN').value.trim() || u.nazev, text: v('uT').value.trim() || u.text, body: Math.max(0, Number(v('uB').value) || 0), aktivni: v('uA').checked };
      if (u.prokl) p.postih = Math.max(0, Number(v('uP').value) || 0); else p.kat = v('uK').value;
      if (u.bonus) p.bonus = { text: u.bonus.text, body: Math.max(0, Number(v('uX').value) || 0) };
      akce({ typ: 'adminUkol', id: id, patch: p }, function (r) { toast(r.zprava); sheetUkoly(); });
    } });
  }
  function sheetKartyAdmin() {
    otevri({ html: function () {
      var l = L.karty(S), celkem = l.reduce(function (a, k) { return a + (k.aktivni ? Number(k.vaha) : 0); }, 0);
      return '<h2>🃏 Karty</h2>' + l.map(function (k) { return '<button class="volba" data-a="adminKartaDef" data-id="' + k.id + '"><span style="flex:1">' + (k.aktivni ? '' : '🚫 ') + k.ikona + ' ' + e(k.nazev) + '<small>' + e(L.popisKarty(k)) + '</small></span><b>' + (k.aktivni && celkem ? Math.round(100 * k.vaha / celkem) : 0) + ' %</b></button>'; }).join('') + tlacitka();
    } });
  }
  function sheetKartaDef(id) {
    var k = L.karta(S, id);
    otevri({ html: function () { return '<h2>' + k.ikona + ' ' + e(k.nazev) + '</h2><label class="pole">Název karty<input id="kN" maxlength="40" value="' + e(k.nazev) + '"></label><label class="pole">Ikona (jeden emoji)<input id="kI" maxlength="8" value="' + e(k.ikona) + '"></label><label class="pole">Popis (za <b>{h}</b> se dosadí hodnota)<textarea id="kP" rows="4">' + e(k.popis) + '</textarea></label><label class="pole">Váha (šance na vylosování)<input id="kV" type="number" min="0" step="any" value="' + k.vaha + '"></label><label class="pole">Hodnota (dosadí se do popisu)<input id="kH" type="number" min="0" value="' + k.hodnota + '"></label><label class="zaskrt"><input id="kA" type="checkbox"' + (k.aktivni ? ' checked' : '') + '>Karta se losuje</label><button class="btn sekundarni siroke" data-a="kartaVychozi" data-id="' + id + '">Obnovit ze souboru</button>' + tlacitka('Uložit', 'hlavni'); },
      potvrdit: function () { akce({ typ: 'adminKartaDef', id: id, patch: { nazev: document.getElementById('kN').value.trim() || k.nazev, ikona: document.getElementById('kI').value.trim() || k.ikona, popis: document.getElementById('kP').value.trim() || k.popis, vaha: Math.max(0, Number(document.getElementById('kV').value) || 0), hodnota: Math.max(0, Number(document.getElementById('kH').value) || 0), aktivni: document.getElementById('kA').checked } }, function (r) { toast(r.zprava); sheetKartyAdmin(); }); } });
  }

  function sheetPravidla() {
    otevri({ html: function () {
      return '<h2>📖 Texty pravidel</h2><button class="btn siroke" data-a="pravidloNove">➕ Přidat novou sekci</button><div class="mezera"></div>' +
        pravidlaSekce().map(function (x) { return '<button class="volba" data-a="pravidloEdit" data-id="' + x.id + '"><span style="flex:1">' + (x.skryta ? '🚫 ' : '') + e(x.nadpis) + '<small>' + (x.vlastni ? 'vlastní sekce' : x.upraveno ? 'výchozí sekce · upraveno' : 'výchozí sekce') + (x.skryta ? ' · skryto' : '') + '</small></span></button>'; }).join('') + tlacitka();
    } });
  }
  function napovedaPravidel() {
    var k = Object.keys(pravidlaPromenne(L.faze(S, ted()))).map(function (x) { return '{' + x + '}'; }).join(' ');
    return '<div class="box tlumeny">Řádek začínající „- “ je odrážka, prázdný řádek odděluje odstavce, <b>**tučně**</b> se píše do dvojitých hvězdiček. Texty ve složených závorkách se dosadí samy, takže při změně čísla v proměnných se pravidla opraví taky.<br><br>Dostupné: ' + e(k) + '</div>';
  }
  function sheetPravidlo(id) {
    var sec = pravidlaSekce().find(function (x) { return x.id === id; }); if (!sec) return;
    otevri({ html: function () {
      return '<h2>Úprava sekce</h2><label class="pole">Nadpis<input id="rN" maxlength="80" value="' + e(sec.nadpis) + '"></label><label class="pole">Text<textarea id="rT" rows="12">' + e(sec.text) + '</textarea></label>' + napovedaPravidel() +
        '<label class="zaskrt"><input id="rS" type="checkbox"' + (sec.skryta ? '' : ' checked') + '>Sekce se hráčům zobrazuje</label>' +
        (sec.vlastni ? '<button class="btn nebezpeci siroke" data-a="pravidloSmaz" data-id="' + id + '">🗑 Smazat sekci</button>' : sec.upraveno ? '<button class="btn sekundarni siroke" data-a="pravidloVychozi" data-id="' + id + '">Obnovit výchozí text</button>' : '') + tlacitka('Uložit', 'hlavni');
    }, potvrdit: function () {
      var t = document.getElementById('rT').value.trim();
      if (!t) return toast('Text nesmí být prázdný. Chceš-li sekci schovat, odškrtni její zobrazování.', true);
      akce({ typ: 'adminPravidlo', id: id, patch: { nadpis: document.getElementById('rN').value.trim() || sec.nadpis, text: t, skryta: !document.getElementById('rS').checked } }, function (r) { toast(r.zprava); sheetPravidla(); });
    } });
  }
  function sheetPravidloNove() {
    otevri({ html: function () {
      return '<h2>➕ Nová sekce pravidel</h2><label class="pole">Nadpis<input id="rN" maxlength="80" placeholder="např. 📸 Fotky a videa"></label><label class="pole">Text<textarea id="rT" rows="10"></textarea></label>' + napovedaPravidel() + tlacitka('Přidat', 'hlavni');
    }, potvrdit: function () {
      akce({ typ: 'adminPravidloNove', nadpis: document.getElementById('rN').value, text: document.getElementById('rT').value }, function (r) { toast(r.zprava); sheetPravidla(); });
    } });
  }

  function sheetReset() {
    otevri({ html: function () { return '<h2>🗑 Resetovat hru</h2><div class="box zakaz">Smaže všechny týmy, body, karty, provincie i časy. Upravené proměnné a úkoly zůstanou.</div><label class="pole">Pro potvrzení napiš RESET<input id="rs" autocomplete="off" autocapitalize="characters"></label>' + tlacitka('Resetovat', 'nebezpeci'); },
      potvrdit: function () { if (document.getElementById('rs').value.trim().toUpperCase() !== 'RESET') return toast('Napiš RESET.', true); akce({ typ: 'adminReset' }); } });
  }

  /* ---- Ovládání ------------------------------------------------------------- */
  var KLIK = {
    pozadi: function (el, ev) { if (ev.target === el && !zaneprazdnen) zavri(); },
    zavrit: function () { zavri(); },
    potvrdit: function () { if (sheet && sheet.potvrdit) sheet.potvrdit(); },
    vstoupit: function (el) { prihlas(el.dataset.name); },
    zalozka: function (el) { zalozka = el.dataset.id; render(); window.scrollTo(0, 0); },
    pohled: function (el) { pohled = el.dataset.id; render(); },
    naProvincii: function (el) { var x = document.getElementById(el.dataset.id); if (x) window.scrollTo({ top: x.getBoundingClientRect().top + window.scrollY - 100, behavior: 'smooth' }); },
    splnit: function (el) { sheetSplnit(Number(el.dataset.slot)); },
    volbaProv: function (el) { sheet.prov = el.dataset.id; vykresliSheet(); },
    volbaBonus: function () { sheet.bonus = !sheet.bonus; vykresliSheet(); },
    volbaKarta: function (el) {
      var u = el.dataset.uid, i = sheet.karty.indexOf(u);
      if (i >= 0) sheet.karty.splice(i, 1);
      else { sheet.karty.push(u); while (sheet.karty.length > L.cfg(S).maxKaretNaUkol) sheet.karty.shift(); }
      vykresliSheet();
    },
    volbaCil: function (el) { sheet.volba = el.dataset.id; vykresliSheet(); },
    vymenit: function (el) {
      var i = Number(el.dataset.slot), x = S.teams[teamId].slots[i], u = L.ukol(S, x.ukol), cena = L.cfg(S).cenaVymeny;
      potvrd('Vyměnit úkol?', '„' + u.nazev + '“ zmizí a už se vám nevrátí. Stojí to ' + cena + ' bodů.', 'Vyměnit (−' + cena + ' b.)', function () { akce({ typ: 'vymenit', teamId: teamId, slot: i, ukol: x.ukol }); }, 'nebezpeci');
    },
    nepovedlo: function (el) {
      var i = Number(el.dataset.slot), x = S.teams[teamId].slots[i], u = L.ukol(S, x.ukol);
      potvrd('Nepovedlo se?', 'Přijdete o ' + u.postih + ' bodů a prokletí zmizí.', 'Potvrdit', function () { akce({ typ: 'nepovedlo', teamId: teamId, slot: i, ukol: x.ukol }); }, 'nebezpeci');
    },
    casovac: function (el) { var i = Number(el.dataset.slot); akce({ typ: 'casovac', teamId: teamId, slot: i, ukol: S.teams[teamId].slots[i].ukol }); },
    kostka: function (el) { sheetKostka(Number(el.dataset.n)); },
    historie: function () { sheetHistorie(teamId); },
    pripravit: function (el) { akce({ typ: 'pripravitKartu', teamId: teamId, uid: el.dataset.uid, armed: el.dataset.armed === '1' }); },
    pouzit: function (el) { sheetPouzit(el.dataset.uid); },
    odhlasit: function () { potvrd('Odhlásit?', 'Stav týmu zůstane uložený. Přihlásíte se znovu stejným názvem.', 'Odhlásit', function () { odhlas(); $app.innerHTML = ''; render(); }, 'nebezpeci'); },

    adminVstup: function () { vstupAdmin(); },
    adminZpet: function () { obrazovka = 'hra'; $app.innerHTML = ''; render(); window.scrollTo(0, 0); },
    adminOdejit: function () { admin = false; P.smaz('hra_admin'); obrazovka = 'hra'; $app.innerHTML = ''; render(); },
    adminStart: function () {
      var m = L.cfg(S).delkaHryMinut;
      potvrd('Spustit hru teď?', 'Start nyní, konec za ' + m + ' minut (v ' + hodiny(ted() + m * 60000) + ').', 'Spustit', function () { var n = ted(); akce({ typ: 'adminCas', start: n, end: n + m * 60000 }); });
    },
    adminCasy: sheetCasy,
    adminOdhalit: function () {
      var ano = !S.game.revealed;
      potvrd(ano ? 'Odhalit výsledky?' : 'Skrýt výsledky?', ano ? 'Všichni uvidí konečné pořadí a hra se uzamkne. Penalizace můžeš zapsat i potom.' : 'Výsledky se znovu skryjí.', ano ? 'Odhalit' : 'Skrýt', function () { akce({ typ: 'adminOdhalit', ano: ano }); });
    },
    adminTym: function (el) { sheetTym(el.dataset.id); },
    adjZnamenko: function () { var i = document.getElementById('adjD'); i.value = String(-(Number(i.value) || 10)); },
    adjUloz: function () { adminTymAkce({ typ: 'adminBody', d: document.getElementById('adjD').value, duvod: document.getElementById('adjR').value.trim() }); },
    adjPozde: function () {
      var m = Math.ceil(Number(document.getElementById('pozdeM').value));
      if (!(m > 0)) return toast('Zadej počet minut.', true);
      adminTymAkce({ typ: 'adminBody', d: -m * L.cfg(S).penaleZaMinutu, duvod: 'Pozdní příchod (' + m + ' min)' });
    },
    adjVliv: function (el) { adminTymAkce({ typ: 'adminVliv', province: el.dataset.p, d: Number(el.dataset.d) }); },
    adjKarta: function () { adminTymAkce({ typ: 'adminKarta', karta: document.getElementById('adjK').value }); },
    adjHistorie: function () { sheetHistorie(sheet.tym); },
    adjProkleti: function () { adminTymAkce({ typ: 'adminZrusProkleti' }); },
    adjSmaz: function () { var id = sheet.tym; potvrd('Smazat tým?', 'Tým „' + S.teams[id].name + '“ i jeho vliv v provinciích zmizí.', 'Smazat', function () { akce({ typ: 'adminSmazTym', teamId: id }); }, 'nebezpeci'); },
    adminPromenne: sheetPromenne,
    promenneVychozi: function () { akce({ typ: 'adminNastaveni', hodnoty: {} }); },
    adminUkoly: sheetUkoly,
    adminUkol: function (el) { sheetUkol(el.dataset.id); },
    ukolNovy: sheetUkolNovy,
    ukolSmaz: function (el) { var id = el.dataset.id; potvrd('Smazat úkol?', 'Úkol zmizí všem týmům (i těm, kdo ho mají právě v ruce).', 'Smazat', function () { akce({ typ: 'adminUkolSmaz', id: id }, function (r) { toast(r.zprava); sheetUkoly(); }); }, 'nebezpeci'); },
    ukolVychozi: function (el) { akce({ typ: 'adminUkol', id: el.dataset.id, patch: null }); },
    adminKarty: sheetKartyAdmin,
    adminKartaDef: function (el) { sheetKartaDef(el.dataset.id); },
    kartaVychozi: function (el) { akce({ typ: 'adminKartaDef', id: el.dataset.id, patch: null }); },
    adminPravidla: sheetPravidla,
    pravidloNove: sheetPravidloNove,
    pravidloEdit: function (el) { sheetPravidlo(el.dataset.id); },
    pravidloVychozi: function (el) { akce({ typ: 'adminPravidlo', id: el.dataset.id, patch: null }, function () { toast('Obnoven výchozí text.'); sheetPravidla(); }); },
    pravidloSmaz: function (el) { var id = el.dataset.id; potvrd('Smazat sekci?', 'Sekce zmizí z pravidel všem hráčům.', 'Smazat', function () { akce({ typ: 'adminPravidlo', id: id, patch: null }, function () { toast('Sekce smazána.'); sheetPravidla(); }); }, 'nebezpeci'); },
    adminReset: sheetReset
  };

  document.addEventListener('click', function (ev) {
    var el = ev.target.closest('[data-a]');
    if (!el || el.disabled) return;
    /* klik uvnitř panelu nesmí propadnout na zatemněné pozadí */
    if (el.dataset.a === 'pozadi' && ev.target !== el) return;
    if (!S && el.dataset.a !== 'zavrit') return;
    if (KLIK[el.dataset.a]) KLIK[el.dataset.a](el, ev);
  });
  document.addEventListener('submit', function (ev) {
    ev.preventDefault();
    if (ev.target.id === 'formLogin') zkusPrihlasit(document.getElementById('jmeno').value);
  });
  document.addEventListener('keydown', function (ev) {
    if (ev.key === 'Enter' && sheet && ev.target.id === 'pin') sheet.potvrdit();
    if (ev.key === 'Escape' && sheet) zavri();
  });

  /* ---- Odpočet -------------------------------------------------------------- */
  function tikCasovace() {
    document.querySelectorAll('[data-konec]').forEach(function (x) {
      var z = Number(x.dataset.konec) - ted();
      x.textContent = z > 0 ? trvani(z) : 'Čas vypršel';
    });
  }
  setInterval(function () {
    if (!S) return;
    var f = L.faze(S, ted());
    if (f.id !== posledniFaze) { posledniFaze = f.id; render(); return; }
    var o = document.getElementById('odpocet');
    if (o) o.textContent = textOdpoctu(f);
    tikCasovace();
  }, 1000);

  /* ---- Start ----------------------------------------------------------------- */
  if (store.rezim === 'firebase') {
    var mezipamet = P.cti('hra_mezipamet');
    if (mezipamet) try { S = L.normalize(JSON.parse(mezipamet)); } catch (err) { S = null; }
  }
  render();
  store.start(function (raw) {
    S = L.normalize(raw);
    cerstvy = true;
    if (store.rezim === 'firebase') P.pis('hra_mezipamet', JSON.stringify(raw || {}));
    posledniFaze = L.faze(S, ted()).id;
    render();
    zkontrolujOznameni();
  }, function (stav) { sit = stav; render(); });
})();
