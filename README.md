# MONO HYBRYDA

Hybrydowa gra planszowa: fizyczna plansza z ilustracjami i karty pól z kodami QR, a telefon jest wspólnym bankiem i sędzią. Kostki są prawdziwe — gracze rzucają nimi na stole, przesuwają pionki, a telefon rozlicza pieniądze po zeskanowaniu karty pola. Aplikacja nie musi znać wyniku rzutu. Aplikacja jest w pełni statyczna (HTML, CSS, JavaScript), bez backendu i bez budowania.

## Analiza pomysłu

**Co robi telefon**

- pilnuje kolejki i pokazuje przyciski: skan pola, dublet, koniec tury, zarządzanie posesjami,
- zapisuje salda, właścicieli posesji, domy i hotele,
- rozlicza zakupy, czynsze, podatki, karty i więzienie,
- wykrywa bankructwo i kończy grę,
- generuje karty QR, planszę i akcesoria do druku.

**Dlaczego to działa**

- Skanowanie karty pola lub gracza zastępuje większość klikania: „kupuję” to przyłożenie swojej karty, a „płacę” to przyłożenie karty płatnika.
- Fizyczna plansza i pionki zostają na stole, więc gracze nadal widzą sytuację na żywo.
- Jedna aplikacja prowadzi rozliczenia za wszystkich, więc nikt nie musi liczyć gotówki ani pilnować książeczki.

**Decyzje projektowe**

- **Jeden wspólny telefon na stół.** Prototyp nie synchronizuje wielu telefonów. To upraszcza grę i nie wymaga kont ani serwera.
- **Karta QR + plan B.** Na planszy są nazwy i ilustracje, a kody QR są tylko na kartach pól i kartach graczy. Gdy kamera nie działa (brak HTTPS, brak zgody, słabe światło), kod można wpisać ręcznie albo wybrać zdjęcie QR z galerii.
- **Własna plansza „MONO HYBRYDA”.** 40 pól, 22 nieruchomości, 4 dworce, 2 media, podatki, Szansa i Kasa Społeczna, waluta zł. Inspiracja klasycznym Monopoly, bez kopiowania nazw i szaty graficznej.
- **Dane tylko na telefonie.** Stan gry i ustawienia (także wybór kamery) są w `localStorage`, gra zapisuje się sama.
- **Prototyp bez ręcznych korekt salda.** Ważniejsze jest sprawdzenie głównego przepływu niż wszystkie wyjątki.

**Ryzyka i ograniczenia**

- Kamera w przeglądarce wymaga HTTPS lub `localhost`.
- Aplikacja nie sprawdza, czy pionek naprawdę stoi na zeskanowanym polu. To działa na zaufanie przy stole.
- QR to zwykły tekst (`MH1-F07`, `MH1-P1`). Kto zna kod, może go wpisać ręcznie.

## Co działa

- Ekran startowy, lobby z dodawaniem i usuwaniem graczy (2–6 osób), imiona, wybór kart.
- Dodawanie gracza przez kamerę, zdjęcie QR albo kod ręczny (`P1`–`P6`).
- Ruch bez wpisywania kostek: gracz rzuca prawdziwymi kostkami, przesuwa pionek i skanuje pole, na którym stanął. Po rozliczeniu wybiera „Dublet — rzucam jeszcze raz” albo „Zakończ turę”. Aplikacja liczy dublety z rzędu: trzeci dublet automatycznie wysyła gracza do więzienia i kończy turę.
- Skan pola po ruchu (`F0`–`F39` lub `F00`–`F39`). Premia za Start (200 zł) dolicza się sama, gdy zeskanowane pole ma niższy numer niż poprzednie.
- Zakup posesji: po zeskanowaniu wolnego pola skaner karty gracza otwiera się sam. Przyłożenie karty kupuje posesję; jest też opcja „Nie kupuję”.
- Licytacja: gdy gracz nie kupi pola, pole trafia na licytację. Aplikacja po kolei wskazuje graczy. Wskazany gracz wpisuje kwotę (od najwyższej oferty + 1 zł) i podbija albo się wycofuje. Ostatnia oferta wygrywa — zwycięzca od razu płaci i dostaje pole. Gdy wszyscy się wycofają, pole zostaje wolne.
- Czynsz z cudzego pola (z domami/hotelem, dworce i media): po zeskanowaniu pola aplikacja liczy należność i sama otwiera skaner karty płatnika. Przyłożenie karty pobiera czynsz i przekazuje go właścicielowi. Przy mediach sam wpisujesz kwotę czynszu z rzutu kostkami (4 × albo 10 × suma oczek) i przykładasz kartę — aplikacja nie musi znać wyniku kostek.
- Podatki i karty z opłatą: skaner karty płatnika otwiera się sam po zeskanowaniu pola; przyłożenie karty pobiera opłatę.
- Więzienie: gracz wychodzi dubletem albo płaci 50 zł kaucji kartą gracza, potem skanuje pole, na którym stanął pionek. Może też zostać i zakończyć turę.
- Karty Szansa i Kasa Społeczna losowane w aplikacji (talie po 12 kart).
- Bankructwo: dług wobec gracza przechodzi z gotówką i posesjami na właściciela, dług wobec banku wraca do banku. Gra kończy się, gdy zostaje jeden aktywny gracz.
- Panel boczny: budowa/sprzedaż domów, hotel, zastaw i wykup zastawu, gracze, historia ruchów, dostęp do druku i zasad, nowa gra.
- Pełna historia zdarzeń i podgląd planszy na żywo z pionkami, właścicielami i aktualnie skanowanym polem (pole tury ma jasnozieloną ramkę, innej barwy niż gracze).
- Podgląd posiadanych kart: sekcja „Twoje karty” na ekranie gry i lista posesji w panelu.
- Skaner QR: kompaktowy ekran z podglądem planszy i skrótami (np. „Zakończ turę”, „Nie kupuję”); wybór kamery (przednia, tylna albo konkretna kamera wykryta w urządzeniu, np. kamera laptopa); wybór zapisuje się na urządzeniu.
- Wydruk: plansza z ilustracjami i nazwami, bez kodów QR (4 strony A4 poziomo), 40 kart pól z kodami QR (5 stron A4 pionowo), 6 kart graczy z kodami QR (1 strona A4 pionowo).

## Jak uruchomić

Wymagany jest Node.js 18+ (do wbudowanego serwera statycznego). Aplikacja nie ma zależności runtime.

```bash
npm start
```

Otwórz `http://127.0.0.1:4173`. Zatrzymanie serwera: `Ctrl+C`. Gdy port 4173 jest już zajęty, serwer to zgłosi i zakończy się bez błędu. Wtedy zamknij poprzedni serwer albo użyj innego portu: `PORT=4174 npm start` (w Windows PowerShell: `$env:PORT = "4174"; npm start`).

Bez npm działa też:

```bash
node scripts/serve.mjs
```

Nie otwieraj `index.html` przez `file://` — moduły ES i skaner wymagają serwera HTTP.

### Telefon w sieci lokalnej

```bash
HOST=0.0.0.0 npm start
```

W Windows PowerShell:

```powershell
$env:HOST = "0.0.0.0"; npm start
```

Wejdź na telefonie pod `http://ADRES-KOMPUTERA:4173`. Po HTTP kamera może być zablokowana przez przeglądarkę — wtedy wpisz kod ręcznie albo wybierz zdjęcie QR. Pełna kamera działa na `localhost` lub przez HTTPS (np. po wdrożeniu na darmowy hosting).

## Jak grać

1. „Nowa gra” → dodaj graczy: zeskanuj kartę gracza (albo wpisz `P1`–`P6`) i podaj imię.
2. „Rozpocznij grę”. Telefon pokazuje, kto rzuca.
3. Rzuć prawdziwymi kostkami na stole i przesuń pionek na planszy.
4. Zeskanuj kartę pola, na którym stanął pionek.
5. Jeśli pole jest wolne: aplikacja od razu otworzy skaner karty gracza. Przyłóż kartę, aby kupić, albo wybierz „Nie kupuję” — wtedy zaczyna się licytacja. Aplikacja wskazuje, kto licytuje; wpisz kwotę i podbij albo wybierz „Wycofuję się”.
6. Jeśli pole należy do kogoś innego: aplikacja policzy czynsz i sama otworzy skaner karty gracza. Przyłóż kartę płatnika, aby zapłacić. Przy mediach wpisz kwotę czynszu z rzutu kostkami (4 × albo 10 × suma oczek) i przyłóż kartę.
7. Na początku tury lub po rozliczeniu postoju otwórz „Panel”, aby budować, sprzedawać, zastawiać i wykupować. Jeśli po rozliczeniu wypadł dublet, wybierz „Dublet — rzucam jeszcze raz”. W przeciwnym razie wybierz „Zakończ turę”.

Standardowe kroki nie wymagają dodatkowego potwierdzania: skan karty jest potwierdzeniem, a skaner płatności otwiera się sam. Panel służy tylko do rzeczy dodatkowych.

## Kody QR i kody

Kody QR są tylko na kartach pól i kartach graczy. Plansza ma nazwy, ceny i ilustracje — bez kodów.

- Pola: `MH1-F00` … `MH1-F39` (ręcznie: `F0`–`F39` lub `F00`–`F39`).
- Gracze: `MH1-P1` … `MH1-P6` (ręcznie: `P1`–`P6`).
- Parser przyjmuje małe litery, `MH1-` i `MH1:`.
- Karty są generowane w aplikacji lokalnie (biblioteka `qrcode-generator`), bez internetu.

## Druk

W aplikacji wybierz „Drukuj zestaw” (ekran startowy lub panel gry). Są trzy zakładki:

| Zakładka | Format | Ilość | Uwagi |
| --- | --- | --- | --- |
| Plansza | 4 strony A4 poziomo | 1 plansza | Skala 100%, marginesy brak, po złożeniu 2 × 2: 51,7 × 35,2 cm |
| Karty pól | 5 stron A4 pionowo | 40 kart | Skala 100%, marginesy brak, wyciąć po przerywanych liniach |
| Karty graczy | 1 strona A4 pionowo | 6 kart | Skala 100%, marginesy brak, wyciąć po przerywanych liniach |

Każdy zestaw ma trzy wersje do wyboru w widoku druku:

- **Pełna** — kolory i ilustracje (jak dotąd).
- **Monochromatyczna** — białe tła, czarne akcenty, ilustracje w odcieniach szarości. Do druku na czarno-białej drukarce. Grupy pól mają numer (1–10) i własny czarno-biały wzorek na pasku pola i na górze karty.
- **Okrojona** — bez ilustracji, ikon i teł, większy tekst i mocne kontury. Do taniego druku, zużywa najmniej tuszu. Grupy pól mają numer (1–10) i cienki pasek w kolorze grupy.

W oknie drukowania włącz tło i grafiki oraz wyłącz nagłówki i stopki. Przycisk „Drukuj / PDF” otwiera systemowe okno druku. Na komputerze można też zapisać PDF.

## Wdrożenie na darmowy hosting

Aplikacja to zwykłe pliki statyczne. Wgraj na hosting obsługujący HTTPS (GitHub Pages, Netlify, Cloudflare Pages, Vercel itp.):

```text
index.html
styles.css
print.css
manifest.webmanifest
assets/
src/
vendor/
```

Pliki `tests/`, `scripts/`, `README.md`, `.gitignore` nie są potrzebne na hostingu. Wszystkie ścieżki są względne (`./`), więc projekt działa też w podkatalogu, np. na GitHub Pages. HTTPS daje dostęp do kamery w telefonie.

**Bonto (i inne hostingi Node.js).** Jeśli wgrasz całe repozytorium, hosting widzi `package.json` z `npm start` i uruchamia `scripts/serve.mjs` jako aplikację Node. Serwer wykrywa wtedy `PORT` od hostingu i nasłuchuje na `0.0.0.0`, więc jest dostępny z zewnątrz. Możesz też wgrać tylko pliki z listy powyżej, bez `package.json` i `scripts/` — wtedy Bonto obsługuje projekt jako zwykłą stronę statyczną i nie zużywa godzin Node.

## Struktura projektu

```text
index.html               punkt wejścia aplikacji
styles.css               style interfejsu
print.css                style podglądu i wydruku (A4, strony nazwane)
manifest.webmanifest     manifest PWA
src/main.js              interfejs, skaner, panel, routing ekranów
src/game.js              logika gry (stan, akcje, rozliczenia, bankructwo)
src/data.js              plansza, gracze, talie kart, formatowanie kwot
src/codes.js             parser kodów QR
src/qr.js                generowanie SVG kodów QR
src/icons.js             ikony SVG
src/print.js             generowanie arkuszy do druku
src/board-art.js         ilustracje SVG pól planszy do druku
scripts/serve.mjs        prosty serwer statyczny (bez zależności)
vendor/                  lokalne biblioteki QR + ich licencje
assets/fonts/            lokalne fonty + licencje OFL
tests/game.test.mjs      22 testy logiki (Node test runner)
```

## Testy

```bash
npm test
```

Uruchamia 25 testów logiki gry: lobby, start, skan pola, dublet, więzienie, zakup, licytacja, czynsz, media, podatki, karty, budowa, sprzedaż, zastaw, bankructwo i koniec gry.

Testy przeglądarkowe (Playwright + Chrome) zostały wykonane podczas tworzenia prototypu: przepływ lobby → gra → skan → zakup → czynsz → bankructwo, więzienie, panel, modale, wydruk PDF (4 strony planszy poziom, 5 stron kart pól pion, 1 strona kart graczy pion) oraz układ na szerokościach 360, 390, 768 i 1440 px. Nie są dołączone do repozytorium, bo wymagają lokalnego Chrome i pakietu `playwright-core`.

## Ograniczenia v1

- Brak ręcznych korekt salda.
- Brak kart „wyjdź z więzienia”.
- Brak sprzedaży posesji między graczami; jest zastaw i bankructwo.
- Sprzedaż hotelu zwraca połowę kosztu budowy i przywraca 4 domy; sprzedaż domu zwraca połowę kosztu.
- Bankructwo jest automatyczne: posesje przechodzi wierzyciel (dług wobec gracza) albo bank (dług wobec banku), bez aukcji.
- Jeden wspólny telefon; brak synchronizacji wielu telefonów i brak kont użytkowników.
- Stan gry jest w `localStorage` jednej przeglądarki. Wyczyszczenie danych strony usuwa zapis.
- Kamera wymaga HTTPS lub `localhost`; bez niej zostaje kod ręczny albo zdjęcie QR.
- Wybór kamery zależy od przeglądarki i urządzenia. Na telefonie działają przednia i tylna kamera; kamery laptopa widać na liście po pierwszym zezwoleniu na kamerę.
- Brak trybu offline (PWA nie buforuje plików).

## Możliwe następne kroki

- Synchronizacja kilku telefonów (np. przez pokój z kodem).
- Handel między graczami.
- Karty „wyjdź z więzienia” i bardziej rozbudowane talie.
- PWA z trybem offline i instalacją na ekranie głównym.
- Statystyki, dźwięki i większe plansze tematyczne.

## Licencje

- `vendor/qrcode.js` — qrcode-generator (Kazuhiko Arase), licencja MIT. Pełny tekst: `vendor/licenses/qrcode-generator-LICENSE.txt`.
- `vendor/html5-qrcode.min.js` — html5-qrcode (Minhaz / mebjas), licencja Apache-2.0. Pełny tekst: `vendor/licenses/html5-qrcode-LICENSE.txt`.
- Fonty w `assets/fonts/` — Bricolage Grotesque, DM Sans, DM Mono z Google Fonts, licencja SIL Open Font License 1.1. Teksty: `assets/fonts/licenses/`.
- Kod aplikacji i grafiki w tym prototypie są częścią projektu.
