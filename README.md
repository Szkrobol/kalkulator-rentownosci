# Kalkulator rentowności zlecenia

Czy to zlecenie się opłaca: koszty, ZUS, podatek, marża, próg opłacalności i PDF dla klienta.

**Status:** w budowie · **Demo:** https://szkrobol.github.io/kalkulator-rentownosci/ · **Licencja:** MIT

## Co to jest

Kalkulator rentowności zlecenia: przychód, koszty, ZUS, podatek, marża, próg opłacalności. Statyczna aplikacja, raport PDF, zero backendu.

## Demo

https://szkrobol.github.io/kalkulator-rentownosci/

## Uruchomienie lokalne

Projekt jest statyczny, więc wystarczy dowolny serwer plików:

```bash
git clone https://github.com/Szkrobol/kalkulator-rentownosci.git
cd kalkulator-rentownosci
python -m http.server 8000
# otwórz http://localhost:8000
```

Nie otwieraj `index.html` bezpośrednio z dysku, jeśli projekt używa `fetch` albo service workera.

## Wdrożenie

GitHub Pages z gałęzi `main`, katalog główny. Push do `main` publikuje zmiany. Szczegóły i wersja alternatywna (Netlify, Cloudflare Pages) w sekcji Wdrożenie po zakończeniu prac.

## Struktura

```
.
├── index.html        # punkt wejścia aplikacji
├── assets/           # style, skrypty, obrazy, fonty
├── data/             # dane w JSON (stawki, wskaźniki, profile)
├── vendor/           # biblioteki zewnętrzne, lokalnie, wersje przypięte
├── tests/            # testy logiki bez zależności
├── BRIEF.md          # zakres i kryteria akceptacji
└── README.md
```

## Zasady projektu

1. **Zero zależności od Base44.** Żadnych encji, backend functions, workflowów ani hostingu Base44.
2. **Zero sekretów w repo.** `.env` lokalnie, GitHub Secrets w CI.
3. **Bez frameworka, dopóki nie jest konieczny.** Statyczny HTML/CSS/JS, brak build-stepu.
4. **Dane w repo albo localStorage.** Nic, co ginie po wygaśnięciu subskrypcji.
5. **Test przed commitem.** `tests/` musi przechodzić.
6. **Commit po polsku:** `projekt: co zmieniono`.

## Brief i kryteria akceptacji

Pełny zakres, ekrany i lista kryteriów: [BRIEF.md](BRIEF.md). Zadanie orchestratora: [Issue #1](https://github.com/Szkrobol/kalkulator-rentownosci/issues/1).

## Licencja

MIT, szczegóły w [LICENSE](LICENSE).
