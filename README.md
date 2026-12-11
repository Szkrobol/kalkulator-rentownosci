# Kalkulator rentowności zlecenia

**Demo:** https://szkrobol.github.io/kalkulator-rentownosci/ · **Licencja:** MIT · **Zero zależności od Base44**

Odpowiada w 60 sekund na pytanie „czy to zlecenie ma sens i ile realnie zostanie na rękę". Wpisujesz cenę i godziny, dostajesz zysk netto, marżę, efektywną stawkę godzinową, próg opłacalności, wykres zysku od liczby godzin i jednostronicowy raport PDF dla klienta.

Statyczna strona: HTML + CSS + JavaScript bez frameworka i bez build-stepu. Dane zostają w przeglądarce (localStorage), nic nie idzie na serwer.

## Co potrafi

- **Formularz:** cena ryczałtem albo stawka × godziny, koszty bezpośrednie, koszty stałe firmy i ich udział w zleceniu (według godzin albo procentem), forma opodatkowania (skala 12/32%, liniowy 19%, ryczałt 12/15%), ZUS społeczny, składka zdrowotna, VAT (płatnik / niepłatnik).
- **Wynik na żywo:** zysk brutto, zysk netto „na rękę", marża, stawka godzinowa, próg opłacalności (minimalna cena i maksymalna liczba godzin).
- **Wykres** zysku w funkcji godzin z zaznaczonym punktem break-even (własny SVG, bez biblioteki).
- **Raport PDF** na jedną stronę A4: karta wyniku, rozliczenie, struktura ceny, wnioski i zastrzeżenie „wyliczenie szacunkowe". Podgląd strony przed pobraniem. Można ukryć ZUS i podatek, gdy PDF idzie do klienta.
- **Scenariusze:** zapis wariantów w localStorage, porównanie 2–3 obok siebie, eksport i import JSON.
- **Tryb jasny/ciemny**, obsługa klawiatury, walidacja pól z komunikatami po polsku, praca offline po pierwszym wejściu (service worker).

## Jak liczy

Kolejność i wzory są jawne w `assets/logic.js` (funkcja `oblicz`). Wszystko liczone w złotych, zaokrąglane do grosza na każdym składniku — tak jak robi to US i ZUS — więc tabela w PDF zawsze się sumuje.

| Krok | Wzór |
|---|---|
| Przychód | cena ryczałtem **albo** stawka × godziny |
| Koszty bezpośrednie | kwota z faktur; u niepłatnika VAT powiększona o VAT (VAT jest kosztem) |
| Udział zlecenia | godziny ÷ godziny w miesiącu (albo procent wpisany ręcznie) |
| Koszty stałe | (koszty stałe miesięczne + ZUS społeczny) × udział |
| Dochód | przychód − koszty bezpośrednie − koszty stałe |
| Składka zdrowotna | 9% dochodu (skala, liniowy) albo kwota miesięczna × udział (ryczałt) |
| Podatek | skala 12% do 120 000 zł i 32% powyżej (z uwzględnieniem „dochodu narastająco"), liniowy 19% minus zdrowotna, ryczałt 12/15% od przychodu minus 50% zdrowotnej |
| Na rękę | dochód − zdrowotna − podatek |
| Próg opłacalności | miejsce zerowe „na rękę" liczone metodą bisekcji (osobno dla ceny i dla godzin) |

### Uproszczenia — przeczytaj przed wysłaniem oferty

- **Kwota wolna od podatku (30 000 zł) nie jest uwzględniana.** Rozlicza się ją raz w roku, więc wliczanie jej do jednego zlecenia zaniżałoby podatek.
- **Ulgi, amortyzacja i zaliczki** poza modelem. Koszty stałe wpisujesz jako miesięczną kwotę, jaką realnie ponosisz.
- **Składka zdrowotna na ryczałcie** zależy od rocznego przychodu (60% / 100% / 160% / 300% przeciętnego wynagrodzenia). Wpisujesz własną kwotę z PUE ZUS; domyślna to najniższy przedział.
- **Drugi próg podatkowy** zależy od tego, ile już zarobiłeś w roku. Pole „dochód narastająco" pozwala to ująć.
- To nie jest porada podatkowa. Stawki są w `data/stawki-2026.json` z datą i źródłem, a aplikacja pokazuje datę ich obowiązywania.

## Uruchomienie lokalne

```bash
git clone https://github.com/Szkrobol/kalkulator-rentownosci.git
cd kalkulator-rentownosci
python3 -m http.server 8000
# otwórz http://localhost:8000
```

Nie otwieraj `index.html` bezpośrednio z dysku: service worker i `fetch` danych stawek wymagają serwera HTTP.

## Testy

```bash
node tests/run.js
```

Bez instalacji, bez zależności. 115 asercji: sześć przypadków policzonych ręcznie (`tests/przypadki.md`), progi podatkowe, próg opłacalności, walidacja, normalizacja danych, formatowanie kwot i zachowanie modelu (np. niepłatnik VAT zawsze wychodzi gorzej niż płatnik).

## Wdrożenie

GitHub Pages z gałęzi `main`, katalog główny. Push do `main` publikuje zmiany w ciągu minuty. Nie ma build-stepu, więc pliki z repo są tym, co dostaje przeglądarka.

Alternatywy bez zmiany kodu: Netlify, Cloudflare Pages albo Vercel — wystarczy wskazać katalog główny, bez komendy build.

Przy zmianie plików podnieś `WERSJA` w `sw.js`, żeby przeglądarki pobrały nową wersję cache.

## Struktura

```
.
├── index.html            # cały interfejs (trzy widoki w zakładkach)
├── assets/
│   ├── theme.css         # wspólny motyw (kolory, typografia, tryb jasny/ciemny)
│   ├── app.css           # układ i komponenty aplikacji
│   ├── logic.js          # czysta logika wyliczeń (UMD: przeglądarka + Node)
│   ├── app.js            # formularz, wykres, scenariusze, podgląd PDF
│   └── pdf.js            # generowanie raportu A4 na pdf-lib
├── data/stawki-2026.json # stawki podatków i składek + data, źródła, zastrzeżenia
├── vendor/               # biblioteki lokalnie, wersje przypięte (patrz vendor/README.md)
├── tests/                # run.js + przypadki.md
├── sw.js                 # service worker (offline)
├── BRIEF.md              # zakres, kryteria akceptacji, decyzje
└── README.md
```

## Decyzje projektowe

- **Bez frameworka.** Trzy widoki, jeden formularz i wykres SVG nie potrzebują Reacta. Brak build-stepu oznacza, że plik w repo to plik na produkcji, a projekt przetrwa zmianę mody i narzędzi.
- **Rachunek w osobnym pliku (`assets/logic.js`)** jako moduł UMD: ten sam kod działa w przeglądarce i w testach Node, bez duplikatów i bez transpilacji.
- **PDF przez pdf-lib + fontkit + Roboto** (wszystko w `vendor/`, wersje przypięte). Polskie znaki wymagają osadzonego fontu TrueType, więc standardowe Helvetiki z PDF-a odpadają. Biblioteki ładują się dopiero przy pierwszym pobraniu PDF, żeby start strony pozostał lekki.
- **Próg opłacalności liczony bisekcją**, a nie wzorem odwrotnym — dzięki temu działa niezależnie od tego, czy podatek jest liniowy, progowy czy ryczałtowy.
- **Wszystkie stawki w JSON**, nie w kodzie. Zmiana przepisów to edycja jednego pliku, bez ruszania logiki.
- **Zero zewnętrznych requestów.** Brak CDN, brak fontów Google, brak analityki. Strona działa w trybie offline i nie zależy od żadnej płatnej usługi.

## Jakość

Lighthouse (mobile, profil „mobile", serwer lokalny, 11.12.2026):

| Kategoria | Wynik |
|---|---|
| Wydajność | 99 |
| Dostępność | 100 |
| Dobre praktyki | 100 |
| SEO | 100 |

CLS 0,02 · TBT 0 ms · LCP 1,6 s. Brak błędów w konsoli. Układ sprawdzony przy 360 px i 1280 px — bez poziomego przewijania.

## Poza zakresem

Wystawianie faktur, księgowość, integracje z bankiem, logowanie, konta użytkowników, chmura. To świadomie narzędzie lokalne: dane nie opuszczają przeglądarki.

## Licencja

MIT — szczegóły w [LICENSE](LICENSE).
