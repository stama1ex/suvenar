# Suvenar: suveniruri din Moldova care prind viață

Site de prezentare pentru brandul Suvenar (S.R.L. Starion Digital, Republica Moldova): magneți, farfurii,
felicitări, brelocuri și statuete. Unele suveniruri prind viață când îndreptați camera telefonului spre ele.

> Acest website a fost realizat în cadrul competiției „Tekwill Junior Ambassadors” organizată de proiectul „Tekwill în Fiecare Școală” și nu reflectă neapărat opinia proiectului.

Adresa site-ului: https://tja.suvenar.com

## Ce poate face vizitatorul

- caută un suvenir în catalog (146 de modele, 5 categorii), cu sau fără diacritice;
- adună suvenirurile în coș și trimite o cerere, fără cont și fără parolă;
- găsește magazinul cel mai apropiat (79 de puncte de vânzare în 26 de localități);
- rotește un magnet în 3D și vede cum funcționează realitatea augmentată;
- îndreaptă camera spre unul dintre cele zece suveniruri din set și îl vede prinzând viață;
- comandă animarea unui desen, a unei invitații sau a unei cărți de vizită (pagina Servicii);
- alege limba (română, rusă, engleză) și tema (luminoasă, întunecată, monocromă, ca în sistem).

## Tehnologii

HTML, CSS și JavaScript scrise direct, fără framework, fără constructor de site-uri și fără pas de compilare:
browserul primește exact fișierele din acest folder. Nu există server propriu. Cererile se păstrează în Supabase.

## Folderele

| Folder | Ce conține |
|---|---|
| `*.html` | câte un fișier pentru fiecare pagină |
| `css/` | stilurile; culorile și dimensiunile comune sunt în `tokens.css` |
| `js/` | codul: `pages/` pentru fiecare pagină, `layout/` antet și subsol, `lib/` funcții comune, `catalog/`, `home/`, `how/`, `shops/`, `request/`, `services/`, `three/`, `prism/`, `glass/`, `ar/` |
| `data/` | produsele, magazinele, scenele și suvenirurile AR, în format JSON |
| `i18n/` | textele interfeței în cele trei limbi |
| `img/`, `video/`, `fonts/` | imagini WebP, filme scurte, două fonturi |
| `models/` | modelele 3D din pagini |
| `ar/` | materialele pentru realitatea augmentată: mărci, modele, filme, voce |
| `vendor/` | cele două biblioteci, cu licențele lor |
| `docs/` | tabelul Supabase pentru cereri |

## Cum se pornește

Site-ul folosește module JavaScript și citește fișiere JSON, de aceea nu merge deschis direct din folder
(`file://`). Este nevoie de un server static simplu, de exemplu extensia **Live Server** din Visual Studio Code:
deschideți folderul, apoi „Open with Live Server” pe `index.html`.

Camera se deschide numai prin `https` sau pe `localhost`.

## Biblioteci

| Bibliotecă | Versiune | Licență | Pentru ce |
|---|---|---|---|
| [Three.js](https://threejs.org) | 0.182.0 | MIT | afișarea modelelor 3D ale suvenirurilor |
| Draco și meshopt, parte din pachetul Three.js | din Three.js 0.182.0 | Apache 2.0, MIT | despachetarea modelelor 3D comprimate |
| [8th Wall](https://8thwall.org) | 0.1.0-sd.2 | MIT | recunoașterea suvenirului în imaginea camerei; conține un modul WebAssembly |

**Three.js și 8th Wall au fost permise în scris de organizatorii competiției, la 29.12.2026.**

Bibliotecile se încarcă doar când este nevoie de ele. Pot fi oprite din `js/config.js`
(`MODELS_ENABLED` și `AR_ENABLED`): site-ul rămâne util, cu imagini și filme în locul scenelor 3D.

Fonturi: Geist și Sofia Sans Extra Condensed, ambele cu licența SIL Open Font License 1.1 (`fonts/OFL.txt`).

## De unde sunt materialele

- Fotografiile, modelele 3D, filmele, vocea și datele despre produse și magazine aparțin brandului Suvenar
  (S.R.L. Starion Digital) și provin de pe https://www.suvenar.com.
- Textele interfeței provin de pe același site; paginile „Despre noi”, „Condiții de utilizare” și
  „Politica de confidențialitate” au fost scrise pentru această versiune.
- Harta de pe pagina „Contacte” folosește OpenStreetMap (© contribuitorii OpenStreetMap).

## Cum se activează cererile (Supabase)

Site-ul este deja legat de un proiect Supabase gratuit: adresa și cheia publică sunt în `js/config.js`.
Cererile se văd în **Table Editor**, tabelul `requests`. Dacă baza nu răspunde, formularul păstrează datele
introduse și propune trimiterea prin e-mail, telefon sau Telegram.

Pentru a lega un alt proiect:

1. Creați un proiect gratuit pe https://supabase.com.
2. Deschideți **SQL Editor** și rulați `docs/supabase.sql`. Fișierul creează tabelul `requests` și regulile lui:
   vizitatorul poate doar să adauge o cerere, nu poate citi, modifica sau șterge.
3. Din setările proiectului copiați adresa și cheia **publică** (`sb_publishable_…` sau `anon`) în `js/config.js`:
   `SUPABASE_URL` și `SUPABASE_KEY`. Cheia secretă nu se pune niciodată în site.
4. Trimiteți o cerere de probă și verificați că apare în **Table Editor**.

Un proiect gratuit se oprește după aproximativ o săptămână fără activitate. Înainte de prezentare intrați în
panoul Supabase și, dacă este oprit, reporniți-l.

## Confidențialitate

Site-ul nu folosește cookie-uri, publicitate sau contoare de vizite. Limba, tema și coșul de suveniruri rămân în
browserul vizitatorului. Imaginea camerei și poziția sunt prelucrate pe dispozitiv și nu sunt trimise.
