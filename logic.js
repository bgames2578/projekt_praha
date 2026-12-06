/* ==========================================================================
   HERNÍ LOGIKA (bez vazby na obrazovku ani na Firebase)
   Každá akce vezme celý stav hry, upraví kopii a vrátí ji. Ve Firebase se
   spouští v "transakci", takže když dva telefony kliknou naráz, nic se
   nezapočítá dvakrát.

   STRUKTURA DATABÁZE (uzel "hra"):
   hra/
     seq                     čítač pořadí událostí
     game/ {id,start,end,revealed}
     settings/ {klic: hodnota}          přepsané proměnné z aplikace
     taskEdits/ cardEdits/              úpravy úkolů a karet z aplikace
     teams/<teamId>/
       name, color, created, progress, doneCount
       slots/[0..2] {kat, ukol, prokl, od, timer}
       cards/[]     {uid, id, t, armed}
       used/        {ukolId: true}      co už tým dostal (neopakuje se)
       curseQueue/[] {ukol, od, t}
       curseSeen/   {ukolId: true}
       done/[]      {ukol, nazev, province, t, body, prokl}
       score/[]     {id, t, d, typ, popis}     historie bodů (kvůli zmrazení)
       bets/[]      {province, hodnota, t}
       log/[]       {id, t, typ, text}         oznámení pro telefony týmu
     influence/<provId>/<teamId>/[] {t, s}     jeden záznam = jeden bod vlivu
                                               (t = čas dosažení, s = pořadí)
   ========================================================================== */
(function (root) {
  'use strict';

  var BARVY = ['#1d4ed8', '#c2185b', '#c2410c', '#6d28d9', '#0e7490', '#4d7c0f', '#b91c1c', '#0f766e', '#854d0e', '#334155'];

  function HraChyba(msg) { var e = new Error(msg); e.hra = true; return e; }
  function chyba(msg) { throw HraChyba(msg); }

  function arr(x) {
    if (!x) return [];
    var a = Array.isArray(x) ? x : Object.keys(x).map(function (k) { return x[k]; });
    return a.filter(function (v) { return v !== null && v !== undefined; });
  }
  function kopie(x) { return x === undefined ? undefined : JSON.parse(JSON.stringify(x)); }

  function slug(name) {
    var s = String(name || '').trim().toLowerCase();
    var base = s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
    if (!base) base = Array.from(s).map(function (c) { return c.codePointAt(0).toString(36); }).join('');
    return 't_' + base;
  }

  /* Firebase maže prázdná pole a objekty – tady je doplníme zpátky. */
  function normalize(raw) {
    var s = kopie(raw) || {};
    s.seq = s.seq || 0;
    s.game = s.game || {};
    s.game.id = s.game.id || 'g1';
    s.game.start = s.game.start || 0;
    s.game.end = s.game.end || 0;
    s.game.revealed = !!s.game.revealed;
    s.settings = s.settings || {};
    s.taskEdits = s.taskEdits || {};
    s.customTasks = s.customTasks || {};
    s.rules = s.rules || {};
    s.cardEdits = s.cardEdits || {};
    s.teams = s.teams || {};
    s.influence = s.influence || {};
    Object.keys(s.teams).forEach(function (id) {
      var t = s.teams[id];
      t.id = id;
      var sl = t.slots || {};
      t.slots = root.SLOTY.map(function (kat, i) {
        var x = sl[i] || {};
        return { kat: x.kat || kat, ukol: x.ukol || null, prokl: !!x.prokl, od: x.od || null, timer: x.timer || 0 };
      });
      ['cards', 'curseQueue', 'done', 'score', 'bets', 'log'].forEach(function (k) { t[k] = arr(t[k]); });
      t.used = t.used || {};
      t.curseSeen = t.curseSeen || {};
      t.progress = t.progress || 0;
      t.doneCount = t.doneCount || 0;
    });
    Object.keys(s.influence).forEach(function (p) {
      Object.keys(s.influence[p]).forEach(function (tid) { s.influence[p][tid] = arr(s.influence[p][tid]); });
    });
    return s;
  }

  /* ---- Čtení nastavení a obsahu ----------------------------------------- */
  function cfg(s) {
    var c = {};
    root.PROMENNE.forEach(function (p) {
      var v = s && s.settings ? s.settings[p.klic] : undefined;
      if (v === undefined || v === null) v = p.hodnota;
      /* Firebase neukládá nic pro prázdný text, proto se prázdný text ukládá jako "-" */
      if (v === '-' && typeof p.hodnota === 'string') v = '';
      c[p.klic] = v;
    });
    return c;
  }
  /* Úkoly přidané organizátorem v aplikaci (s.customTasks) se přidávají k úkolům ze souboru. */
  function vlastni(s, prokl) {
    var m = s.customTasks || {};
    return Object.keys(m).filter(function (id) { return !!m[id].prokl === prokl; }).map(function (id) {
      return Object.assign({ aktivni: true }, m[id], (s.taskEdits || {})[id] || {}, { id: id, prokl: prokl });
    });
  }
  function ukoly(s) {
    return root.UKOLY.map(function (u) {
      return Object.assign({ aktivni: true, prokl: false }, u, (s.taskEdits || {})[u.id] || {});
    }).concat(vlastni(s, false));
  }
  function prokleteUkoly(s) {
    return root.PROKLETE_UKOLY.map(function (u) {
      return Object.assign({ aktivni: true }, u, (s.taskEdits || {})[u.id] || {}, { prokl: true });
    }).concat(vlastni(s, true));
  }
  function ukol(s, id) {
    return ukoly(s).concat(prokleteUkoly(s)).find(function (u) { return u.id === id; }) || null;
  }
  function karty(s) {
    return root.KARTY.map(function (k) {
      return Object.assign({ aktivni: true }, k, (s.cardEdits || {})[k.id] || {});
    });
  }
  function karta(s, id) { return karty(s).find(function (k) { return k.id === id; }) || null; }
  function popisKarty(k) { return String(k.popis).replace(/\{h\}/g, k.hodnota); }

  /* ---- Čas a fáze hry ---------------------------------------------------- */
  function faze(s, now) {
    var c = cfg(s), g = s.game;
    var freezeAt = g.end ? g.end - c.zmrazeniMinut * 60000 : 0;
    var id;
    if (g.revealed) id = 'vysledky';
    else if (!g.start || !g.end) id = 'nenastaveno';
    else if (now < g.start) id = 'pred';
    else if (now >= g.end) id = c.autoOdhaleni ? 'vysledky' : 'konec';
    else if (now >= freezeAt) id = 'zmrazeno';
    else id = 'bezi';
    return { id: id, hraje: id === 'bezi' || id === 'zmrazeno', freezeAt: freezeAt, start: g.start, end: g.end };
  }

  /* ---- Body, vliv, provincie --------------------------------------------- */
  function body(team, doCasu) {
    return team.score.reduce(function (sum, z) { return (!doCasu || z.t <= doCasu) ? sum + z.d : sum; }, 0);
  }

  /* Pořadí v provincii: víc vlivu vyhrává; při shodě ten, kdo toho počtu dosáhl dřív. */
  function vProvincii(s, provId) {
    var m = s.influence[provId] || {};
    return Object.keys(m)
      .filter(function (tid) { return s.teams[tid] && m[tid].length > 0; })
      .map(function (tid) {
        var z = m[tid][m[tid].length - 1];
        return { teamId: tid, n: m[tid].length, s: z.s, t: z.t };
      })
      .sort(function (a, b) { return b.n - a.n || a.s - b.s; });
  }
  function drzitel(s, provId) { var l = vProvincii(s, provId); return l.length ? l[0].teamId : null; }
  function ovladane(s, teamId) { return root.PROVINCIE.filter(function (p) { return drzitel(s, p.id) === teamId; }); }

  function vysledek(s, teamId) {
    var c = cfg(s), t = s.teams[teamId];
    function soucet(typy) { return t.score.reduce(function (a, z) { return typy.indexOf(z.typ) >= 0 ? a + z.d : a; }, 0); }
    var prov = ovladane(s, teamId);
    var sazky = t.bets.reduce(function (a, b) { return drzitel(s, b.province) === teamId ? a + b.hodnota : a; }, 0);
    var r = {
      teamId: teamId, ukoly: soucet(['ukol']), karty: soucet(['karta']), vymeny: soucet(['vymena', 'postih']),
      admin: soucet(['admin']), provincie: prov.length, zaProvincie: prov.length * c.bonusProvincie, sazky: sazky
    };
    r.celkem = body(t) + r.zaProvincie + r.sazky;
    return r;
  }

  function poradi(rows) {
    rows.sort(function (a, b) { return b.body - a.body || a.name.localeCompare(b.name, 'cs'); });
    rows.forEach(function (r, i) { r.poradi = i > 0 && rows[i - 1].body === r.body ? rows[i - 1].poradi : i + 1; });
    return rows;
  }
  /* Veřejný žebříček. Po zmrazení ukazuje body k času zmrazení, provincie zůstávají živé. */
  function zebricek(s, now) {
    var f = faze(s, now);
    var zmrazeno = f.id === 'zmrazeno' || f.id === 'konec';
    return poradi(Object.keys(s.teams).map(function (id) {
      var t = s.teams[id], r = { teamId: id, name: t.name, color: t.color, provincie: ovladane(s, id).length };
      if (f.id === 'vysledky') { r.detail = vysledek(s, id); r.body = r.detail.celkem; }
      else r.body = body(t, zmrazeno ? f.freezeAt : 0);
      return r;
    }));
  }

  /* ---- Pomocné funkce akcí ------------------------------------------------ */
  function tym(s, id) { return s.teams[id] || chyba('Tým už neexistuje. Přihlas se znovu.'); }
  function musiSeHrat(s, env) {
    var f = faze(s, env.now);
    if (!f.hraje) chyba(f.id === 'pred' || f.id === 'nenastaveno' ? 'Hra ještě nezačala.' : 'Hra už skončila.');
  }
  function zapis(s, t, typ, text, env) {
    t.log.push({ id: ++s.seq, t: env.now, typ: typ, text: text });
    if (t.log.length > 40) t.log = t.log.slice(-40);
  }
  function pripis(s, t, d, typ, popis, env) {
    if (!d) return;
    t.score.push({ id: ++s.seq, t: env.now, d: d, typ: typ, popis: popis });
  }
  function pridejVliv(s, provId, teamId, n, env) {
    s.influence[provId] = s.influence[provId] || {};
    var a = s.influence[provId][teamId] || (s.influence[provId][teamId] = []);
    for (var i = 0; i < n; i++) a.push({ t: env.now, s: ++s.seq });
  }
  function provincie(id) { return root.PROVINCIE.find(function (p) { return p.id === id; }) || chyba('Vyber provincii.'); }
  function nahodne(list, env) { return list[Math.floor(env.rnd() * list.length)]; }

  function volneUkoly(s, t) {
    var drzi = t.slots.map(function (x) { return x.ukol; });
    return ukoly(s).filter(function (u) { return u.aktivni && !t.used[u.id] && drzi.indexOf(u.id) < 0; });
  }
  /* Vylosuje do slotu nový úkol: nejdřív z "jeho" kategorie, jinak z jakékoli dostupné. */
  function losuj(s, t, i, env) {
    var kat = root.SLOTY[i];
    var vse = volneUkoly(s, t);
    var list = vse.filter(function (u) { return u.kat === kat; });
    if (!list.length) list = vse;
    var u = list.length ? nahodne(list, env) : null;
    t.slots[i] = { kat: kat, ukol: u ? u.id : null, prokl: false, od: null, timer: 0 };
    if (u) t.used[u.id] = true;
  }
  function doplnSloty(s, t, env) {
    t.slots.forEach(function (x, i) { if (!x.ukol || !ukol(s, x.ukol)) losuj(s, t, i, env); });
  }

  function dejKartu(s, t, kartaId, env, duvod) {
    var c = cfg(s), k;
    if (c.maxKaretVRuce > 0 && t.cards.length >= c.maxKaretVRuce) {
      zapis(s, t, 'info', 'Máte plnou ruku karet, nová karta propadla.', env);
      return null;
    }
    if (kartaId) k = karta(s, kartaId);
    else {
      var list = karty(s).filter(function (x) { return x.aktivni && x.vaha > 0; });
      var celkem = list.reduce(function (a, x) { return a + Number(x.vaha); }, 0);
      var r = env.rnd() * celkem;
      k = list.find(function (x) { r -= Number(x.vaha); return r < 0; }) || list[list.length - 1];
    }
    if (!k) return null;
    var nova = { uid: 'k' + (++s.seq), id: k.id, t: env.now, armed: false };
    /* Karta Prokletý úkol má prokletí vylosované hned, aby ho odesílatel viděl dřív, než vybere oběť. */
    if (k.akce === 'prokleti') {
      var aktivni = prokleteUkoly(s).filter(function (u) { return u.aktivni; });
      if (aktivni.length) nova.prokl = nahodne(aktivni, env).id;
    }
    t.cards.push(nova);
    zapis(s, t, 'karta', (duvod || 'Nová karta') + ': ' + k.ikona + ' ' + k.nazev, env);
    return k.id;
  }
  function seberKartu(t, uid) { t.cards = t.cards.filter(function (c) { return c.uid !== uid; }); }
  function mojeKarta(s, t, uid) {
    var c = t.cards.find(function (x) { return x.uid === uid; });
    if (!c) chyba('Tuhle kartu už nemáte (možná ji použil parťák).');
    var def = karta(s, c.id) || chyba('Neznámá karta.');
    return { c: c, def: def };
  }

  function pocetProkleti(t) { return t.curseQueue.length + t.slots.filter(function (x) { return x.prokl && x.ukol; }).length; }

  function vyberProkleti(s, env) {
    var vse = prokleteUkoly(s).filter(function (u) { return u.aktivni; });
    if (!vse.length) chyba('Není k dispozici žádný prokletý úkol.');
    return nahodne(vse, env).id;
  }
  function platneProkleti(s, id) {
    var u = id ? ukol(s, id) : null;
    return u && u.prokl && u.aktivni ? u : null;
  }
  function zaradProkleti(s, cil, ukolId, odId, env) {
    var c = cfg(s);
    cil.curseQueue.push({ ukol: ukolId, od: odId, t: env.now });
    cil.curseSeen[ukolId] = true;
    if (c.varovatOProkleti) {
      var kdo = c.ukazatOdesilatele && s.teams[odId] ? ' od týmu ' + s.teams[odId].name : '';
      zapis(s, cil, 'prokleti', 'Na váš tým míří prokletí' + kdo + '! Dorazí po vašem příštím splněném úkolu.', env);
    }
  }
  function posliProkleti(s, od, cil, env, ukolId) {
    var c = cfg(s);
    var nazevProkleti = ' „' + ukol(s, ukolId).nazev + '“';
    var obrana = ['odraz', 'blok'].map(function (a) {
      return cil.cards.find(function (x) { var d = karta(s, x.id); return d && d.typ === 'pasivni' && d.akce === a; });
    }).filter(Boolean)[0];
    var odKoho = c.ukazatOdesilatele ? ' od týmu ' + od.name : '';

    if (!obrana) {
      zaradProkleti(s, cil, ukolId, od.id, env);
      zapis(s, od, 'info', 'Prokletí odesláno týmu ' + cil.name + '.', env);
      return 'Prokletí' + nazevProkleti + ' odesláno týmu ' + cil.name + '. 😈';
    }
    var druh = karta(s, obrana.id).akce;
    seberKartu(cil, obrana.uid);
    if (druh === 'blok') {
      zapis(s, cil, 'obrana', '🛡️ Váš Štít zablokoval prokletí' + odKoho + '!', env);
      zapis(s, od, 'info', 'Tým ' + cil.name + ' měl Štít – prokletí se rozbilo.', env);
      return 'Tým ' + cil.name + ' měl Štít. Prokletí se rozbilo. 🛡️';
    }
    zapis(s, cil, 'obrana', '🪞 Váš Odraz vrátil prokletí' + odKoho + ' zpátky!', env);
    if (pocetProkleti(od) >= c.maxProkleti) {
      zapis(s, od, 'info', 'Tým ' + cil.name + ' prokletí odrazil, ale vy už jedno máte – rozplynulo se.', env);
      return 'Tým ' + cil.name + ' prokletí odrazil, ale protože už jedno máte, rozplynulo se.';
    }
    var stit = od.cards.find(function (x) { var d = karta(s, x.id); return d && d.akce === 'blok'; });
    if (stit) {
      seberKartu(od, stit.uid);
      zapis(s, od, 'obrana', '🛡️ Odražené prokletí zachytil váš Štít.', env);
      return 'Prokletí se odrazilo zpátky, ale zachytil ho váš Štít.';
    }
    zaradProkleti(s, od, ukolId, cil.id, env);
    zapis(s, od, 'prokleti', '🪞 Tým ' + cil.name + ' prokletí odrazil zpátky na vás!', env);
    return 'Au! Tým ' + cil.name + ' prokletí odrazil zpátky na vás. 🪞';
  }

  /* ---- Akce --------------------------------------------------------------- */
  var AKCE = {
    prihlasit: function (s, a, env) {
      var name = String(a.name || '').trim().replace(/\s+/g, ' ').slice(0, 24);
      if (!name) chyba('Napiš název týmu.');
      var id = slug(name), t = s.teams[id];
      if (!t) {
        var c = cfg(s), pocet = Object.keys(s.teams).length;
        if (pocet >= c.maxTymu) chyba('Už je přihlášen maximální počet týmů (' + c.maxTymu + ').');
        var obsazene = Object.keys(s.teams).map(function (k) { return s.teams[k].color; });
        var barva = BARVY.find(function (b) { return obsazene.indexOf(b) < 0; }) || BARVY[pocet % BARVY.length];
        t = s.teams[id] = {
          id: id, name: name, color: barva, created: env.now, progress: 0, doneCount: 0,
          slots: root.SLOTY.map(function (k) { return { kat: k, ukol: null, prokl: false, od: null, timer: 0 }; }),
          cards: [], used: {}, curseQueue: [], curseSeen: {}, done: [], score: [], bets: [], log: []
        };
        doplnSloty(s, t, env);
      }
      return { teamId: id };
    },

    splnit: function (s, a, env) {
      musiSeHrat(s, env);
      var c = cfg(s), t = tym(s, a.teamId), slot = t.slots[a.slot];
      if (!slot || slot.ukol !== a.ukol) chyba('Tenhle úkol už mezitím vyřídil parťák.');
      var u = ukol(s, a.ukol) || chyba('Úkol nenalezen.');
      var prov = provincie(a.province);
      var uids = a.karty || [];
      if (uids.length > c.maxKaretNaUkol) chyba('Na jeden úkol lze použít nejvýš ' + c.maxKaretNaUkol + ' kartu.');
      if (uids.length && slot.prokl && !c.kartyNaProklete) chyba('Na prokletý úkol karty použít nelze.');
      var nasobic = 1, vliv = Number(c.vlivZaUkol), nazvy = [], videne = {};
      uids.forEach(function (uid) {
        var m = mojeKarta(s, t, uid);
        if (m.def.typ !== 'pred_splnenim') chyba('Tuto kartu nelze použít při splnění.');
        if (videne[m.def.id]) chyba('Dvě stejné karty na jeden úkol nejdou.');
        videne[m.def.id] = true;
        if (m.def.akce === 'nasobic') nasobic *= Number(m.def.hodnota);
        if (m.def.akce === 'vliv') vliv = Math.max(vliv, Number(m.def.hodnota));
        nazvy.push(m.def.nazev);
      });
      var zaklad = Number(u.body) + (a.bonus && u.bonus ? Number(u.bonus.body) : 0);
      var celkem = Math.round(zaklad * nasobic);
      pripis(s, t, zaklad, 'ukol', u.nazev, env);
      pripis(s, t, celkem - zaklad, 'karta', 'Násobič: ' + u.nazev, env);
      pridejVliv(s, prov.id, t.id, vliv, env);
      uids.forEach(function (uid) { seberKartu(t, uid); });
      t.done.push({ ukol: u.id, nazev: u.nazev, province: prov.id, t: env.now, body: celkem, prokl: slot.prokl, karty: nazvy.join(', ') });
      t.doneCount++;
      zapis(s, t, 'info', 'Splněno: ' + u.nazev + ' (+' + celkem + ' b., +' + vliv + ' vliv v provincii ' + prov.cislo + ')', env);

      if (!slot.prokl || c.prokleteDoKarty) {
        t.progress++;
        var n = Math.max(1, Number(c.ukoluNaKartu));
        while (t.progress >= n) { t.progress -= n; dejKartu(s, t, null, env); }
      }

      if (!slot.prokl && t.curseQueue.length) {
        var q = t.curseQueue.shift();
        t.slots[a.slot] = { kat: root.SLOTY[a.slot], ukol: q.ukol, prokl: true, od: q.od, timer: 0 };
        zapis(s, t, 'prokleti', '💀 Prokletí dorazilo! Podívejte se do úkolů.', env);
      } else {
        losuj(s, t, a.slot, env);
      }
      doplnSloty(s, t, env);
      return { zprava: '+' + celkem + ' bodů, +' + vliv + ' vliv: ' + prov.nazev };
    },

    nepovedlo: function (s, a, env) {
      musiSeHrat(s, env);
      var t = tym(s, a.teamId), slot = t.slots[a.slot];
      if (!slot || slot.ukol !== a.ukol || !slot.prokl) chyba('Tenhle úkol už mezitím vyřídil parťák.');
      var u = ukol(s, a.ukol);
      if (!u || !u.postih) chyba('Tento úkol nelze vzdát.');
      pripis(s, t, -u.postih, 'postih', 'Nepovedlo se: ' + u.nazev, env);
      losuj(s, t, a.slot, env);
      zapis(s, t, 'info', 'Prokletí „' + u.nazev + '“ se nepovedlo (−' + u.postih + ' b.).', env);
      return { zprava: '−' + u.postih + ' bodů' };
    },

    vymenit: function (s, a, env) {
      musiSeHrat(s, env);
      var c = cfg(s), t = tym(s, a.teamId), slot = t.slots[a.slot];
      if (!slot || slot.ukol !== a.ukol) chyba('Tenhle úkol už mezitím vyřídil parťák.');
      if (slot.prokl) chyba('Prokletý úkol nelze vyměnit za body.');
      if (c.vymenaJenZaMoje && body(t) < c.cenaVymeny) chyba('Na výměnu nemáte dost bodů.');
      if (!volneUkoly(s, t).length) chyba('Už nejsou žádné nové úkoly k výměně.');
      var u = ukol(s, a.ukol);
      losuj(s, t, a.slot, env);
      pripis(s, t, -c.cenaVymeny, 'vymena', 'Výměna: ' + (u ? u.nazev : ''), env);
      zapis(s, t, 'info', 'Úkol vyměněn (−' + c.cenaVymeny + ' b.).', env);
      return { zprava: 'Nový úkol je na světě.' };
    },

    pripravitKartu: function (s, a, env) {
      var c = cfg(s), t = tym(s, a.teamId), m = mojeKarta(s, t, a.uid);
      if (m.def.typ !== 'pred_splnenim') chyba('Tuto kartu nelze připravit.');
      m.c.armed = !!a.armed;
      if (a.armed) {
        var zbyva = Math.max(0, c.maxKaretNaUkol - 1);
        t.cards.slice().reverse().forEach(function (x) {
          if (x.uid === a.uid || !x.armed) return;
          if (zbyva > 0 && x.id !== m.c.id) zbyva--; else x.armed = false;
        });
      }
      return {};
    },

    pouzitKartu: function (s, a, env) {
      musiSeHrat(s, env);
      var c = cfg(s), t = tym(s, a.teamId), m = mojeKarta(s, t, a.uid), k = m.def, zprava = '';
      if (k.akce === 'body') {
        pripis(s, t, Number(k.hodnota), 'karta', k.nazev, env);
        seberKartu(t, a.uid);
        zprava = '+' + k.hodnota + ' bodů!';
      } else if (k.akce === 'vysadek') {
        var p = provincie(a.province);
        if (!t.done.some(function (d) { return d.province === p.id; })) chyba('Výsadek jde jen tam, kde jste už splnili úkol.');
        pridejVliv(s, p.id, t.id, Number(k.hodnota), env);
        seberKartu(t, a.uid);
        zprava = '+' + k.hodnota + ' vliv: ' + p.nazev;
      } else if (k.akce === 'sazka') {
        var p2 = provincie(a.province);
        if (t.bets.some(function (b) { return b.province === p2.id; })) chyba('Na tuhle provincii už vsazeno máte.');
        t.bets.push({ province: p2.id, hodnota: Number(k.hodnota), t: env.now });
        seberKartu(t, a.uid);
        zprava = 'Vsazeno na provincii ' + p2.nazev + '.';
      } else if (k.akce === 'mulligan') {
        if (!volneUkoly(s, t).length) chyba('Už nejsou žádné nové úkoly.');
        seberKartu(t, a.uid);
        t.slots.forEach(function (x) { x.ukol = null; x.prokl = false; });
        t.slots.forEach(function (x, i) { losuj(s, t, i, env); });
        zprava = 'Rozdány nové úkoly.';
      } else if (k.akce === 'prokleti') {
        var cil = s.teams[a.cil];
        if (!cil || cil.id === t.id) chyba('Vyber cílový tým.');
        if (pocetProkleti(cil) >= c.maxProkleti) chyba('Tenhle tým už prokletí má. Vyber jiný.');
        var cur = platneProkleti(s, m.c.prokl);
        var ukolId = cur ? cur.id : vyberProkleti(s, env);
        if (a.ukol && a.ukol !== ukolId) chyba('Prokletí na kartě se mezitím změnilo. Otevři kartu znovu.');
        seberKartu(t, a.uid);
        return { zprava: posliProkleti(s, t, cil, env, ukolId) };
      } else {
        chyba('Tato karta funguje sama nebo se používá při splnění úkolu.');
      }
      zapis(s, t, 'info', k.ikona + ' ' + k.nazev + ': ' + zprava, env);
      return { zprava: zprava };
    },

    /* Pro karty získané dřív (bez vylosovaného prokletí) nebo když prokletí mezitím zmizelo. */
    losujProkleti: function (s, a, env) {
      var t = tym(s, a.teamId), m = mojeKarta(s, t, a.uid);
      if (m.def.akce !== 'prokleti') chyba('Tato karta prokletí neposílá.');
      if (!platneProkleti(s, m.c.prokl)) m.c.prokl = vyberProkleti(s, env);
      return {};
    },

    casovac: function (s, a, env) {
      musiSeHrat(s, env);
      var t = tym(s, a.teamId), slot = t.slots[a.slot];
      if (!slot || slot.ukol !== a.ukol) chyba('Tenhle úkol už mezitím vyřídil parťák.');
      slot.timer = env.now;
      return {};
    },

    /* ---- Organizátor ---------------------------------------------------- */
    adminCas: function (s, a) {
      if (a.start && a.end && a.end <= a.start) chyba('Konec musí být po startu.');
      s.game.start = a.start || 0;
      s.game.end = a.end || 0;
      s.game.revealed = false;
      return { zprava: 'Časy uloženy.' };
    },
    adminOdhalit: function (s, a) { s.game.revealed = !!a.ano; return { zprava: a.ano ? 'Výsledky odhaleny.' : 'Výsledky skryty.' }; },
    adminReset: function (s, a, env) {
      s.game = { id: 'g' + env.now, start: 0, end: 0, revealed: false };
      s.teams = {}; s.influence = {};
      return { zprava: 'Hra byla resetována.' };
    },
    adminBody: function (s, a, env) {
      var t = tym(s, a.teamId), d = Math.round(Number(a.d));
      if (!d) chyba('Zadej nenulový počet bodů.');
      var duvod = a.duvod || 'Úprava organizátorem';
      pripis(s, t, d, 'admin', duvod, env);
      zapis(s, t, 'info', 'Organizátor: ' + (d > 0 ? '+' : '') + d + ' b. (' + duvod + ')', env);
      return { zprava: t.name + ': ' + (d > 0 ? '+' : '') + d + ' b.' };
    },
    adminVliv: function (s, a, env) {
      tym(s, a.teamId); var p = provincie(a.province);
      if (a.d > 0) pridejVliv(s, p.id, a.teamId, 1, env);
      else {
        var l = (s.influence[p.id] || {})[a.teamId];
        if (!l || !l.length) chyba('Tým tu žádný vliv nemá.');
        l.pop();
      }
      return { zprava: 'Vliv upraven.' };
    },
    adminKarta: function (s, a, env) {
      var t = tym(s, a.teamId);
      if (!dejKartu(s, t, a.karta || null, env, 'Karta od organizátora')) return { zprava: 'Kartu nešlo přidat (plná ruka?).' };
      return { zprava: 'Karta přidána.' };
    },
    adminZrusProkleti: function (s, a, env) {
      var t = tym(s, a.teamId);
      t.curseQueue = [];
      t.slots.forEach(function (x, i) { if (x.prokl) losuj(s, t, i, env); });
      zapis(s, t, 'info', 'Organizátor zrušil vaše prokletí.', env);
      return { zprava: 'Prokletí zrušeno.' };
    },
    adminSmazTym: function (s, a) {
      delete s.teams[a.teamId];
      Object.keys(s.influence).forEach(function (p) { delete s.influence[p][a.teamId]; });
      return { zprava: 'Tým smazán.' };
    },
    adminNastaveni: function (s, a) {
      var out = {};
      root.PROMENNE.forEach(function (p) {
        if (!(p.klic in a.hodnoty)) return;
        var v = a.hodnoty[p.klic];
        if (typeof p.hodnota === 'number') {
          v = Number(v);
          if (!isFinite(v) || v < 0) chyba('„' + p.popis + '“ musí být nezáporné číslo.');
          if ((p.klic === 'ukoluNaKartu' || p.klic === 'maxTymu') && v < 1) chyba('„' + p.popis + '“ musí být aspoň 1.');
        } else if (typeof p.hodnota === 'boolean') v = !!v;
        else v = String(v);
        if (v !== p.hodnota) out[p.klic] = v === '' ? '-' : v;
      });
      s.settings = out;
      return { zprava: 'Proměnné uloženy.' };
    },
    adminUkol: function (s, a, env) {
      if (a.patch) s.taskEdits[a.id] = a.patch; else delete s.taskEdits[a.id];
      var u = ukol(s, a.id);
      if (u && !u.aktivni) {
        Object.keys(s.teams).forEach(function (tid) {
          var t = s.teams[tid];
          t.curseQueue = t.curseQueue.filter(function (q) { return q.ukol !== a.id; });
          t.slots.forEach(function (x, i) { if (x.ukol === a.id) { x.ukol = null; losuj(s, t, i, env); } });
        });
      }
      Object.keys(s.teams).forEach(function (tid) { doplnSloty(s, s.teams[tid], env); });
      return { zprava: 'Úkol uložen.' };
    },
    adminUkolNove: function (s, a, env) {
      var seznam = (a.polozky || []).filter(function (p) { return p && String(p.text || '').trim(); });
      if (!seznam.length) chyba('Napiš aspoň jeden úkol.');
      if (seznam.length > 60) chyba('Najednou lze přidat nejvýš 60 úkolů.');
      var prokl = a.kat === 'prokleti';
      if (!prokl && !root.KATEGORIE[a.kat]) chyba('Vyber kategorii.');
      var body = Math.round(Number(a.body));
      if (!isFinite(body) || body < 0) chyba('Body musí být nezáporné číslo.');
      seznam.forEach(function (p) {
        var text = String(p.text).trim().slice(0, 600);
        var t = { nazev: String(p.nazev || '').trim().slice(0, 60) || text.slice(0, 30).trim(), text: text, body: body, aktivni: true, prokl: prokl };
        if (prokl) t.postih = 0; else t.kat = a.kat;
        s.customTasks['c' + (++s.seq)] = t;
      });
      Object.keys(s.teams).forEach(function (tid) { doplnSloty(s, s.teams[tid], env); });
      return { zprava: 'Přidáno úkolů: ' + seznam.length };
    },
    adminUkolSmaz: function (s, a, env) {
      if (!s.customTasks[a.id]) chyba('Smazat jde jen úkol přidaný v aplikaci. Úkol ze souboru můžeš vypnout.');
      delete s.customTasks[a.id]; delete s.taskEdits[a.id];
      Object.keys(s.teams).forEach(function (tid) {
        var t = s.teams[tid];
        t.curseQueue = t.curseQueue.filter(function (q) { return q.ukol !== a.id; });
        t.slots.forEach(function (x, i) { if (x.ukol === a.id) { x.ukol = null; x.prokl = false; losuj(s, t, i, env); } });
      });
      return { zprava: 'Úkol smazán.' };
    },
    /* Texty pravidel: s.rules[id] = {nadpis, text, skryta, vlastni, poradi}; patch null = obnovit výchozí / smazat vlastní */
    adminPravidlo: function (s, a) {
      if (!a.patch) { delete s.rules[a.id]; return { zprava: 'Hotovo.' }; }
      var cur = s.rules[a.id] || {}, p = a.patch;
      var o = { nadpis: String(p.nadpis || '').slice(0, 80), text: String(p.text || '').slice(0, 4000), skryta: !!p.skryta };
      if (cur.vlastni) { o.vlastni = true; o.poradi = cur.poradi; }
      s.rules[a.id] = o;
      return { zprava: 'Pravidla uložena.' };
    },
    adminPravidloNove: function (s, a) {
      var nadpis = String(a.nadpis || '').trim().slice(0, 80), text = String(a.text || '').trim().slice(0, 4000);
      if (!nadpis || !text) chyba('Vyplň nadpis i text.');
      var id = 'v' + (++s.seq);
      s.rules[id] = { nadpis: nadpis, text: text, skryta: false, vlastni: true, poradi: s.seq };
      return { zprava: 'Sekce přidána.' };
    },
    adminKartaDef: function (s, a) {
      if (a.patch) s.cardEdits[a.id] = a.patch; else delete s.cardEdits[a.id];
      return { zprava: 'Karta uložena.' };
    }
  };

  /* Hlavní vstup: vrátí { state, result } nebo vyhodí chybu s českou hláškou. */
  function proved(raw, akce, env) {
    var s = normalize(raw);
    var fn = AKCE[akce.typ] || chyba('Neznámá akce.');
    var result = fn(s, akce, env) || {};
    return { state: kopie(s), result: result };
  }

  root.Logika = {
    proved: proved, normalize: normalize, slug: slug, cfg: cfg, faze: faze, body: body,
    vProvincii: vProvincii, drzitel: drzitel, ovladane: ovladane, vysledek: vysledek, zebricek: zebricek,
    ukol: ukol, ukoly: ukoly, prokleteUkoly: prokleteUkoly, karta: karta, karty: karty, popisKarty: popisKarty,
    pocetProkleti: pocetProkleti
  };
})(typeof window !== 'undefined' ? window : globalThis);
