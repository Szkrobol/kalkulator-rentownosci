#!/usr/bin/env node
/*
 * Testy logiki kalkulatora. Zero zależności, zero instalacji:  node tests/run.js
 * Przypadki ręczne: tests/przypadki.md
 */
'use strict';

const path = require('path');
const R = require(path.join(__dirname, '..', 'assets', 'logic.js'));

let zdane = 0;
let niezdane = 0;
const bledy = [];

function sprawdz(nazwa, warunek, szczegol) {
  if (warunek) {
    zdane++;
  } else {
    niezdane++;
    bledy.push(nazwa + (szczegol ? ' — ' + szczegol : ''));
    console.log('  ✗ ' + nazwa + (szczegol ? ' — ' + szczegol : ''));
  }
}

function rowny(nazwa, faktyczna, oczekiwana) {
  const ok = Math.abs(Number(faktyczna) - Number(oczekiwana)) < 0.005;
  sprawdz(nazwa, ok, ok ? '' : 'oczekiwano ' + oczekiwana + ', jest ' + faktyczna);
}

function sekcja(nazwa) {
  console.log('\n' + nazwa);
}

/* ------------------------------------------------------------------ */
/* 1. Sześć przypadków z tests/przypadki.md                            */
/* ------------------------------------------------------------------ */

const WSPOLNE = { godzinyWMiesiacu: 160, vatKosztow: 23 };

const PRZYPADKI = [
  {
    nazwa: 'Przypadek 1: skala, płatnik VAT',
    wejscie: Object.assign({}, WSPOLNE, {
      forma: 'skala', trybCeny: 'ryczalt', cenaRyczalt: 5000, godziny: 16,
      kosztyBezposrednie: 400, kosztyStaleMiesieczne: 2000, zusSpoleczny: 1600, vatPlatnik: true
    }),
    oczekiwane: {
      przychod: 5000, kosztyBezposrednie: 400, kosztyStale: 360, dochod: 4240,
      zdrowotna: 381.6, podatek: 463.01, zyskNetto: 3395.39, marzaProcent: 67.91, stawkaEfektywna: 212.21
    }
  },
  {
    nazwa: 'Przypadek 2: skala, niepłatnik VAT',
    wejscie: Object.assign({}, WSPOLNE, {
      forma: 'skala', trybCeny: 'ryczalt', cenaRyczalt: 5000, godziny: 16,
      kosztyBezposrednie: 400, kosztyStaleMiesieczne: 2000, zusSpoleczny: 1600, vatPlatnik: false
    }),
    oczekiwane: {
      przychod: 5000, kosztyBezposrednie: 492, kosztyStale: 360, dochod: 4148,
      zdrowotna: 373.32, podatek: 452.96, zyskNetto: 3321.72, marzaProcent: 66.43, stawkaEfektywna: 207.61
    }
  },
  {
    nazwa: 'Przypadek 3: liniowy 19%, płatnik VAT',
    wejscie: Object.assign({}, WSPOLNE, {
      forma: 'liniowy', trybCeny: 'stawka', stawkaGodzinowa: 250, godziny: 10,
      kosztyBezposrednie: 150, kosztyStaleMiesieczne: 1500, zusSpoleczny: 1800, vatPlatnik: true
    }),
    oczekiwane: {
      przychod: 2500, kosztyBezposrednie: 150, kosztyStale: 206.25, dochod: 2143.75,
      zdrowotna: 192.94, podatek: 214.37, zyskNetto: 1736.44, marzaProcent: 69.46, stawkaEfektywna: 173.64
    }
  },
  {
    nazwa: 'Przypadek 4: liniowy 19%, niepłatnik VAT',
    wejscie: Object.assign({}, WSPOLNE, {
      forma: 'liniowy', trybCeny: 'stawka', stawkaGodzinowa: 250, godziny: 10,
      kosztyBezposrednie: 150, kosztyStaleMiesieczne: 1500, zusSpoleczny: 1800, vatPlatnik: false
    }),
    oczekiwane: {
      przychod: 2500, kosztyBezposrednie: 184.5, kosztyStale: 206.25, dochod: 2109.25,
      zdrowotna: 189.83, podatek: 210.93, zyskNetto: 1708.49, marzaProcent: 68.34, stawkaEfektywna: 170.85
    }
  },
  {
    nazwa: 'Przypadek 5: ryczałt 12%, płatnik VAT',
    wejscie: Object.assign({}, WSPOLNE, {
      forma: 'ryczalt', ryczaltStawka: 12, trybCeny: 'ryczalt', cenaRyczalt: 4000, godziny: 20,
      kosztyBezposrednie: 300, kosztyStaleMiesieczne: 2500, zusSpoleczny: 1700,
      zdrowotnaRyczalt: 498.35, vatPlatnik: true
    }),
    oczekiwane: {
      przychod: 4000, kosztyBezposrednie: 300, kosztyStale: 525, dochod: 3175,
      zdrowotna: 62.29, podatek: 448.86, zyskNetto: 2663.85, marzaProcent: 66.6, stawkaEfektywna: 133.19
    }
  },
  {
    nazwa: 'Przypadek 6: ryczałt 15%, niepłatnik VAT',
    wejscie: Object.assign({}, WSPOLNE, {
      forma: 'ryczalt', ryczaltStawka: 15, trybCeny: 'ryczalt', cenaRyczalt: 4000, godziny: 20,
      kosztyBezposrednie: 300, kosztyStaleMiesieczne: 2500, zusSpoleczny: 1700,
      zdrowotnaRyczalt: 498.35, vatPlatnik: false
    }),
    oczekiwane: {
      przychod: 4000, kosztyBezposrednie: 369, kosztyStale: 525, dochod: 3106,
      zdrowotna: 62.29, podatek: 568.86, zyskNetto: 2474.85, marzaProcent: 61.87, stawkaEfektywna: 123.74
    }
  }
];

sekcja('Przypadki ręczne (tests/przypadki.md)');
PRZYPADKI.forEach((p) => {
  const w = R.oblicz(p.wejscie);
  Object.keys(p.oczekiwane).forEach((pole) => {
    rowny(p.nazwa + ' → ' + pole, w[pole], p.oczekiwane[pole]);
  });
  // tabela musi się sumować co do grosza
  rowny(p.nazwa + ' → suma tabeli', w.dochod - w.zdrowotna - w.podatek, w.zyskNetto);
  rowny(p.nazwa + ' → przychód − koszty', w.przychod - w.kosztyBezposrednie - w.kosztyStale, w.dochod);
});

/* ------------------------------------------------------------------ */
/* 2. Udział zlecenia w miesiącu                                       */
/* ------------------------------------------------------------------ */

sekcja('Udział zlecenia w miesiącu');
rowny('16 h z 160 h = 10%', R.udzialZlecenia({ godziny: 16, godzinyWMiesiacu: 160, udzialTryb: 'godziny' }) * 100, 10);
rowny('320 h z 160 h = 2 miesiące', R.udzialZlecenia({ godziny: 320, godzinyWMiesiacu: 160, udzialTryb: 'godziny' }), 2);
rowny('procent ręcznie: 5%', R.udzialZlecenia({ udzialTryb: 'procent', udzialProcent: 5 }) * 100, 5);
rowny('procent przycięty do 100%', R.udzialZlecenia({ udzialTryb: 'procent', udzialProcent: 150 }), 1);

/* ------------------------------------------------------------------ */
/* 3. Progi podatkowe                                                  */
/* ------------------------------------------------------------------ */

sekcja('Skala podatkowa i drugi próg');
rowny('120 000 zł → 14 400 zł (12%)', R.podatekSkala(120000, 0, 120000), 14400);
rowny('130 000 zł → 17 600 zł (12% + 32%)', R.podatekSkala(130000, 0, 120000), 17600);
rowny('próg już wykorzystany → 32%', R.podatekSkala(10000, 120000, 120000), 3200);
rowny('część nad progiem', R.podatekSkala(20000, 110000, 120000), 10000 * 0.12 + 10000 * 0.32);
rowny('zero dochodu → zero podatku', R.podatekSkala(0, 0, 120000), 0);

const skalaPoProgu = R.oblicz({
  forma: 'skala', cenaRyczalt: 30000, godziny: 160, kosztyStaleMiesieczne: 0, zusSpoleczny: 0,
  dochodNarastajaco: 130000
});
sprawdz('po przekroczeniu progu podatek liczony stawką 32%', skalaPoProgu.podatek > 30000 * 0.32 * 0.9 * 0.8,
  'podatek ' + skalaPoProgu.podatek);

/* ------------------------------------------------------------------ */
/* 4. Próg opłacalności                                                */
/* ------------------------------------------------------------------ */

sekcja('Próg opłacalności');
const prog1 = R.progOplacalnosci(PRZYPADKI[0].wejscie);
rowny('minimalna cena = 760 zł', prog1.minimalnaCena, 760);
rowny('minimalna stawka = 47,50 zł/h', prog1.minimalnaStawka, 47.5);
rowny('maksymalne godziny = 204,44 h', prog1.maksymalneGodziny, 204.44);
sprawdz('zlecenie opłacalne', prog1.oplacalne === true);

const naProgu = R.oblicz(Object.assign({}, PRZYPADKI[0].wejscie, { cenaRyczalt: prog1.minimalnaCena }));
rowny('przy cenie progowej netto = 0', naProgu.zyskNetto, 0);

const ponizej = R.oblicz(Object.assign({}, PRZYPADKI[0].wejscie, { cenaRyczalt: 700 }));
sprawdz('poniżej progu netto < 0', ponizej.zyskNetto < 0, 'netto ' + ponizej.zyskNetto);
sprawdz('poniżej progu oplacalne = false', ponizej.oplacalne === false);

const progStawka = R.progOplacalnosci(PRZYPADKI[2].wejscie);
sprawdz('przy stawce godzinowej brak górnego progu godzin', progStawka.maksymalneGodziny === null);
sprawdz('przy stawce jest próg stawki', progStawka.minimalnaCena !== null && progStawka.minimalnaCena > 0);

/* ------------------------------------------------------------------ */
/* 5. Walidacja                                                        */
/* ------------------------------------------------------------------ */

sekcja('Walidacja formularza');
function pola(bledy) { return bledy.map((b) => b.pole).sort().join(','); }

sprawdz('puste dane są odrzucane', R.waliduj({}).length > 0);
sprawdz('brak ceny', pola(R.waliduj({ cenaRyczalt: '', godziny: '8', godzinyWMiesiacu: '160' })) === 'cenaRyczalt');
sprawdz('godziny 0', pola(R.waliduj({ cenaRyczalt: '1000', godziny: '0', godzinyWMiesiacu: '160' })) === 'godziny');
sprawdz('tekst zamiast liczby', pola(R.waliduj({ cenaRyczalt: 'abc', godziny: '8', godzinyWMiesiacu: '160' })) === 'cenaRyczalt');
sprawdz('ujemne koszty', pola(R.waliduj({ cenaRyczalt: '1000', godziny: '8', godzinyWMiesiacu: '160', kosztyBezposrednie: '-5' })) === 'kosztyBezposrednie');
sprawdz('udział procentowy > 100', pola(R.waliduj({ cenaRyczalt: '1000', godziny: '8', udzialTryb: 'procent', udzialProcent: '120' })) === 'udzialProcent');
sprawdz('poprawne dane bez błędów', R.waliduj({ cenaRyczalt: '1000', godziny: '8', godzinyWMiesiacu: '160' }).length === 0);
sprawdz('przecinek jako separator dziesiętny', R.waliduj({ cenaRyczalt: '1500,50', godziny: '8', godzinyWMiesiacu: '160' }).length === 0);
rowny('przecinek jest parsowany', R.normalizuj({ cenaRyczalt: '1500,50' }).cenaRyczalt, 1500.5);

/* ------------------------------------------------------------------ */
/* 6. Normalizacja wejścia                                             */
/* ------------------------------------------------------------------ */

sekcja('Normalizacja danych');
const norm = R.normalizuj({ forma: 'bzdura', trybCeny: 'bzdura', ryczaltStawka: 99, godziny: -5, udzialProcent: 250 });
sprawdz('nieznana forma → skala', norm.forma === 'skala');
sprawdz('nieznany tryb ceny → ryczałt', norm.trybCeny === 'ryczalt');
rowny('nieznana stawka ryczałtu → 12', norm.ryczaltStawka, 12);
rowny('ujemne godziny → 0', norm.godziny, 0);
rowny('udział procentowy przycięty do 100', norm.udzialProcent, 100);

/* ------------------------------------------------------------------ */
/* 7. Formatowanie                                                     */
/* ------------------------------------------------------------------ */

sekcja('Formatowanie kwot i procentów');
const NBSP = '\u00A0';
sprawdz('5 000,00 zł z twardą spacją', R.formatPLN(5000) === '5' + NBSP + '000,00' + NBSP + 'zł', R.formatPLN(5000));
sprawdz('1 234 567,89 zł', R.formatPLN(1234567.891) === '1' + NBSP + '234' + NBSP + '567,89' + NBSP + 'zł', R.formatPLN(1234567.891));
sprawdz('ujemna kwota', R.formatPLN(-1234.5) === '-1' + NBSP + '234,50' + NBSP + 'zł', R.formatPLN(-1234.5));
sprawdz('procent z przecinkiem', R.formatProcent(0.6644, 1, 1) === '66,4%', R.formatProcent(0.6644, 1, 1));
sprawdz('opis formy: ryczałt', R.opisFormy('ryczalt', 15).indexOf('15%') !== -1);

/* ------------------------------------------------------------------ */
/* 8. Zachowanie modelu                                                */
/* ------------------------------------------------------------------ */

sekcja('Zachowanie modelu');
const baza = Object.assign({}, PRZYPADKI[0].wejscie);
const platnik = R.oblicz(Object.assign({}, baza, { vatPlatnik: true }));
const nieplatnik = R.oblicz(Object.assign({}, baza, { vatPlatnik: false }));
sprawdz('niepłatnik VAT ma niższy zysk niż płatnik', nieplatnik.zyskNetto < platnik.zyskNetto,
  platnik.zyskNetto + ' vs ' + nieplatnik.zyskNetto);

const r12 = R.oblicz(Object.assign({}, PRZYPADKI[4].wejscie, { ryczaltStawka: 12 }));
const r15 = R.oblicz(Object.assign({}, PRZYPADKI[4].wejscie, { ryczaltStawka: 15 }));
sprawdz('ryczałt 15% daje niższy zysk niż 12%', r15.zyskNetto < r12.zyskNetto);

const wiecejGodzin = R.oblicz(Object.assign({}, baza, { godziny: 40 }));
sprawdz('więcej godzin przy tej samej cenie = niższy zysk', wiecejGodzin.zyskNetto < platnik.zyskNetto);

const zero = R.oblicz({ cenaRyczalt: 0, godziny: 0, kosztyStaleMiesieczne: 0, zusSpoleczny: 0 });
rowny('zerowe zlecenie nie dzieli przez zero (marża)', zero.marza, 0);
rowny('zerowe zlecenie: stawka godzinowa', zero.stawkaEfektywna, 0);

const okragle = R.czysteWejscie(baza);
const poZapisie = R.oblicz(okragle);
rowny('zapis i odczyt wejścia daje ten sam wynik', poZapisie.zyskNetto, platnik.zyskNetto);
sprawdz('czyste wejście ma komplet pól', Object.keys(R.DEFAULTS).every((k) => k in okragle));

const ryczaltBezKosztow = R.oblicz({ forma: 'ryczalt', cenaRyczalt: 10000, godziny: 10, kosztyBezposrednie: 0, kosztyStaleMiesieczne: 0, zusSpoleczny: 0, zdrowotnaRyczalt: 0, ryczaltStawka: 12 });
rowny('ryczałt 12% od przychodu bez kosztów', ryczaltBezKosztow.podatek, 1200);

const liniowyStrata = R.oblicz({ forma: 'liniowy', cenaRyczalt: 500, godziny: 40, kosztyBezposrednie: 0, kosztyStaleMiesieczne: 6000, zusSpoleczny: 2000, godzinyWMiesiacu: 160 });
sprawdz('strata: podatek nie jest ujemny', liniowyStrata.podatek >= 0, 'podatek ' + liniowyStrata.podatek);
sprawdz('strata: zdrowotna nie jest ujemna', liniowyStrata.zdrowotna >= 0);
sprawdz('strata: oplacalne = false', liniowyStrata.oplacalne === false);

/* ------------------------------------------------------------------ */

console.log('\n' + '─'.repeat(60));
if (niezdane === 0) {
  console.log('Wszystkie testy przeszły: ' + zdane + '/' + zdane);
  process.exit(0);
} else {
  console.log('Niepowodzenia: ' + niezdane + ', zdane: ' + zdane);
  console.log('\nLista błędów:');
  bledy.forEach((b) => console.log(' - ' + b));
  process.exit(1);
}
