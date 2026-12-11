# Kalkulator rentowności zlecenia

**Status:** w budowie · **Właściciel:** Tymoteusz Szkrobol · **Repo:** https://github.com/Szkrobol/kalkulator-rentownosci · **Demo:** https://szkrobol.github.io/kalkulator-rentownosci/
**Brief z:** 11.12.2026 · **Orchestrator:** sesja Superagent, Issue #1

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


- [ ] Działa na GitHub Pages pod publicznym linkiem wpisanym w README.
- [ ] Działa na telefonie (360 px) i na desktopie, bez poziomego przewijania.
- [ ] Zero requestów do Base44 i zero zależności od płatnych usług.
- [ ] README: co robi, jak uruchomić lokalnie, jak wdrożyć, link do demo, ograniczenia.
- [ ] `LICENSE` (MIT), `.gitignore`, `BRIEF.md` zaktualizowany o decyzje podjęte w trakcie.
- [ ] Testy logiki w `tests/` z runnerem bez zależności (`node tests/run.js` albo `python tests/run.py`), wszystkie przechodzą.
- [ ] Lighthouse (mobile) min. 90 w każdej kategorii poza PWA, jeśli PWA nie dotyczy.
- [ ] Commit po polsku: `projekt: co zmieniono`, jedna zmiana = jeden commit.
- [ ] Issue z etykietą `orchestrator` zamknięte z linkiem do demo i listą tego, co zostało poza zakresem.

- [ ] Wyniki zgodne z ręcznym rachunkiem dla 6 przypadków testowych (3 formy opodatkowania × płatnik/niepłatnik VAT) opisanych w `tests/przypadki.md`.
- [ ] PDF mieści się na 1 stronie A4 i wygląda jak dokument, nie jak zrzut ekranu.
- [ ] Działa offline po pierwszym załadowaniu (service worker).

## Poza zakresem

Wystawianie faktur, księgowość, integracje z bankiem, logowanie.

## Ryzyka

Stawki się zmieniają. Rozwiązanie: dane w JSON z datą, baner „stawki z dnia X, sprawdź aktualne".

---

## Definicja ukończenia

Projekt uznajemy za skończony, gdy wszystkie punkty z „Kryteria akceptacji" są spełnione i sprawdzone, demo działa pod publicznym linkiem, a Issue #1 jest zamknięte z podsumowaniem.
