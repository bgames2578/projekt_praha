/* ==========================================================================
   2) NASTAVENÍ HRY – všechny proměnné na jednom místě
   --------------------------------------------------------------------------
   Můžeš je měnit dvěma způsoby:
     A) tady v souboru (přepiš hodnotu a nahraj soubor znovu na web),
     B) přímo v aplikaci: Organizátor → "Všechny proměnné" (platí hned
        pro všechny telefony a má přednost před tímto souborem).

   Zápis:  promenna('skupina', 'klíč', HODNOTA, 'popis')
   Měň jen HODNOTU (třetí položku). Klíče neměň.
   ========================================================================== */

/* ---- Přístup organizátora (dá se měnit jen tady v souboru) ------------- */
window.ADMIN = {
  pin: "2468",                    // PIN pro organizátorský režim – ZMĚŇ SI HO!
  tajnyNazevTymu: "velitel-hry"   // kdo zadá tento "název týmu", jde rovnou do režimu organizátora
};

/* ---- Proměnné ---------------------------------------------------------- */
window.PROMENNE = [];
function promenna(skupina, klic, hodnota, popis) {
  window.PROMENNE.push({ skupina: skupina, klic: klic, hodnota: hodnota, popis: popis });
}

promenna('Hra',       'nazevHry',            'Dobytí Prahy', 'Název hry (zobrazuje se na úvodní obrazovce)');
promenna('Hra',       'maxTymu',             10,    'Nejvyšší počet týmů');
promenna('Hra',       'skupinaProFotky',     'společné skupiny hry', 'Kam týmy posílají fotky a videa (text ve větě „Pošlete do …“)');

promenna('Čas',       'delkaHryMinut',       330,   'Délka hry v minutách (pro tlačítko „Spustit teď“); 330 = 5,5 h');
promenna('Čas',       'zmrazeniMinut',       90,    'Kolik minut před koncem zamrzne veřejná tabulka bodů');
promenna('Čas',       'autoOdhaleni',        false, 'Ukázat finální výsledky automaticky po konci (jinak je odhalí organizátor)');

promenna('Sraz',      'srazMisto',           'Praha hlavní nádraží – hlavní hala, pod tabulí odjezdů', 'Místo srazu');
promenna('Sraz',      'srazCas',             '',    'Čas srazu, např. „18:00“ (prázdné = čas konce hry)');
promenna('Sraz',      'vlakInfo',            'Odjezd vlaku upřesní organizátor.', 'Informace o vlaku');
promenna('Sraz',      'penaleZaMinutu',      5,     'Penalizace za každou započatou minutu zpoždění (body)');

promenna('Úkoly',     'cenaVymeny',          10,    'Cena výměny úkolu (body)');
promenna('Úkoly',     'vymenaJenZaMoje',     false, 'Výměnu povolit jen týmu, který na ni má body (jinak lze jít do minusu)');
promenna('Úkoly',     'vlivZaUkol',          1,     'Body vlivu v provincii za splněný úkol');

promenna('Provincie', 'bonusProvincie',      25,    'Body za každou ovládanou provincii na konci hry');

promenna('Karty',     'ukoluNaKartu',        2,     'Za kolik splněných úkolů tým dostane kartu');
promenna('Karty',     'maxKaretNaUkol',      1,     'Kolik karet lze najednou uplatnit na jeden úkol');
promenna('Karty',     'maxKaretVRuce',       0,     'Nejvyšší počet karet v ruce (0 = bez limitu)');
promenna('Karty',     'kartyNaProklete',     true,  'Povolit karty (násobič, vlajka) i na prokletý úkol');

promenna('Prokletí',  'maxProkleti',         1,     'Kolik prokletí (aktivních + ve frontě) může tým mít najednou');
promenna('Prokletí',  'prokleteDoKarty',     true,  'Splněný prokletý úkol se počítá do zisku další karty');
promenna('Prokletí',  'varovatOProkleti',    true,  'Upozornit tým, že na něj čeká prokletí (ještě než dorazí)');
promenna('Prokletí',  'ukazatOdesilatele',   true,  'Ukázat, kdo prokletí poslal');

/* Jaké sloty úkolů má každý tým (kategorie z 3-ukoly-a-karty.js) */
window.SLOTY = ['lehky', 'stredni', 'tezky'];
