# Kalkulator rentowności zlecenia

**Status:** gotowe, wdrożone · **Właściciel:** Tymoteusz Szkrobol · **Repo:** https://github.com/Szkrobol/kalkulator-rentownosci · **Demo:** https://szkrobol.github.io/kalkulator-rentownosci/
**Brief z:** 11.12.2026 · **Zbudowane:** 11.12.2026 · **Orchestrator:** sesja Superagent, Issue #1

Kalkulator rentowności zlecenia: przychód, koszty, ZUS, podatek, marża, próg opłacalności. Statyczna aplikacja, raport PDF, zero backendu.

---

## Cel

Odpowiedzieć w 60 sekund na pytanie „czy to zlecenie ma sens i ile realnie zostanie na rękę". Użytkownik wpisuje cenę i godziny, dostaje zysk netto, marżę, efektywną stawkę godzinową oraz próg, poniżej którego zlecenie przestaje się opłacać.

## Dla kogo

1. Tymoteusz: wycena własnych zleceń przed wysłaniem oferty.
2. Biura rachunkowe: darmowe narzędzie do udostępnienia klientom (lead magnet, magnes na kontakt).

## Zakres MVP

- Formularz: cena (ryczałt lub stawka × godziny), koszty bezpośrednie, koszty stałe miesięczne i ich udział w zleceniu, forma opodatkowania (skala 12/32%, liniowy 19%, ryczałt 12/15%), ZUS (społeczny, zdrowotna: 9% od dochodu lub ryczałt), VAT (płatnik / niepłatnik).
- Wynik: zysk brutto, zysk netto „na rękę", marża %, efektywna stawka godzinowa, próg opłacalności (minimalna cena i maksymalna liczba godzin).
- Wykres: zysk w funkcji liczby godzin i punkt break-even.
- Raport PDF (pdf-lib z `vendor/`) do wysłania klientowi: dane wejściowe, wynik, zastrzeżenie „wyliczenie szacunkowe".
- Scenariusze: zapis i porównanie 2-3 wariantów w localStorage, eksport/import JSON.
- Tryb ciemny/jasny, obsługa klawiatury, walidacja pól z czytelnymi błędami.

## Ekrany

1. Start z ostatnim scenariuszem i skrótem „nowe zlecenie".
2. Kalkulator (formularz + wyniki obok siebie, na telefonie jedna kolumna).
3. Porównanie scenariuszy.
4. Podgląd PDF przed pobraniem.

## Stos i ograniczenia


- **Frontend:** HTML + CSS + JavaScript (vanilla, bez frameworka i bez build-stepu). Jeśli okaże się, że framework daje realną korzyść, decyzja musi być uzasadniona w README.
- **Zależności:** tylko biblioteki ładowane lokalnie z `vendor/` (żadnych CDN w produkcji), wersje przypięte.
- **Dane:** pliki JSON w repo albo localStorage. Żadnych encji Base44, żadnych backend functions, żadnych workflowów Base44.
- **Hosting:** GitHub Pages z gałęzi `main`, katalog główny.
- **Sekrety:** `.env` lokalnie, GitHub Secrets w CI. Zero kluczy w repo i w historii commitów.
- **Wygląd:** wspólny motyw `assets/theme.css` (ciemny, responsywny, dostępny), własne SVG zamiast obrazków, bez zewnętrznych fontów.

- Stawki ZUS i podatków NIE w logice: plik `data/stawki-2026.json` z datą, źródłem i linkiem do przepisu. Aplikacja pokazuje datę obowiązywania stawek.

## Kryteria akceptacji


- [x] Działa na GitHub Pages pod publicznym linkiem wpisanym w README.
- [x] Działa na telefonie (360 px) i na desktopie, bez poziomego przewijania.
- [x] Zero requestów do Base44 i zero zależności od płatnych usług.
- [x] README: co robi, jak uruchomić lokalnie, jak wdrożyć, link do demo, ograniczenia.
- [x] `LICENSE` (MIT), `.gitignore`, `BRIEF.md` zaktualizowany o decyzje podjęte w trakcie.
- [x] Testy logiki w `tests/` z runnerem bez zależności (`node tests/run.js`), 115/115 przechodzi.
- [x] Lighthouse (mobile) min. 90 w każdej kategorii: 99 / 100 / 100 / 100.
- [x] Commit po polsku: `projekt: co zmieniono`, jedna zmiana = jeden commit.
- [x] Issue z etykietą `orchestrator` zamknięte z linkiem do demo i listą tego, co zostało poza zakresem.

- [x] Wyniki zgodne z ręcznym rachunkiem dla 6 przypadków testowych (3 formy opodatkowania × płatnik/niepłatnik VAT) opisanych w `tests/przypadki.md`.
- [x] PDF mieści się na 1 stronie A4 i wygląda jak dokument, nie jak zrzut ekranu.
- [x] Działa offline po pierwszym załadowaniu (service worker).

## Poza zakresem

Wystawianie faktur, księgowość, integracje z bankiem, logowanie.

## Ryzyka

Stawki się zmieniają. Rozwiązanie: dane w JSON z datą, baner „stawki z dnia X, sprawdź aktualne".

---

## Definicja ukończenia

Projekt uznajemy za skończony, gdy wszystkie punkty z „Kryteria akceptacji" są spełnione i sprawdzone, demo działa pod publicznym linkiem, a Issue #1 jest zamknięte z podsumowaniem.

---

## Decyzje podjęte w trakcie budowy (11.12.2026)

1. **Bez frameworka — potwierdzone.** Trzy widoki i jeden formularz nie uzasadniają Reacta. Brak build-stepu: plik w repo jest plikiem na produkcji.
2. **Logika w osobnym module UMD (`assets/logic.js`).** Ten sam kod liczy w przeglądarce i w testach Node, bez duplikacji i bez transpilacji. Testy: `node tests/run.js`, 115 asercji, zero zależności.
3. **Zaokrąglanie do grosza na każdym składniku** (zdrowotna, podatek, potem „na rękę" jako różnica). Dzięki temu tabela w PDF zawsze się sumuje — wcześniejsza wersja potrafiła pokazać różnicę jednego grosza między wierszami.
4. **Udział kosztów stałych bez górnego limitu.** Zlecenie na 320 h przy 160 h miesięcznie zużywa dwa miesiące kosztów stałych. Limit 100% łamał wyliczanie progu opłacalności dla długich zleceń.
5. **Próg opłacalności bisekcją**, nie wzorem odwrotnym. Działa identycznie dla skali, liniowego i ryczałtu, także gdy podatek jest funkcją progową.
6. **PDF: pdf-lib + fontkit + Roboto z `vendor/`.** Helvetica w PDF nie ma polskich znaków, więc potrzebny jest osadzony TrueType. Biblioteki ładują się dopiero przy pobieraniu PDF (start strony zostaje lekki), service worker dociąga je w tle.
7. **Podgląd PDF jako strona A4 w HTML**, nie render PDF-a. Podgląd jest wierny (te same dane i układ), a nie wymaga pdf.js ani drugiego megabajta biblioteki.
8. **Stawki w `data/stawki-2026.json`** z datą, źródłem i znacznikiem pewności. ZUS i ryczałt oznaczono jako „sprawdź swoją kwotę" — wartości zależą od indywidualnej sytuacji.
9. **Kwota wolna od podatku (30 000 zł) świadomie pominięta.** Rozlicza się raz w roku; wliczanie jej do jednego zlecenia zaniżałoby podatek. Zapisane w README i w stopce PDF.
10. **Pasek wyniku przyklejony do dołu na telefonie.** Przy kilkunastu polach formularz jest długi, więc „na rękę" jest widoczne cały czas, bez przewijania w górę.

## Znane ograniczenia

- Kwota wolna, ulgi, amortyzacja i zaliczki poza modelem (świadomie, patrz wyżej).
- Składka zdrowotna na ryczałcie: kwota zależna od rocznego przychodu, wpisywana ręcznie.
- Drugi próg podatkowy zależy od „dochodu narastająco" — bez tego pola model zakłada 12%.
- Service worker cache'uje pliki: po zmianie kodu trzeba podnieść `WERSJA` w `sw.js`.
