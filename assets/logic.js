/*!
 * logic.js — czysta logika kalkulatora rentowności zlecenia.
 * Bez DOM, bez zależności. Działa w przeglądarce (window.Rentownosc) i w Node (require).
 *
 * Model (uproszczony, ale jawny — patrz README, sekcja "Model wyliczeń"):
 *   przychód          = cena ryczałtem albo stawka × godziny
 *   koszty bezpośrednie = koszty z faktur; u niepłatnika VAT powiększone o VAT (VAT jest kosztem)
 *   koszty stałe      = (koszty stałe miesięczne + ZUS społeczny) × udział zlecenia w miesiącu
 *                       (udział = godziny / godziny w miesiącu; 320 h przy 160 h/mies. = 2 miesiące)
 *   dochód            = przychód − koszty bezpośrednie − koszty stałe
 *   zdrowotna         = 9% dochodu (skala, liniowy) albo kwota miesięczna × udział (ryczałt)
 *   podatek           = skala 12/32%, liniowy 19% (minus zdrowotna), ryczałt 12/15% od przychodu
 *   na rękę           = dochód − zdrowotna − podatek
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Rentownosc = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var DEFAULTS = {
    nazwa: 'Nowe zlecenie',
    trybCeny: 'ryczalt',        // 'ryczalt' | 'stawka'
    cenaRyczalt: 2000,
    stawkaGodzinowa: 200,
    godziny: 8,
    kosztyBezposrednie: 0,
    kosztyStaleMiesieczne: 3000,
    zusSpoleczny: 1926.76,
    zdrowotnaRyczalt: 498.35,
    godzinyWMiesiacu: 160,
    udzialTryb: 'godziny',      // 'godziny' | 'procent'
    udzialProcent: 5,
    forma: 'skala',             // 'skala' | 'liniowy' | 'ryczalt'
    ryczaltStawka: 12,
    vatPlatnik: true,
    vatKosztow: 23,
    dochodNarastajaco: 0,
    progSkali: 120000
  };

  var STAWKI = {
    skalaNiska: 0.12,
    skalaWysoka: 0.32,
    liniowy: 0.19,
    zdrowotna: 0.09,
    ryczaltOdliczenieZdrowotnej: 0.5
  };

  function liczba(v, fallback) {
    if (typeof v === 'number') return isFinite(v) ? v : fallback;
    if (v === null || v === undefined || v === '') return fallback;
    var n = Number(String(v).replace(/\s/g, '').replace(',', '.'));
    return isFinite(n) ? n : fallback;
  }

  function zakres(n, lo, hi) { return Math.min(hi, Math.max(lo, n)); }

  function r2(n) {
    if (!isFinite(n)) return 0;
    return Math.round((n + (n >= 0 ? 1 : -1) * Number.EPSILON) * 100) / 100;
  }

  function normalizuj(input) {
    var i = input || {};
    var out = {};
    Object.keys(DEFAULTS).forEach(function (k) {
      out[k] = typeof DEFAULTS[k] === 'string' ? (i[k] === undefined || i[k] === null ? DEFAULTS[k] : String(i[k])) : liczba(i[k], DEFAULTS[k]);
    });
    out.trybCeny = out.trybCeny === 'stawka' ? 'stawka' : 'ryczalt';
    out.udzialTryb = out.udzialTryb === 'procent' ? 'procent' : 'godziny';
    if (['skala', 'liniowy', 'ryczalt'].indexOf(out.forma) === -1) out.forma = 'skala';
    out.ryczaltStawka = [12, 15].indexOf(out.ryczaltStawka) === -1 ? 12 : out.ryczaltStawka;
    out.vatPlatnik = !!i.vatPlatnik;
    out.godziny = zakres(out.godziny, 0, 10000);
    out.godzinyWMiesiacu = zakres(out.godzinyWMiesiacu, 1, 744);
    out.udzialProcent = zakres(out.udzialProcent, 0, 100);
    out.kosztyBezposrednie = Math.max(0, out.kosztyBezposrednie);
    out.kosztyStaleMiesieczne = Math.max(0, out.kosztyStaleMiesieczne);
    out.zusSpoleczny = Math.max(0, out.zusSpoleczny);
    out.zdrowotnaRyczalt = Math.max(0, out.zdrowotnaRyczalt);
    out.dochodNarastajaco = Math.max(0, out.dochodNarastajaco);
    out.vatKosztow = zakres(out.vatKosztow, 0, 100);
    return out;
  }

  /** Udział zlecenia w miesiącu (0..1) — po godzinach albo ręcznie po procentach. */
  function udzialZlecenia(input) {
    var i = normalizuj(input);
    if (i.udzialTryb === 'procent') return zakres(i.udzialProcent / 100, 0, 1);
    // Bez górnego limitu: zlecenie na 320 h przy 160 h/mies. zużywa dwa miesiące kosztów stałych.
    return zakres(i.godziny / i.godzinyWMiesiacu, 0, 100);
  }

  /** PIT według skali z drugim progiem; narastajaco = dochód osiągnięty w roku przed tym zleceniem. */
  function podatekSkala(podstawa, narastajaco, prog) {
    var p = Math.max(0, podstawa);
    var nar = Math.max(0, narastajaco);
    var progDochodu = prog > 0 ? prog : DEFAULTS.progSkali;
    var wNiskim = Math.max(0, Math.min(p, progDochodu - nar));
    var wWysokim = Math.max(0, p - wNiskim);
    return wNiskim * STAWKI.skalaNiska + wWysokim * STAWKI.skalaWysoka;
  }

  /**
   * Surowy rachunek (bez zaokrągleń) — używany tam, gdzie potrzebna jest gładka funkcja:
   * próg opłacalności i wykres.
   */
  function obliczSurowy(i) {
    var udzial = udzialZlecenia(i);
    var przychod = i.trybCeny === 'stawka' ? i.stawkaGodzinowa * i.godziny : i.cenaRyczalt;
    var mnoznikVat = i.vatPlatnik ? 1 : 1 + i.vatKosztow / 100;
    var kosztyBezposrednie = i.kosztyBezposrednie * mnoznikVat;
    var kosztyStalePelne = i.kosztyStaleMiesieczne + i.zusSpoleczny;
    var kosztyStale = kosztyStalePelne * udzial;
    var dochod = przychod - kosztyBezposrednie - kosztyStale;

    var zdrowotna = i.forma === 'ryczalt'
      ? i.zdrowotnaRyczalt * udzial
      : Math.max(0, dochod) * STAWKI.zdrowotna;

    var podstawa, podatek;
    if (i.forma === 'skala') {
      podstawa = Math.max(0, dochod - zdrowotna);
      podatek = podatekSkala(podstawa, i.dochodNarastajaco, i.progSkali);
    } else if (i.forma === 'liniowy') {
      podstawa = Math.max(0, dochod);
      podatek = Math.max(0, podstawa * STAWKI.liniowy - zdrowotna);
    } else {
      podstawa = Math.max(0, przychod);
      podatek = Math.max(0, przychod * (i.ryczaltStawka / 100) - zdrowotna * STAWKI.ryczaltOdliczenieZdrowotnej);
    }

    return {
      udzial: udzial,
      przychod: przychod,
      kosztyBezposrednie: kosztyBezposrednie,
      kosztyStale: kosztyStale,
      kosztyStalePelne: kosztyStalePelne,
      dochod: dochod,
      zdrowotna: zdrowotna,
      podstawaOpodatkowania: podstawa,
      podatek: podatek,
      zyskNetto: dochod - zdrowotna - podatek
    };
  }

  /**
   * Wynik dla interfejsu i PDF.
   * Każdy składnik zaokrąglamy do grosza raz, w momencie obliczenia (tak jak robi to US
   * i ZUS), a kolejne pozycje liczymy z zaokrąglonych — dzięki temu tabela zawsze się sumuje.
   */
  function oblicz(input) {
    var i = normalizuj(input);
    var s = obliczSurowy(i);

    var przychod = r2(s.przychod);
    var kosztyBezposrednie = r2(s.kosztyBezposrednie);
    var kosztyStale = r2(s.kosztyStale);
    var dochod = r2(przychod - kosztyBezposrednie - kosztyStale);
    var zdrowotna = r2(s.zdrowotna);

    var podstawa, podatek;
    if (i.forma === 'skala') {
      podstawa = r2(Math.max(0, dochod - zdrowotna));
      podatek = r2(podatekSkala(podstawa, i.dochodNarastajaco, i.progSkali));
    } else if (i.forma === 'liniowy') {
      podstawa = r2(Math.max(0, dochod));
      podatek = r2(Math.max(0, podstawa * STAWKI.liniowy - zdrowotna));
    } else {
      podstawa = r2(Math.max(0, przychod));
      podatek = r2(Math.max(0, przychod * (i.ryczaltStawka / 100) - zdrowotna * STAWKI.ryczaltOdliczenieZdrowotnej));
    }

    var zyskNetto = r2(dochod - zdrowotna - podatek);
    var marza = przychod > 0 ? zyskNetto / przychod : 0;
    var stawkaEfektywna = i.godziny > 0 ? zyskNetto / i.godziny : 0;

    return {
      input: i,
      udzial: s.udzial,
      przychod: przychod,
      kosztyBezposrednie: kosztyBezposrednie,
      kosztyStale: kosztyStale,
      kosztyStalePelne: r2(s.kosztyStalePelne),
      zusSpolecznyPrzypisany: r2(i.zusSpoleczny * s.udzial),
      kosztyRazem: r2(kosztyBezposrednie + kosztyStale),
      dochod: dochod,
      zyskBrutto: dochod,
      zdrowotna: zdrowotna,
      podstawaOpodatkowania: podstawa,
      podatek: podatek,
      obciazenia: r2(zdrowotna + podatek),
      zyskNetto: zyskNetto,
      marza: marza,
      marzaProcent: r2(marza * 100),
      stawkaEfektywna: r2(stawkaEfektywna),
      oplacalne: zyskNetto > 0
    };
  }

  /** Pierwsze miejsce zerowe funkcji na [lo, hi]; null gdy brak zmiany znaku. */
  function miejsceZerowe(f, lo, hi) {
    var a = lo, b = hi, fa = f(a), fb = f(b);
    if (!isFinite(fa) || !isFinite(fb)) return null;
    if (fa === 0) return a;
    if (fb === 0) return b;
    if (fa * fb > 0) return null;
    for (var k = 0; k < 200; k++) {
      var m = (a + b) / 2, fm = f(m);
      if (Math.abs(fm) < 0.000001 || b - a < 0.000001) return m;
      if (fa * fm <= 0) { b = m; fb = fm; } else { a = m; fa = fm; }
    }
    return (a + b) / 2;
  }

  /**
   * Próg opłacalności:
   *  - minimalna cena (i minimalna stawka godzinowa), przy której "na rękę" = 0,
   *  - maksymalna liczba godzin, przy której zlecenie jeszcze się opłaca.
   */
  function progOplacalnosci(input) {
    var i = normalizuj(input);
    var godziny = i.godziny;

    function nettoCena(cena) {
      var wejscie = {};
      Object.keys(i).forEach(function (k) { wejscie[k] = i[k]; });
      wejscie.trybCeny = 'ryczalt';
      wejscie.cenaRyczalt = cena;
      wejscie.godziny = godziny;
      return obliczSurowy(wejscie).zyskNetto;
    }

    function nettoGodziny(h) {
      var wejscie = {};
      Object.keys(i).forEach(function (k) { wejscie[k] = i[k]; });
      wejscie.godziny = h;
      return obliczSurowy(wejscie).zyskNetto;
    }

    // Minimalna cena: funkcja rosnąca, więc szukamy szeroko.
    var gora = Math.max(100, i.cenaRyczalt * 2, i.stawkaGodzinowa * godziny * 2);
    var prob = 0;
    while (nettoCena(gora) < 0 && prob < 40) { gora *= 2; prob++; }
    var minimalnaCena = nettoCena(gora) < 0 ? null : miejsceZerowe(nettoCena, 0, gora);

    // Maksymalna liczba godzin: przy ryczałcie koszty rosną, przychód stoi.
    var maxGodzin = null;
    var nettoStart = nettoGodziny(0.01);
    var nettoDaleko = nettoGodziny(10000);
    if (nettoStart > 0 && nettoDaleko < 0) {
      maxGodzin = miejsceZerowe(nettoGodziny, 0.01, 10000);
    }

    var biezace = oblicz(i);
    return {
      minimalnaCena: minimalnaCena === null ? null : r2(minimalnaCena),
      minimalnaStawka: minimalnaCena === null || godziny <= 0 ? null : r2(minimalnaCena / godziny),
      maksymalneGodziny: maxGodzin === null ? null : r2(maxGodzin),
      cenaZapas: minimalnaCena === null ? null : r2(biezace.przychod - minimalnaCena),
      zapasGodzin: maxGodzin === null ? null : r2(maxGodzin - godziny),
      oplacalne: biezace.oplacalne,
      netto: biezace.zyskNetto
    };
  }

  /** Lista błędów walidacji: [{pole, komunikat}] — pusta, gdy dane są poprawne. */
  function waliduj(input) {
    var i = normalizuj(input);
    var bledy = [];
    var surowe = input || {};

    function brak(k) {
      var v = surowe[k];
      return v === undefined || v === null || v === '' || (typeof v === 'string' && v.trim() === '');
    }
    function zle(k, min) {
      return !brak(k) && liczba(surowe[k], NaN) < min;
    }
    function nieLiczba(k) {
      return !brak(k) && isNaN(liczba(surowe[k], NaN));
    }

    ['cenaRyczalt', 'stawkaGodzinowa', 'godziny', 'kosztyBezposrednie', 'kosztyStaleMiesieczne',
      'zusSpoleczny', 'zdrowotnaRyczalt', 'godzinyWMiesiacu', 'udzialProcent', 'dochodNarastajaco'
    ].forEach(function (k) {
      if (nieLiczba(k)) bledy.push({ pole: k, komunikat: 'Wpisz liczbę (np. 1500 albo 1500,50).' });
    });

    if (i.trybCeny === 'stawka') {
      if (brak('stawkaGodzinowa')) bledy.push({ pole: 'stawkaGodzinowa', komunikat: 'Podaj stawkę godzinową.' });
      else if (zle('stawkaGodzinowa', 0)) bledy.push({ pole: 'stawkaGodzinowa', komunikat: 'Stawka nie może być ujemna.' });
    } else {
      if (brak('cenaRyczalt')) bledy.push({ pole: 'cenaRyczalt', komunikat: 'Podaj cenę zlecenia.' });
      else if (zle('cenaRyczalt', 0)) bledy.push({ pole: 'cenaRyczalt', komunikat: 'Cena nie może być ujemna.' });
    }
    if (brak('godziny')) bledy.push({ pole: 'godziny', komunikat: 'Podaj liczbę godzin.' });
    else if (!(liczba(surowe.godziny, NaN) > 0)) bledy.push({ pole: 'godziny', komunikat: 'Godziny muszą być większe od zera.' });

    if (zle('kosztyBezposrednie', 0)) bledy.push({ pole: 'kosztyBezposrednie', komunikat: 'Koszty bezpośrednie nie mogą być ujemne.' });
    if (zle('kosztyStaleMiesieczne', 0)) bledy.push({ pole: 'kosztyStaleMiesieczne', komunikat: 'Koszty stałe nie mogą być ujemne.' });
    if (zle('zusSpoleczny', 0)) bledy.push({ pole: 'zusSpoleczny', komunikat: 'ZUS społeczny nie może być ujemny.' });
    if (i.forma === 'ryczalt' && zle('zdrowotnaRyczalt', 0)) bledy.push({ pole: 'zdrowotnaRyczalt', komunikat: 'Składka zdrowotna nie może być ujemna.' });
    if (i.udzialTryb === 'godziny' && !(liczba(surowe.godzinyWMiesiacu, NaN) > 0)) {
      bledy.push({ pole: 'godzinyWMiesiacu', komunikat: 'Godziny w miesiącu muszą być większe od zera.' });
    }
    if (i.udzialTryb === 'procent' && liczba(surowe.udzialProcent, NaN) > 100) {
      bledy.push({ pole: 'udzialProcent', komunikat: 'Udział nie może przekraczać 100%.' });
    }
    if (i.forma === 'skala' && liczba(surowe.dochodNarastajaco, NaN) < 0) {
      bledy.push({ pole: 'dochodNarastajaco', komunikat: 'Dochód narastająco nie może być ujemny.' });
    }
    return bledy;
  }

  // Polska typografia: separator tysięcy od 5 cyfr (CLDR ustawia minimumGroupingDigits=2),
  // więc grupujemy sami — spójnie w UI, w PDF i w testach.
  var NBSP = '\u00A0';

  function grupuj(s) {
    var czesci = String(s).split(',');
    var calk = czesci[0];
    var znak = '';
    if (calk.charAt(0) === '-') { znak = '-'; calk = calk.slice(1); }
    var out = '';
    for (var k = 0; k < calk.length; k++) {
      out += calk.charAt(k);
      var zostalo = calk.length - 1 - k;
      if (zostalo > 0 && zostalo % 3 === 0) out += NBSP;
    }
    return znak + out + (czesci.length > 1 ? ',' + czesci[1] : '');
  }

  function formatLiczba(n, min, max) {
    var lo = min === undefined ? 0 : min;
    var hi = max === undefined ? 2 : max;
    var v = r2(n);
    var tekst;
    try {
      tekst = new Intl.NumberFormat('pl-PL', {
        minimumFractionDigits: lo, maximumFractionDigits: hi, useGrouping: false
      }).format(v);
    } catch (e) {
      tekst = v.toFixed(hi);
    }
    return grupuj(tekst);
  }

  function formatPLN(n) { return formatLiczba(n, 2, 2) + NBSP + 'zł'; }
  function formatProcent(u, min, max) { return formatLiczba(u * 100, min === undefined ? 1 : min, max === undefined ? 2 : max) + '%'; }

  function opisFormy(forma, stawkaRyczaltu) {
    if (forma === 'liniowy') return 'Podatek liniowy 19%';
    if (forma === 'ryczalt') return 'Ryczałt ' + (stawkaRyczaltu || 12) + '% od przychodu';
    return 'Skala podatkowa 12% / 32%';
  }

  /** Czyste dane wejściowe do zapisu/eksportu (bez pól wyliczanych). */
  function czysteWejscie(input) {
    var i = normalizuj(input);
    var out = {};
    Object.keys(DEFAULTS).forEach(function (k) { out[k] = i[k]; });
    return out;
  }

  return {
    DEFAULTS: DEFAULTS,
    STAWKI: STAWKI,
    normalizuj: normalizuj,
    oblicz: oblicz,
    udzialZlecenia: udzialZlecenia,
    obliczSurowy: obliczSurowy,
    podatekSkala: podatekSkala,
    progOplacalnosci: progOplacalnosci,
    waliduj: waliduj,
    czysteWejscie: czysteWejscie,
    opisFormy: opisFormy,
    formatPLN: formatPLN,
    formatLiczba: formatLiczba,
    formatProcent: formatProcent,
    r2: r2
  };
});
