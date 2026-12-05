# Návod pro úplného začátečníka

Celé to zabere asi 30 minut. Nejpohodlnější je to dělat **na počítači**. Nic neinstaluješ, všechno proběhne v prohlížeči. Názvy tlačítek jsou v angličtině, protože tak je uvidíš na obrazovce (u tebe mohou být přeložené nebo mírně jinde).

## Co je v balíčku

| Soubor | K čemu je | Upravuješ? |
|---|---|---|
| `1-firebase-klice.js` | klíče k databázi | **ano, jednou** |
| `2-nastaveni.js` | všechny proměnné a PIN organizátora | **ano** |
| `3-ukoly-a-karty.js` | provincie, úkoly, prokletí, karty | podle chuti |
| `index.html`, `styles.css`, `app.js`, `logic.js`, `store.js` | samotná aplikace | ne |
| `database.rules.json` | pravidla databáze (zkopíruješ do Firebase) | ne |

## Krok 0: Vyzkoušej si to nanečisto

1. Stáhni ZIP a **rozbal ho** (Windows: pravé tlačítko → „Extrahovat vše“).
2. Dvakrát klikni na `index.html`.
3. Nahoře uvidíš žlutý pruh **DEMO režim**. Data jsou jen v tomto prohlížeči.
4. Klikni na **Organizátor** → PIN `2468` → **Spustit teď** → **Zpět do hry** → založ tým.

## Krok 1: Založ projekt ve Firebase

1. Otevři <https://console.firebase.google.com> a přihlas se Google účtem.
2. Klikni na **Create a project** (Vytvořit projekt).
3. Napiš název, třeba `hra-praha`, a pokračuj.
4. Google Analytics **vypni**, nepotřebuješ ho. Pokud se Firebase ptá na AI pomocníka, také ho nepotřebuješ.
5. Počkej na vytvoření a klikni **Continue**.

Zůstaň na bezplatném tarifu **Spark**. Platební kartu nezadávej, pro tuto hru není potřeba.

## Krok 2: Vytvoř databázi

1. V levém menu otevři **Databases & Storage → Realtime Database**. (Pozor, ne „Firestore“.)
2. Klikni **Create database**.
3. Umístění vyber **Belgium (europe-west1)**.
4. Režim vyber **Locked mode** a potvrď.
5. Nahoře přepni na záložku **Rules**.
6. Všechno tam smaž, vlož tohle a klikni **Publish**:

```json
{
  "rules": {
    "hra": {
      ".read": true,
      ".write": true
    }
  }
}
```

Firebase tě upozorní, že pravidla jsou veřejná. U téhle hry s tím počítáme (viz „Na rovinu o bezpečnosti“ dole).

## Krok 3: Získej klíče a vlož je do souboru

1. Vlevo nahoře klikni na **Project Overview** (přehled projektu).
2. Klikni na ikonu **`</>`** (Web). Případně **Add app → Web**.
3. Přezdívka: `hra`. Políčko „Firebase Hosting“ **nezaškrtávej**. Klikni **Register app**.
4. Zobrazí se kód a v něm blok `const firebaseConfig = { ... }`. Z něj potřebuješ jen **hodnoty v uvozovkách**.
   (Kdykoli později je najdeš přes ⚙️ **Project settings → General → Your apps**.)
5. Otevři `1-firebase-klice.js` v **Poznámkovém bloku** (Windows). Na Macu je jistější upravit soubor až na GitHubu (krok 4, bod 6), protože TextEdit umí pokazit uvozovky.
6. Doplň hodnoty. Řádek `window.FIREBASE_KLICE = {` **nech být**, nepřepisuj ho na `const firebaseConfig`.

Výsledek vypadá takhle (s tvými údaji):

```js
window.FIREBASE_KLICE = {
  apiKey: "AIzaSy...",
  authDomain: "hra-praha.firebaseapp.com",
  databaseURL: "https://hra-praha-default-rtdb.europe-west1.firebasedatabase.app",
  projectId: "hra-praha",
  storageBucket: "hra-praha.firebasestorage.app",
  messagingSenderId: "1234567890",
  appId: "1:1234567890:web:abc123"
};
```

**Nejčastější chyba:** v kódu od Firebase chybí `databaseURL`. Najdeš ho v **Realtime Database → záložka Data**, je to adresa začínající `https://` nad stromem dat. Zkopíruj ji do `databaseURL`.

## Krok 4: Zveřejni hru zdarma na GitHub Pages (doporučuji)

1. Založ si účet na <https://github.com>.
2. Vpravo nahoře **+ → New repository**.
3. Repository name: `hra-praha`. Nech **Public**. Klikni **Create repository**.
4. Na další stránce klikni na odkaz **uploading an existing file**.
5. Přetáhni do okna **všechny rozbalené soubory** (ne ZIP a ne celou složku, jen soubory). Dole klikni **Commit changes**.
6. Chceš soubor upravit? Klikni na jeho název → ikona **tužky** → uprav → **Commit changes**.
7. Nahoře **Settings** → vlevo **Pages**.
8. U „Source“ zvol **Deploy from a branch**, Branch **main**, složka **/ (root)** → **Save**.
9. Počkej 1–3 minuty a obnov stránku. Objeví se adresa jako `https://tvojejmeno.github.io/hra-praha/`. **To je odkaz pro hráče.**

### Náhradní možnost: Netlify Drop

1. Otevři <https://app.netlify.com/drop> a přihlas se (nebo se zaregistruj).
2. Přetáhni tam rozbalenou složku nebo ZIP.
3. **Pozor:** nový projekt může být na bezplatném účtu soukromý. V nastavení viditelnosti projektu ho přepni na **veřejný** a vyzkoušej odkaz v anonymním okně.
4. Aktualizace: v projektu otevři **Production deploys** a přetáhni tam upravenou složku.

(Firebase Hosting jde také, ale vyžaduje instalaci nástrojů přes příkazovou řádku, proto ho vynechávám.)

## Krok 5: Ověř, že to funguje

1. Otevři odkaz na dvou telefonech.
2. **Žlutý pruh DEMO nesmí být vidět.** Pokud je, klíče nejsou správně vložené.
3. Na obou zadej stejný název týmu.
4. Spusť hru jako organizátor a na jednom telefonu splň úkol. Na druhém se hned změní.
5. Nakonec hru **resetuj**.

## Checklist před hrou

- [ ] Změň **PIN** i **tajný název** v `2-nastaveni.js` (nahoře v `window.ADMIN`).
- [ ] V aplikaci: **Organizátor → Všechny proměnné**: místo a čas srazu, informace o vlaku, penalizace, délka hry, kam posílat fotky.
- [ ] **Úkoly a bodování**: projdi body a vypni, co nechceš.
- [ ] Udělej zkušební kolo na dvou telefonech.
- [ ] **Resetuj hru.**
- [ ] **Nastav časy** startu a konce (nebo v den hry zmáčkni **Spustit teď**).
- [ ] Pošli týmům odkaz. Tip: v menu prohlížeče **Přidat na plochu**.
- [ ] Domluvte se na jedné skupině na fotky a videa. Aplikace splnění neověřuje, hraje se na čestné slovo a důkazy ve skupině.
- [ ] Powerbanky!

## Během hry (organizátor)

| Chci… | Kde |
|---|---|
| vidět skutečné skóre i během zmrazení | Organizátor → Skutečné skóre |
| opravit body, dát trest | ťukni na tým → Úprava bodů |
| potrestat pozdní příchod na vlak | ťukni na tým → Pozdní příchod (zadáš minuty) |
| opravit špatně vybranou provincii | ťukni na tým → Vliv v provinciích (−1 a +1) |
| zkontrolovat, co tým splnil | ťukni na tým → Historie týmu |
| vypnout nesplnitelný úkol | Úkoly a bodování → úkol → odškrtnout „aktivní“ |
| ukázat finální výsledky | **Odhalit výsledky všem** |

Doporučený konec: čas vyprší → zapíšeš penalizace → **Odhalit výsledky**. Výsledky = body za úkoly a karty − výměny a postihy ± tvoje úpravy + 25 za každou drženou provincii + vyhrané sázky.

## Jak přidat nebo upravit úkol

V `3-ukoly-a-karty.js` zkopíruj řádek a dej mu **nové unikátní `id`**:

```js
{ id: 'l18', kat: 'lehky', body: 10, nazev: 'Pozdrav', text: 'Pozdrav pět lidí.' },
```

- `kat` je `lehky`, `stredni` nebo `tezky`.
- `aktivni: false` úkol vypne.
- `bonus: { text: '…', body: 5 }` přidá zaškrtávátko za body navíc.

Úpravy udělané **v aplikaci mají přednost** před souborem. Zpět na hodnoty ze souboru se dostaneš tlačítkem „Obnovit ze souboru“. Soubory neměň uprostřed hry, na to slouží panel organizátora.

## Když něco nejde

| Problém | Řešení |
|---|---|
| Pořád svítí DEMO | `apiKey` nebo `databaseURL` je prázdné, nebo jsi nahrál starý soubor |
| „Databáze odmítla přístup“ | zkontroluj záložku **Rules** a klikni **Publish** |
| Navždy „Načítám hru…“ | překlep v upraveném souboru (chybějící čárka nebo uvozovka) |
| Navždy „Připojuji se ke hře…“ | špatná `databaseURL` nebo žádný signál |
| Změny nejsou vidět | GitHub potřebuje pár minut, pak stránku obnov (nebo zkus anonymní okno) |
| „Jsi offline“ | v metru bez signálu nejde potvrzovat, zkuste to o stanici dál |

## Struktura databáze

Vše je pod jedním uzlem `hra`:

```
hra/
  game/      start, end, revealed
  settings/  proměnné upravené v aplikaci
  taskEdits/ cardEdits/
  teams/<tým>/  slots, cards, used, curseQueue, done, score (historie bodů), bets, log
  influence/<provincie>/<tým>/  jeden záznam s časem a pořadím = jeden bod vlivu
```

Každá akce běží jako **transakce**, takže když oba z týmu kliknou naráz, úkol se započítá jen jednou. Zmrazená tabulka se počítá z historie bodů, takže funguje, i kdyby v tu chvíli neměl nikdo otevřený telefon.

## Na rovinu o bezpečnosti

Hra je stavěná pro kamarádskou partu:

- Přihlášení je bez hesla, takže kdo zná název týmu, může za něj hrát.
- Technicky zdatný hráč může v prohlížeči zjistit PIN, vidět zmrazené body nebo zapsat do databáze. U veřejného repozitáře na GitHubu je PIN vidět přímo v souboru.
- Nedávej do hry žádné osobní údaje.
- **Po hře** v záložce Rules nastav `".read": false, ".write": false` a klikni **Publish**.
