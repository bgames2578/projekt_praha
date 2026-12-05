/* ==========================================================================
   ÚLOŽIŠTĚ: Firebase Realtime Database, nebo DEMO (localStorage).
   Tady normálně nic upravovat nemusíš.
   ========================================================================== */
(function () {
  'use strict';
  var VERZE = '13.4.0';
  var CDN = 'https://www.gstatic.com/firebasejs/' + VERZE + '/';
  var UZEL = 'hra';

  function bezpecneCti(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function bezpecnePis(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* soukromé okno apod. */ } }

  function demo() {
    var KLIC = 'hra_demo_stav', pamet = null, posluchac = null;
    function cti() { var x = bezpecneCti(KLIC); try { return x ? JSON.parse(x) : pamet; } catch (e) { return pamet; } }
    return {
      rezim: 'demo',
      now: function () { return Date.now(); },
      start: function (onStav, onSit) {
        posluchac = onStav;
        window.addEventListener('storage', function (e) { if (e.key === KLIC) onStav(cti()); });
        onSit({ online: true });
        onStav(cti());
        return Promise.resolve();
      },
      proved: function (akce) {
        try {
          var out = window.Logika.proved(cti(), akce, { now: Date.now(), rnd: Math.random });
          pamet = out.state;
          bezpecnePis(KLIC, JSON.stringify(out.state));
          posluchac(out.state);
          return Promise.resolve(out.result);
        } catch (e) { return Promise.reject(e); }
      }
    };
  }

  function firebase(klice) {
    var db, fb, koren, posluchac, posun = 0, online = false, nacteno = false;
    function now() { return Date.now() + posun; }
    return {
      rezim: 'firebase',
      now: now,
      start: function (onStav, onSit) {
        posluchac = onStav;
        return Promise.all([import(CDN + 'firebase-app.js'), import(CDN + 'firebase-database.js')]).then(function (m) {
          fb = m[1];
          db = fb.getDatabase(m[0].initializeApp(klice));
          koren = fb.ref(db, UZEL);
          fb.onValue(fb.ref(db, '.info/serverTimeOffset'), function (s) { posun = s.val() || 0; });
          fb.onValue(fb.ref(db, '.info/connected'), function (s) { online = s.val() === true; onSit({ online: online }); });
          fb.onValue(koren, function (s) { nacteno = true; onStav(s.val()); }, function (err) {
            onSit({ online: false, chyba: 'Databáze odmítla přístup. Zkontroluj pravidla (Rules) podle návodu. ' + err.message });
          });
        }).catch(function (err) {
          onSit({ online: false, chyba: 'Nepodařilo se spustit Firebase. Zkontroluj klíče a připojení. ' + err.message });
        });
      },
      proved: function (akce) {
        if (!nacteno || !online) return Promise.reject(new Error('Jsi offline. Počkej na signál a zkus to znovu.'));
        var vysledek = null, chyba = null;
        var transakce = fb.runTransaction(koren, function (aktualni) {
          chyba = null;
          try {
            var out = window.Logika.proved(aktualni, akce, { now: now(), rnd: Math.random });
            vysledek = out.result;
            return out.state;
          } catch (e) {
            chyba = e;
            /* null = telefon ještě nemá data; Firebase si je vyžádá a zkusí to znovu */
            return aktualni === null ? null : undefined;
          }
        }, { applyLocally: false }).then(function (r) {
          if (chyba) throw chyba;
          if (!r.committed) throw new Error('Akci se nepodařilo uložit, zkus to znovu.');
          posluchac(r.snapshot.val());
          return vysledek;
        });
        var limit = new Promise(function (ok, ne) {
          setTimeout(function () { ne(new Error('Slabý signál. Počkej chvíli a zkontroluj, jestli se akce provedla.')); }, 15000);
        });
        return Promise.race([transakce, limit]);
      }
    };
  }

  window.vytvorUloziste = function () {
    var k = window.FIREBASE_KLICE || {};
    return k.apiKey && k.databaseURL ? firebase(k) : demo();
  };
  window.Pamet = { cti: bezpecneCti, pis: bezpecnePis, smaz: function (k) { try { localStorage.removeItem(k); } catch (e) {} } };
})();
