/* ==========================================================================
   3) OBSAH HRY – provincie, úkoly, prokleté úkoly a karty výhod
   --------------------------------------------------------------------------
   Nový úkol = zkopíruj řádek, dej mu NOVÉ unikátní "id" a uprav text.
   aktivni: false  → úkol se nelosuje.
   bonus: { text, body }  → nepovinné zaškrtávátko při potvrzení splnění.
   Pozor na čárky a uvozovky – jedna chyba a aplikace se nenačte.
   ========================================================================== */

/* ---- Provincie (rozdělení Prahy podle linek metra) --------------------- */
window.PROVINCIE = [
  { id: 'p1', cislo: 1, nazev: 'Středový trojúhelník', hranice: 'Můstek – Florenc – Muzeum' },
  { id: 'p2', cislo: 2, nazev: 'Severovýchod',         hranice: 'Letňany – Černý Most' },
  { id: 'p3', cislo: 3, nazev: 'Východ',               hranice: 'Černý Most – Depo Hostivař' },
  { id: 'p4', cislo: 4, nazev: 'Jihovýchod',           hranice: 'Depo Hostivař – Háje' },
  { id: 'p5', cislo: 5, nazev: 'Jih a jihozápad',      hranice: 'Háje – Zličín' },
  { id: 'p6', cislo: 6, nazev: 'Západ',                hranice: 'Zličín – Nemocnice Motol' },
  { id: 'p7', cislo: 7, nazev: 'Severozápad',          hranice: 'Nemocnice Motol – Letňany' }
];

window.KATEGORIE = {
  lehky:   { nazev: 'Lehký',   ikona: '●' },
  stredni: { nazev: 'Střední', ikona: '●●' },
  tezky:   { nazev: 'Těžký',   ikona: '●●●' }
};

/* ---- Normální úkoly ---------------------------------------------------- */
window.UKOLY = [
  /* ===== LEHKÉ (10–15 b.) ===== */
  { id: 'l01', kat: 'lehky', body: 10, nazev: 'Trdelníková anketa', text: 'Zeptej se turisty, jak mu chutná trdelník.' },
  { id: 'l02', kat: 'lehky', body: 10, nazev: 'Přání do kašny', text: 'Vhoď minci do kašny.' },
  { id: 'l03', kat: 'lehky', body: 10, nazev: 'Bavič', text: 'Rozesměj někoho vtipem.' },
  { id: 'l04', kat: 'lehky', body: 10, nazev: 'Úklidová četa', text: 'Ukliď 10 odpadků.' },
  { id: 'l05', kat: 'lehky', body: 10, nazev: 'Přes Vltavu', text: 'Přejdi Vltavu po mostě.' },
  { id: 'l06', kat: 'lehky', body: 10, nazev: 'Do podzemí', text: 'Dostaň se 5 metrů pod zem (jen na veřejně přístupném místě).' },
  { id: 'l07', kat: 'lehky', body: 15, nazev: 'Ve výškách', text: 'Dostaň se 12 metrů nad zem (schody, výtah, lávka, vyhlídka – žádné šplhání).' },
  { id: 'l08', kat: 'lehky', body: 15, nazev: 'Po záruce', text: 'Najdi něco prošlého.' },
  { id: 'l09', kat: 'lehky', body: 15, nazev: 'Sto slov', text: 'Přečti nahlas sto slov z knihy, kterou jsi na začátku hry neměl u sebe.' },
  { id: 'l10', kat: 'lehky', body: 10, nazev: 'Kapesníček', text: 'Získej od někoho kapesník.' },
  { id: 'l11', kat: 'lehky', body: 15, nazev: 'Fotosyntéza', text: 'Jdi do parku a tři minuty předstírej, že jsi strom a provádíš fotosyntézu.' },
  { id: 'l12', kat: 'lehky', body: 15, nazev: 'Burek', text: 'Kup si v Lidlu burek a sněz ho.' },
  { id: 'l13', kat: 'lehky', body: 15, nazev: 'Dabing přírody', text: 'Najdi na ulici nebo v parku 2 holuby (nebo 2 psy) u sebe a natoč 20sekundové video, kde jim v reálném čase dabuješ dramatickou hádku.' },
  { id: 'l14', kat: 'lehky', body: 15, nazev: 'Živá socha', text: 'Najdi venkovní sochu nebo sousoší (ne jen hlavu na podstavci) a napodob přesně její pózu a výraz. Pokud jsou na ní dvě postavy, zapojujete se oba.' },
  { id: 'l15', kat: 'lehky', body: 15, nazev: 'Falešný průvodce', text: 'Stoupni si před naprosto obyčejný dům nebo trafiku a natoč 30sekundové video jako profesionální průvodce, kde naprosto vážně vyprávíš vymyšlenou historii té budovy.',
    bonus: { text: 'Cizí kolemjdoucí se na chvíli zastavil a poslouchal', body: 10 } },
  { id: 'l16', kat: 'lehky', body: 15, nazev: 'Přestupní mistr', text: 'Jeď třemi druhy MHD.' },
  { id: 'l17', kat: 'lehky', body: 15, nazev: 'Hlučný přechod', text: 'Přejdi víceproudou silnici po přechodu na zelenou a vydávej při tom hluk o střední až vysoké hlasitosti.' },
  /* Původní znění l17: „…na místě, kde není přechod“. Změněno kvůli bezpečnosti. */

  /* ===== STŘEDNÍ (20–25 b.) ===== */
  { id: 's01', kat: 'stredni', body: 20, nazev: 'Skok přes vodu', text: 'Přeskoč vodu. Musí být zakreslená na Mapy.cz.' },
  { id: 's02', kat: 'stredni', body: 20, nazev: 'Domeček pro skřítky', text: 'Postav domeček pro skřítky a pošli ho do skupiny. Domeček musí mít tři stěny a střechu.' },
  { id: 's03', kat: 'stredni', body: 25, nazev: 'Kruháč naslepo', text: 'Najdi kruhový objezd bez mapy.' },
  { id: 's04', kat: 'stredni', body: 20, nazev: 'Parkurový tutoriál', text: 'Natoč 30s parkurové video jako tutoriál na něco a pošli ho do skupiny.' },
  { id: 's05', kat: 'stredni', body: 20, nazev: 'Skate bez skatu', text: 'Udělej ve skateparku tutoriál na skatový trik bez skatu.' },
  { id: 's06', kat: 'stredni', body: 25, nazev: 'Fotbalový dres', text: 'Udělej fotku, kde budou všichni z týmu a fotbalový dres. Musí to být fyzický dres, nikoli obrázek.' },
  { id: 's07', kat: 'stredni', body: 20, nazev: 'Kulatý nález', text: 'Najdi míč, vyfoť ho a pošli. Míč musí být skutečný předmět, nikoli obrázek.' },
  { id: 's08', kat: 'stredni', body: 25, nazev: 'Po stopách básníků', text: 'Dojdi na místo spojené s některým z ruchovců nebo lumírovců.' },
  { id: 's09', kat: 'stredni', body: 20, nazev: 'Kde leží Rokycany', text: 'Najdi někoho, kdo ví, vedle jakého města a na jakou světovou stranu od něj leží Rokycany.' },
  { id: 's10', kat: 'stredni', body: 25, nazev: 'Místenka', text: 'V tramvaji někomu řekni, že na jeho místo máš místenku.' },
  { id: 's11', kat: 'stredni', body: 20, nazev: 'Domeček z trasy', text: 'Stanov a ujdi trasu ve tvaru domečku. Musíte obejít alespoň jeden blok domů.' },
  { id: 's12', kat: 'stredni', body: 20, nazev: 'Dvě generace', text: 'Vyfoť na jedné fotce dvě různé generace tramvají vedle sebe.' },
  { id: 's13', kat: 'stredni', body: 20, nazev: 'Kancelářská sponka', text: 'Začni s drobností z kapsy (propiska, 1 Kč, bonbón) a zkus ji s cizím člověkem vyměnit za něco jiného. Vyfoť úlovek.' },
  { id: 's14', kat: 'stredni', body: 20, nazev: 'Slepecká navigace', text: 'Jeden z týmu zavře oči (nebo má šátek či kapuci) a druhý ho pouze hlasem bezpečně provede přes celý park nebo větší náměstí k předem určené lavičce.' },
  { id: 's15', kat: 'stredni', body: 20, nazev: 'Vyhlídka na Vltavu', text: 'Vyjdi na vyhlídku, odkud je vidět Vltava. Pošli krásnou fotku.' },
  { id: 's16', kat: 'stredni', body: 20, nazev: 'Pád hrdiny', text: 'Shoď parťáka z místa vyššího než jeden metr a natoč se přitom. Jen člena vlastního týmu, jen s jeho souhlasem a jen do bezpečného měkkého dopadu (matrace, doskočiště).' },
  /* Původní znění s16: „Shoď někoho… (preferovaní jsou členové týmu)“. Zpřísněno kvůli riziku úrazu. */

  /* ===== TĚŽKÉ (35–45 b.) ===== */
  { id: 't01', kat: 'tezky', body: 35, nazev: 'Lampa 67', text: 'Najdi lampu, jejíž číslo končí na 67.' },
  { id: 't02', kat: 'tezky', body: 35, nazev: 'Discgolf', text: 'Dotkni se discgolfového koše.' },
  { id: 't03', kat: 'tezky', body: 40, nazev: 'Tramvajová trojka', text: 'Vyfoť tramvaje x, 1x a 2x (např. 2, 12 a 22).' },
  { id: 't04', kat: 'tezky', body: 35, nazev: 'Sedm mozaik', text: 'Vyfoť sedm různých vzorů kostkovaných dlažeb na chodníku (pražské mozaiky).' },
  { id: 't05', kat: 'tezky', body: 40, nazev: 'Nákup za 38,90', text: 'Kup nákup za přesně 38,90 Kč, tolerance 7 haléřů.',
    bonus: { text: 'V nákupu není žádné pečivo', body: 10 } },
  { id: 't06', kat: 'tezky', body: 35, nazev: 'Krupicový diplomat', text: 'Přesvědč někoho, aby změnil názor na míchání či nemíchání krupicové kaše. Nutné písemně stvrdit.' },
  { id: 't07', kat: 'tezky', body: 45, nazev: 'Zřícenina', text: 'Dojdi na zříceninu.' },
  { id: 't08', kat: 'tezky', body: 40, nazev: 'Hlubiny metra', text: 'Vystup v některé z hlubokých stanic metra a před jízdou nahoru po dlouhém eskalátoru si tipni, za jak dlouho budeš nahoře. Stopni to a nedívej se na čas – tolerance ±5 vteřin.' },
  { id: 't09', kat: 'tezky', body: 45, nazev: 'Ostrovní výprava', text: 'Dostaň se na dva různé pražské ostrovy (Střelecký, Kampa, Slovanský, Dětský, Štvanice…) a na každém obejměte strom tak, aby se vám spojily ruce.' },
  { id: 't10', kat: 'tezky', body: 35, nazev: 'Konec světa', text: 'Dojeď na úplně konečnou stanici kterékoli linky metra nebo tramvaje, vystup a vyfoť ceduli s jejím názvem.' },
  { id: 't11', kat: 'tezky', body: 35, nazev: 'Dvojitá remíza', text: 'Remizuj v kámen–nůžky–papír dvakrát za sebou s náhodným člověkem, aniž by věděl, o co se snažíš.' },
  { id: 't12', kat: 'tezky', body: 50, nazev: 'Tajný fotograf', text: 'Vyfoť jiný tým tak, aby o tobě nevěděl.', aktivni: false }
];

/* ---- Prokleté úkoly (posílají se kartou) -------------------------------
   postih: body, které tým ztratí tlačítkem „Nepovedlo se“ (0 = tlačítko není)
   casovac: minuty odpočtu, který si tým může spustit
   kostky: počet kostek (ukáže tlačítko pro hod)                            */
window.PROKLETE_UKOLY = [
  { id: 'x01', body: 20, nazev: 'Kámen z cesty', text: 'Najdi pěkný kámen velký aspoň jako pěst, pojmenuj ho, vyfoť se s ním na 3 různých zastávkách MHD (mezi nimi vždy aspoň jedna jízda) a pak ho polož na lavičku v parku.' },
  { id: 'x02', body: 15, nazev: 'Dotazník spokojenosti', text: 'Zeptej se 3 různých kolemjdoucích, jakou mají nejradši stanici metra v Praze a proč.' },
  { id: 'x03', body: 10, nazev: 'Zákaz eskalátorů', text: 'Při příští cestě metrem (nebo v obchodním centru) musíte vyjít i sejít všechny schody pěšky. Kde pevné schody nejsou, jděte po eskalátoru opatrně pěšky.' },
  { id: 'x04', body: 10, nazev: 'Dlouhý potlesk', text: 'Postavte se na náměstí nebo na nástupiště, kde je alespoň 10 lidí, a 15 vteřin nadšeně tleskejte tomu, jak přijíždí tramvaj nebo metro.' },
  { id: 'x05', body: 15, nazev: 'Wordle', text: 'Vyřeš dnešní Wordle! Když to pokazíš, přijdeš o body.', postih: 10 },
  { id: 'x06', body: 10, nazev: 'Na jedné noze', text: 'Následujících pět minut musíš skákat po jedné noze. (Ne na schodech, u silnice ani na nástupišti.)', casovac: 5 },
  { id: 'x07', body: 15, nazev: 'Kostka rozhoduje', text: 'Dalších 15 minut musíš před každým pohybem hodit kostkou. Kolik hodíš, tolik kroků můžeš ujít.', casovac: 15, kostky: 1 },
  { id: 'x08', body: 10, nazev: 'Tichá pošta', text: 'Dalších 15 minut nesmí váš tým promluvit, vyjma plnění úkolů.', casovac: 15 },
  { id: 'x09', body: 15, nazev: 'Dvě kostky', text: 'Hoďte dvěma kostkami. Dojděte na nejbližší zastávku a jeďte přesně tolik zastávek prostředkem pražské MHD, který přijede jako první.', kostky: 2 }
];

/* ---- Karty výhod (boosty) ----------------------------------------------
   typ:  'pred_splnenim' – uplatní se při potvrzení úkolu (akce: nasobic | vliv)
         'okamzita'      – použije se hned (akce: body | vysadek | sazka | mulligan)
         'utok'          – míří na jiný tým (akce: prokleti)
         'pasivni'       – funguje sama (akce: blok | odraz)
   vaha: šance na vylosování (vyšší = častější, 0 = nikdy)
   hodnota: číslo, které se dosadí za {h} v popisu                          */
window.KARTY = [
  { id: 'vlajka',   ikona: '🚩', nazev: 'Dvojitá vlajka',  typ: 'pred_splnenim', akce: 'vliv',     hodnota: 2,  vaha: 2,
    popis: 'Aktivuj před splněním úkolu – do provincie ti započítá +{h} body vlivu.' },
  { id: 'pecet',    ikona: '🏅', nazev: 'Zlatá pečeť',     typ: 'pred_splnenim', akce: 'nasobic',  hodnota: 2,  vaha: 2,
    popis: 'Aktivuj před splněním úkolu – získáš z něj {h}× víc bodů.' },
  { id: 'vysadek',  ikona: '🪂', nazev: 'Výsadek',         typ: 'okamzita',      akce: 'vysadek',  hodnota: 1,  vaha: 2,
    popis: 'Hned si přidej +{h} bod vlivu do libovolné provincie, kde už máš aspoň jeden splněný úkol (nemusíš tam být).' },
  { id: 'sazka',    ikona: '🎲', nazev: 'Sázka na území',  typ: 'okamzita',      akce: 'sazka',    hodnota: 15, vaha: 2,
    popis: 'Vyber provincii. Když ji budeš na konci hry ovládat, dostaneš navíc +{h} bodů.' },
  { id: 'mulligan', ikona: '🔄', nazev: 'Mulligan',        typ: 'okamzita',      akce: 'mulligan', hodnota: 0,  vaha: 2,
    popis: 'Hned zahoď všechny 3 současné úkoly (včetně prokletého!) a nech si rozdat 3 nové. Zdarma.' },
  { id: 'bonus',    ikona: '💰', nazev: 'Malý bonus',      typ: 'okamzita',      akce: 'body',     hodnota: 10, vaha: 3,
    popis: 'Dostaneš +{h} bodů rovnou.' },
  { id: 'stit',     ikona: '🛡️', nazev: 'Štít',            typ: 'pasivni',       akce: 'blok',     hodnota: 0,  vaha: 2,
    popis: 'Drž v ruce. Když na tebe někdo pošle prokletí, štít ho sám zablokuje.' },
  { id: 'odraz',    ikona: '🪞', nazev: 'Odraz',           typ: 'pasivni',       akce: 'odraz',    hodnota: 0,  vaha: 1,
    popis: 'Drž v ruce. Když na tebe někdo pošle prokletí, odrazí se zpátky na odesílatele!' },
  { id: 'prokleti', ikona: '💀', nazev: 'Prokletý úkol',   typ: 'utok',          akce: 'prokleti', hodnota: 0,  vaha: 3,
    popis: 'Pošli prokletí týmu, který žádné nemá. Přijde mu po jeho příštím splněném úkolu.' }
];

/* ---- Doplňující pravidla zobrazená v záložce Info ---------------------- */
window.BEZPECNOST = [
  'Bezpečnost má vždy přednost před body. Nebezpečný úkol raději vyměňte.',
  'Dodržujte pravidla silničního provozu a nevstupujte do kolejiště.',
  'Cizí lidi oslovujte slušně a respektujte, když nechtějí. Bez souhlasu nezveřejňujte jejich fotky.',
  'V MHD mějte platnou jízdenku.'
];
