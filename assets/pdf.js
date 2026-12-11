/*!
 * pdf.js — raport PDF (jedna strona A4) budowany na pdf-lib + fontkit z vendor/.
 * Ładowany dopiero przy pierwszym pobraniu PDF, żeby start strony był lekki.
 * Wymaga: window.PDFLib, window.fontkit, window.Rentownosc.
 */
(function (root) {
  'use strict';

  var A4 = { w: 595.28, h: 841.89 };
  var M = 44;
  var C = {
    atrament: [0.05, 0.08, 0.11],
    tekst: [0.11, 0.16, 0.22],
    przygaszony: [0.36, 0.42, 0.49],
    linia: [0.85, 0.88, 0.92],
    tlo: [0.96, 0.97, 0.99],
    biel: [1, 1, 1],
    akcent: [0.18, 0.42, 0.85],
    alarm: [0.71, 0.14, 0.09]
  };

  var cache = { regular: null, bold: null };

  function rgb(t) { return root.PDFLib.rgb(t[0], t[1], t[2]); }

  function pln(n) {
    return root.Rentownosc ? root.Rentownosc.formatPLN(n) : (Math.round(n * 100) / 100).toFixed(2) + ' zł';
  }
  function godz(n) {
    return root.Rentownosc ? root.Rentownosc.formatLiczba(n, 0, 1) + ' h' : n + ' h';
  }
  function procent(u) {
    return root.Rentownosc ? root.Rentownosc.formatProcent(u, 0, 1) : (u * 100).toFixed(1) + '%';
  }
  function dataPL(d) {
    try {
      return new Intl.DateTimeFormat('pl-PL', { day: 'numeric', month: 'long', year: 'numeric' }).format(d);
    } catch (e) { return d.toISOString().slice(0, 10); }
  }

  async function czcionka(pdf, rodzaj) {
    if (cache[rodzaj]) return pdf.embedFont(cache[rodzaj], { subset: true });
    var plik = rodzaj === 'bold' ? 'vendor/Roboto-Bold.ttf' : 'vendor/Roboto-Regular.ttf';
    var odp = await fetch(plik);
    if (!odp.ok) throw new Error('Brak pliku czcionki ' + plik + '.');
    var bajty = new Uint8Array(await odp.arrayBuffer());
    cache[rodzaj] = bajty;
    return pdf.embedFont(bajty, { subset: true });
  }

  function zawin(tekst, font, rozmiar, szerokosc) {
    var slowa = String(tekst).split(/\s+/);
    var linie = [];
    var linia = '';
    slowa.forEach(function (slowo) {
      var proba = linia ? linia + ' ' + slowo : slowo;
      if (font.widthOfTextAtSize(proba, rozmiar) > szerokosc && linia) {
        linie.push(linia);
        linia = slowo;
      } else {
        linia = proba;
      }
    });
    if (linia) linie.push(linia);
    return linie;
  }

  async function generuj(dane) {
    var PDFLib = root.PDFLib;
    if (!PDFLib) throw new Error('Nie wczytano biblioteki PDF.');

    var pdf = await PDFLib.PDFDocument.create();
    if (root.fontkit) pdf.registerFontkit(root.fontkit);
    pdf.setTitle('Raport rentowności zlecenia — ' + (dane.input.nazwa || 'zlecenie'));
    pdf.setAuthor('Kalkulator rentowności zlecenia');
    pdf.setSubject('Szacunkowe wyliczenie rentowności zlecenia');
    pdf.setCreator('kalkulator-rentownosci (GitHub Pages)');
    pdf.setProducer('pdf-lib');
    pdf.setCreationDate(dane.data || new Date());

    var stala = await czcionka(pdf, 'regular');
    var pogrubiona = await czcionka(pdf, 'bold');
    var str = pdf.addPage([A4.w, A4.h]);

    var w = dane.wynik, i = dane.input, p = dane.prog;
    var prawa = A4.w - M;

    /* ---------- nagłówek ---------- */
    var wysNaglowka = 98;
    str.drawRectangle({ x: 0, y: A4.h - wysNaglowka, width: A4.w, height: wysNaglowka, color: rgb(C.atrament) });
    str.drawText('RAPORT RENTOWNOŚCI ZLECENIA', {
      x: M, y: A4.h - 34, size: 8, font: pogrubiona, color: rgb([0.62, 0.71, 0.81])
    });
    var tytul = (i.nazwa || 'Nowe zlecenie').slice(0, 70);
    str.drawText(tytul, { x: M, y: A4.h - 62, size: 21, font: pogrubiona, color: rgb(C.biel) });
    str.drawText('Wyliczenie szacunkowe · ' + dataPL(dane.data || new Date()), {
      x: M, y: A4.h - 82, size: 9.5, font: stala, color: rgb([0.72, 0.79, 0.87])
    });
    var znacznik = 'kalkulator-rentownosci';
    str.drawText(znacznik, {
      x: prawa - pogrubiona.widthOfTextAtSize(znacznik, 9),
      y: A4.h - 34, size: 9, font: pogrubiona, color: rgb([0.62, 0.71, 0.81])
    });

    /* ---------- karta wyniku ---------- */
    var y = A4.h - wysNaglowka - 30;
    var wysKarty = 112;
    str.drawRectangle({ x: M, y: y - wysKarty, width: A4.w - 2 * M, height: wysKarty, color: rgb(C.tlo), borderColor: rgb(C.linia), borderWidth: 1 });

    str.drawText('NA RĘKĘ Z TEGO ZLECENIA', {
      x: M + 18, y: y - 24, size: 8, font: pogrubiona, color: rgb(C.przygaszony)
    });
    var kwota = pln(w.zyskNetto);
    str.drawText(kwota, {
      x: M + 18, y: y - 58, size: 30, font: pogrubiona,
      color: rgb(w.zyskNetto < 0 ? C.alarm : C.atrament)
    });
    var ocena = w.zyskNetto < 0
      ? 'Zlecenie nie pokrywa kosztów i podatków.'
      : 'Zostaje ' + procent(w.marza) + ' ceny, czyli ' + pln(w.stawkaEfektywna) + ' za godzinę pracy.';
    str.drawText(ocena, { x: M + 18, y: y - 78, size: 9.5, font: stala, color: rgb(C.przygaszony) });

    var kol = (A4.w - 2 * M - 36) / 3;
    var statystyki = [
      ['Marża netto', procent(w.marza)],
      ['Na godzinę', pln(w.stawkaEfektywna)],
      ['Próg ceny', p.minimalnaCena === null ? '—' : pln(p.minimalnaCena)]
    ];
    statystyki.forEach(function (s, idx) {
      var x = M + 18 + idx * kol;
      str.drawText(s[0], { x: x, y: y - 96, size: 7.5, font: pogrubiona, color: rgb(C.przygaszony) });
      str.drawText(s[1], { x: x, y: y - 108, size: 10, font: pogrubiona, color: rgb(C.tekst) });
    });

    /* ---------- rozliczenie ---------- */
    y = y - wysKarty - 34;
    str.drawText('ROZLICZENIE', { x: M, y: y, size: 8, font: pogrubiona, color: rgb(C.przygaszony) });
    y -= 14;

    var wiersze = [
      ['Przychód zlecenia', pln(w.przychod)],
      ['Koszty bezpośrednie', '− ' + pln(w.kosztyBezposrednie)],
      ['Koszty stałe firmy (udział ' + procent(w.udzial) + ' miesiąca)', '− ' + pln(w.kosztyStale)]
    ];
    if (!dane.ukryjWewnetrzne) {
      wiersze.push(['Składka zdrowotna', '− ' + pln(w.zdrowotna)]);
      wiersze.push(['Podatek ' + (root.Rentownosc ? root.Rentownosc.opisFormy(i.forma, i.ryczaltStawka).toLowerCase() : ''), '− ' + pln(w.podatek)]);
    }

    str.drawLine({ start: { x: M, y: y }, end: { x: prawa, y: y }, thickness: 1, color: rgb(C.linia) });
    wiersze.forEach(function (wiersz) {
      y -= 20;
      str.drawText(wiersz[0], { x: M, y: y, size: 10.5, font: stala, color: rgb(C.tekst) });
      str.drawText(wiersz[1], {
        x: prawa - stala.widthOfTextAtSize(wiersz[1], 10.5), y: y, size: 10.5, font: stala, color: rgb(C.tekst)
      });
      str.drawLine({ start: { x: M, y: y - 7 }, end: { x: prawa, y: y - 7 }, thickness: 0.6, color: rgb(C.linia) });
    });

    y -= 26;
    str.drawText('Na rękę', { x: M, y: y, size: 11.5, font: pogrubiona, color: rgb(C.atrament) });
    var nettoTxt = pln(w.zyskNetto);
    str.drawText(nettoTxt, {
      x: prawa - pogrubiona.widthOfTextAtSize(nettoTxt, 12.5), y: y, size: 12.5, font: pogrubiona,
      color: rgb(w.zyskNetto < 0 ? C.alarm : C.atrament)
    });
    str.drawLine({ start: { x: M, y: y + 12 }, end: { x: prawa, y: y + 12 }, thickness: 1, color: rgb(C.atrament) });

    /* ---------- dane przyjęte ---------- */
    y -= 40;
    str.drawText('DANE PRZYJĘTE DO WYLICZENIA', { x: M, y: y, size: 8, font: pogrubiona, color: rgb(C.przygaszony) });
    y -= 15;

    var opisCeny = i.trybCeny === 'stawka'
      ? pln(i.stawkaGodzinowa) + ' za godzinę × ' + godz(i.godziny) + ' = ' + pln(w.przychod)
      : 'ryczałt ' + pln(i.cenaRyczalt) + ' za ' + godz(i.godziny);
    var linie = [
      'Cena: ' + opisCeny,
      'Forma opodatkowania: ' + (root.Rentownosc ? root.Rentownosc.opisFormy(i.forma, i.ryczaltStawka) : i.forma) +
        ' · VAT: ' + (i.vatPlatnik ? 'płatnik' : 'niepłatnik (VAT z kosztów jest kosztem)'),
      'Koszty stałe firmy: ' + pln(i.kosztyStaleMiesieczne) + ' + ZUS społeczny ' + pln(i.zusSpoleczny) +
        ' miesięcznie, przypisane w ' + procent(w.udzial) + ' (godziny w miesiącu: ' + godz(i.godzinyWMiesiacu) + ')'
    ];
    linie.forEach(function (tekst) {
      zawin(tekst, stala, 9.5, prawa - M).forEach(function (l) {
        str.drawText(l, { x: M, y: y, size: 9.5, font: stala, color: rgb(C.tekst) });
        y -= 13;
      });
    });

    /* ---------- próg ---------- */
    y -= 12;
    str.drawText('PRÓG OPŁACALNOŚCI', { x: M, y: y, size: 8, font: pogrubiona, color: rgb(C.przygaszony) });
    y -= 15;
    var progTekst = p.minimalnaCena === null
      ? 'Nie udało się wyznaczyć progu ceny dla tych danych.'
      : 'Poniżej ' + pln(p.minimalnaCena) + ' zlecenie przestaje się opłacać (przy ' + godz(i.godziny) + ' pracy).';
    if (p.minimalnaStawka !== null && i.trybCeny === 'stawka') {
      progTekst += ' To równowartość ' + pln(p.minimalnaStawka) + ' za godzinę.';
    }
    if (p.maksymalneGodziny !== null) {
      progTekst += ' Przy tej cenie zlecenie opłaca się do ' + godz(p.maksymalneGodziny) + '.';
    }
    zawin(progTekst, stala, 9.5, prawa - M).forEach(function (l) {
      str.drawText(l, { x: M, y: y, size: 9.5, font: stala, color: rgb(C.tekst) });
      y -= 13;
    });

    /* ---------- struktura ceny ---------- */
    y -= 26;
    str.drawText('STRUKTURA CENY', { x: M, y: y, size: 8, font: pogrubiona, color: rgb(C.przygaszony) });
    y -= 22;

    var segmenty = [
      { nazwa: 'Koszty bezpośrednie', wartosc: w.kosztyBezposrednie, kolor: [0.58, 0.64, 0.70] },
      { nazwa: 'Koszty stałe', wartosc: w.kosztyStale, kolor: [0.36, 0.43, 0.53] },
      { nazwa: 'Składka zdrowotna', wartosc: w.zdrowotna, kolor: [0.94, 0.71, 0.16] },
      { nazwa: 'Podatek', wartosc: w.podatek, kolor: [0.80, 0.42, 0.05] },
      { nazwa: 'Na rękę', wartosc: Math.max(0, w.zyskNetto), kolor: [0.12, 0.44, 0.92] }
    ];
    if (dane.ukryjWewnetrzne) {
      segmenty = [
        { nazwa: 'Koszty bezpośrednie', wartosc: w.kosztyBezposrednie, kolor: [0.58, 0.64, 0.70] },
        { nazwa: 'Koszty stałe', wartosc: w.kosztyStale, kolor: [0.36, 0.43, 0.53] },
        { nazwa: 'Na rękę', wartosc: Math.max(0, w.zyskNetto), kolor: [0.12, 0.44, 0.92] }
      ];
    }
    segmenty = segmenty.filter(function (s) { return s.wartosc > 0.004; });

    var sumaSegmentow = segmenty.reduce(function (acc, s) { return acc + s.wartosc; }, 0);
    var skalaBaru = Math.max(w.przychod, sumaSegmentow, 1);
    var szerBaru = prawa - M;
    var wysBaru = 20;
    var xBar = M;

    str.drawRectangle({ x: M, y: y - wysBaru, width: szerBaru, height: wysBaru, color: rgb([0.93, 0.95, 0.97]) });
    segmenty.forEach(function (s) {
      var szer = (s.wartosc / skalaBaru) * szerBaru;
      if (szer < 1.2) return;
      str.drawRectangle({ x: xBar, y: y - wysBaru, width: szer - 1, height: wysBaru, color: rgb(s.kolor) });
      xBar += szer;
    });
    y -= wysBaru + 16;

    // legenda: dwa rzędy po trzy pozycje
    var kolumny = 3;
    var szerKolumny = szerBaru / kolumny;
    segmenty.forEach(function (s, idx) {
      var kol = idx % kolumny;
      var rzad = Math.floor(idx / kolumny);
      var x = M + kol * szerKolumny;
      var yy = y - rzad * 13;
      str.drawRectangle({ x: x, y: yy - 1, width: 6, height: 6, color: rgb(s.kolor) });
      str.drawText(s.nazwa, { x: x + 11, y: yy, size: 8, font: stala, color: rgb(C.przygaszony) });
      var wart = pln(s.wartosc);
      str.drawText(wart, {
        x: x + 11 + stala.widthOfTextAtSize(s.nazwa, 8) + 4, y: yy, size: 8, font: pogrubiona, color: rgb(C.tekst)
      });
    });
    y -= 13 * Math.ceil(segmenty.length / kolumny) + 6;

    /* ---------- wnioski ---------- */
    y -= 10;
    str.drawText('WNIOSKI', { x: M, y: y, size: 8, font: pogrubiona, color: rgb(C.przygaszony) });
    y -= 15;

    var wnioski = [];
    if (p.minimalnaCena !== null && w.przychod > 0) {
      var zapas = w.przychod - p.minimalnaCena;
      wnioski.push(zapas >= 0
        ? 'Masz ' + pln(zapas) + ' zapasu do progu opłacalności (' + procent(p.minimalnaCena / w.przychod) + ' ceny).'
        : 'Do progu opłacalności brakuje ' + pln(Math.abs(zapas)) + '.');
    }
    if (root.Rentownosc && i.godziny > 0) {
      var wejscieGodzina = {};
      Object.keys(i).forEach(function (k) { wejscieGodzina[k] = i[k]; });
      wejscieGodzina.godziny = i.godziny + 1;
      var nettoGodzina = root.Rentownosc.oblicz(wejscieGodzina).zyskNetto;
      var kosztGodziny = w.zyskNetto - nettoGodzina;
      if (kosztGodziny > 0.01) {
        wnioski.push('Jedna godzina pracy więcej przy tej samej cenie obniża zysk o ' + pln(kosztGodziny) + '.');
      }
    }
    if (w.przychod > 0) {
      wnioski.push('Podatki i ZUS to ' + procent((w.zdrowotna + w.podatek) / w.przychod) + ' ceny, koszty ' + procent(w.kosztyRazem / w.przychod) + '.');
    }
    wnioski.forEach(function (tekst) {
      zawin(tekst, stala, 9.5, prawa - M - 10).forEach(function (l, idx) {
        if (idx === 0) str.drawText('·', { x: M, y: y, size: 9.5, font: pogrubiona, color: rgb(C.akcent) });
        str.drawText(l, { x: M + 10, y: y, size: 9.5, font: stala, color: rgb(C.tekst) });
        y -= 13;
      });
    });

    /* ---------- stopka ---------- */
    var stopkaY = M + 26;
    str.drawLine({ start: { x: M, y: stopkaY + 12 }, end: { x: prawa, y: stopkaY + 12 }, thickness: 0.8, color: rgb(C.linia) });
    var zastrzezenie = 'Wyliczenie szacunkowe, przygotowane w kalkulatorze rentowności zlecenia. Nie jest ofertą handlową ani poradą podatkową. ' +
      'Nie uwzględnia kwoty wolnej od podatku, ulg ani zaliczek. Stawki według danych z ' +
      dataPL(dane.stawkiData || new Date()) + ' — sprawdź aktualne na podatki.gov.pl i zus.pl.';
    var stopkaLinie = zawin(zastrzezenie, stala, 7.6, prawa - M);
    stopkaLinie.forEach(function (l, idx) {
      str.drawText(l, { x: M, y: stopkaY - idx * 10, size: 7.6, font: stala, color: rgb(C.przygaszony) });
    });
    str.drawText('1 / 1', { x: prawa - stala.widthOfTextAtSize('1 / 1', 8), y: stopkaY - (stopkaLinie.length - 1) * 10, size: 8, font: stala, color: rgb(C.przygaszony) });

    return await pdf.save();
  }

  root.RentownoscPdf = { generuj: generuj, A4: A4 };
})(typeof globalThis !== 'undefined' ? globalThis : this);
