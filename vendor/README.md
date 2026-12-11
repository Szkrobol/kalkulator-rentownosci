# Biblioteki zewnętrzne

Wszystko lokalnie, wersje przypięte, zero CDN w produkcji. Każda biblioteka ma tu podany adres źródłowy i sumę kontrolną, żeby dało się sprawdzić, że plik w repo to dokładnie ta wersja.

| Plik | Biblioteka | Wersja | Licencja | Suma SHA-256 |
|---|---|---|---|---|
| `pdf-lib.min.js` | [pdf-lib](https://github.com/Hopding/pdf-lib) | 1.17.1 | MIT | `0f9a5cad07941f0826586c94e089d89b918c46e5c17cf2d5a3c6f666e3bc694f` |
| `fontkit.umd.js` | [@pdf-lib/fontkit](https://github.com/Hopding/fontkit) | 1.1.1 | MIT | `d8df561b9fba98e24f2e5130e40948809281bbbc55a20c412359f1a0a5eb35a6` |
| `Roboto-Regular.ttf` | [Roboto](https://github.com/googlefonts/roboto-2) | commit `eaef3058` (2017-01-05) | Apache-2.0 | `56a45233d29f11b4dfb86d248e921939d115778f87325e7ae8cc108383d6664d` |
| `Roboto-Bold.ttf` | [Roboto](https://github.com/googlefonts/roboto-2) | commit `eaef3058` (2017-01-05) | Apache-2.0 | `61f89f8db49261c2f6106e8dccc35df7b2f7ed909020db40a3fc905e95f99334` |

Skąd pobrane:

- `https://unpkg.com/pdf-lib@1.17.1/dist/pdf-lib.min.js`
- `https://unpkg.com/@pdf-lib/fontkit@1.1.1/dist/fontkit.umd.min.js`
- `https://raw.githubusercontent.com/googlefonts/roboto-2/eaef3058ec9d4f426c013b29fae53345e1c36f67/src/hinted/Roboto-Regular.ttf`
- `https://raw.githubusercontent.com/googlefonts/roboto-2/eaef3058ec9d4f426c013b29fae53345e1c36f67/src/hinted/Roboto-Bold.ttf`

## Po co to

`pdf-lib` rysuje jednostronicowy raport A4 (tekst, linie, prostokąty). `fontkit` pozwala osadzić font TrueType z polskimi znakami, a `Roboto` jest tym fontem — standardowe fonty PDF (Helvetica) nie mają ą, ć, ę, ł, ń, ś, ź, ż. Osadzanie jest z podzbiorem glifów, więc PDF wychodzi około 20 KB.

## Ładowanie

`assets/pdf.js` i obie biblioteki ładują się dopiero po kliknięciu „Pobierz PDF" (`assets/app.js`, funkcja `pobierzPdf`). Dzięki temu pierwsze wejście na stronę pobiera tylko kilkadziesiąt kilobajtów własnego kodu. Service worker dociąga je w tle po aktywacji, więc offline działa także dla PDF-a.

## Licencje

- pdf-lib — MIT, https://github.com/Hopding/pdf-lib/blob/master/LICENSE.md
- fontkit — MIT, https://github.com/Hopding/fontkit/blob/master/LICENSE
- Roboto — Apache License 2.0, https://github.com/googlefonts/roboto-2/blob/main/LICENSE

Teksty licencji są dostępne pod powyższymi adresami; pliki nie zostały zmodyfikowane.
