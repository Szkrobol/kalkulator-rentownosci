# Przypadki testowe — ręczny rachunek

Sześć przypadków: trzy formy opodatkowania × płatnik / niepłatnik VAT.
Każdy policzony ręcznie, krok po kroku, i sprawdzony przez `node tests/run.js`.
Kwoty w złotych. Zaokrąglenie: do grosza na każdym składniku (jak US i ZUS), potem kolejne pozycje liczone z zaokrąglonych — dzięki temu tabela zawsze się sumuje.

## Wspólne dane wyjściowe

| Parametr | Wartość |
|---|---|
| Koszty stałe miesięczne | 2 000,00 (przypadki 1–2), 1 500,00 (3–4), 2 500,00 (5–6) |
| ZUS społeczny miesięcznie | 1 600,00 (1–2), 1 800,00 (3–4), 1 700,00 (5–6) |
| Godziny pracy w miesiącu | 160 |
| VAT na kosztach | 23% |

Udział zlecenia = godziny zlecenia ÷ 160.

---

## Przypadek 1 — skala podatkowa, płatnik VAT

Wejście: ryczałt **5 000,00**, **16 h**, koszty bezpośrednie **400,00**, VAT: płatnik.

1. Przychód = 5 000,00
2. Koszty bezpośrednie = 400,00 (płatnik odzyskuje VAT, więc bez powiększenia)
3. Udział = 16 ÷ 160 = 10% → koszty stałe = (2 000,00 + 1 600,00) × 10% = **360,00**
4. Dochód = 5 000,00 − 400,00 − 360,00 = **4 240,00**
5. Zdrowotna = 9% × 4 240,00 = **381,60**
6. Podstawa = 4 240,00 − 381,60 = 3 858,40
7. Podatek = 12% × 3 858,40 = 463,008 → **463,01**
8. Na rękę = 4 240,00 − 381,60 − 463,01 = **3 395,39**
9. Marża = 3 395,39 ÷ 5 000,00 = **67,91%**
10. Na godzinę = 3 395,39 ÷ 16 = **212,21**

## Przypadek 2 — skala podatkowa, niepłatnik VAT

Wejście: ryczałt **5 000,00**, **16 h**, koszty bezpośrednie **400,00**, VAT: niepłatnik.

1. Koszty bezpośrednie = 400,00 × 1,23 = **492,00** (VAT jest kosztem)
2. Koszty stałe = 360,00 (jak w przypadku 1)
3. Dochód = 5 000,00 − 492,00 − 360,00 = **4 148,00**
4. Zdrowotna = 9% × 4 148,00 = **373,32**
5. Podstawa = 4 148,00 − 373,32 = 3 774,68
6. Podatek = 12% × 3 774,68 = 452,9616 → **452,96**
7. Na rękę = 4 148,00 − 373,32 − 452,96 = **3 321,72**
8. Marża = **66,43%**
9. Na godzinę = 3 321,72 ÷ 16 = **207,61**

## Przypadek 3 — liniowy 19%, płatnik VAT

Wejście: stawka **250,00/h**, **10 h**, koszty bezpośrednie **150,00**, VAT: płatnik.

1. Przychód = 250,00 × 10 = **2 500,00**
2. Koszty bezpośrednie = 150,00
3. Udział = 10 ÷ 160 = 6,25% → koszty stałe = (1 500,00 + 1 800,00) × 6,25% = **206,25**
4. Dochód = 2 500,00 − 150,00 − 206,25 = **2 143,75**
5. Zdrowotna = 9% × 2 143,75 = 192,9375 → **192,94**
6. Podatek = 19% × 2 143,75 − 192,94 = 407,3125 − 192,94 = 214,3725 → **214,37**
7. Na rękę = 2 143,75 − 192,94 − 214,37 = **1 736,44**
8. Marża = **69,46%**
9. Na godzinę = **173,64**

## Przypadek 4 — liniowy 19%, niepłatnik VAT

Wejście: stawka **250,00/h**, **10 h**, koszty bezpośrednie **150,00**, VAT: niepłatnik.

1. Koszty bezpośrednie = 150,00 × 1,23 = **184,50**
2. Koszty stałe = 206,25
3. Dochód = 2 500,00 − 184,50 − 206,25 = **2 109,25**
4. Zdrowotna = 9% × 2 109,25 = 189,8325 → **189,83**
5. Podatek = 19% × 2 109,25 − 189,83 = 400,7575 − 189,83 = 210,9275 → **210,93**
6. Na rękę = 2 109,25 − 189,83 − 210,93 = **1 708,49**
7. Marża = **68,34%**
8. Na godzinę = **170,85**

## Przypadek 5 — ryczałt 12%, płatnik VAT

Wejście: ryczałt **4 000,00**, **20 h**, koszty bezpośrednie **300,00**, zdrowotna miesięczna **498,35**, VAT: płatnik.

1. Przychód = 4 000,00
2. Koszty bezpośrednie = 300,00
3. Udział = 20 ÷ 160 = 12,5% → koszty stałe = (2 500,00 + 1 700,00) × 12,5% = **525,00**
4. Zdrowotna = 498,35 × 12,5% = 62,29375 → **62,29**
5. Dochód = 4 000,00 − 300,00 − 525,00 = **3 175,00**
6. Podatek = 12% × 4 000,00 − 50% × 62,29 = 480,00 − 31,145 = 448,855 → **448,86**
7. Na rękę = 3 175,00 − 62,29 − 448,86 = **2 663,85**
8. Marża = **66,60%**
9. Na godzinę = **133,19**

## Przypadek 6 — ryczałt 15%, niepłatnik VAT

Wejście: ryczałt **4 000,00**, **20 h**, koszty bezpośrednie **300,00**, zdrowotna miesięczna **498,35**, VAT: niepłatnik.

1. Koszty bezpośrednie = 300,00 × 1,23 = **369,00**
2. Koszty stałe = 525,00
3. Zdrowotna = **62,29**
4. Dochód = 4 000,00 − 369,00 − 525,00 = **3 106,00**
5. Podatek = 15% × 4 000,00 − 50% × 62,29 = 600,00 − 31,145 = 568,855 → **568,86**
6. Na rękę = 3 106,00 − 62,29 − 568,86 = **2 474,85**
7. Marża = **61,87%**
8. Na godzinę = **123,74**

---

## Próg opłacalności dla przypadku 1 (sprawdzany w testach)

Zysk netto jest funkcją ceny: `netto = (cena − 760,00) × 0,8008`, bo po odjęciu zdrowotnej i podatku
zostaje 1 − 0,09 − 0,12 × 0,91 = 0,8008 każdej złotówki powyżej kosztów (400,00 + 360,00 = 760,00).

- Minimalna cena: **760,00** (netto = 0), czyli **47,50/h** przy 16 h.
- Maksymalna liczba godzin przy cenie 5 000: koszty stałe rosną o 22,50 na godzinę
  (3 600 ÷ 160), więc `4 600 ÷ 22,50` = **204,44 h**.
