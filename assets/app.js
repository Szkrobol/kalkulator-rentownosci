/*!
 * app.js — interfejs kalkulatora rentowności zlecenia.
 * Wymaga assets/logic.js (window.Rentownosc). Bez zależności, bez build-stepu.
 */
(function () {
  'use strict';

  var R = window.Rentownosc;
  if (!R) return;

  var KLUCZE = {
    ostatni: 'rentownosc.ostatni.v1',
    scenariusze: 'rentownosc.scenariusze.v1',
    motyw: 'rentownosc.motyw.v1'
  };
  var MAX_POROWNANIE = 3;

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

  var stan = {
    input: null,
    wynik: null,
    prog: null,
    stawki: null,
    wybrane: [],
    scenariusze: [],
    motyw: null
  };

  /* ---------------- pamięć ---------------- */
  var magazyn = {
    get: function (k, fallback) {
      try {
        var v = window.localStorage.getItem(k);
        return v === null ? fallback : JSON.parse(v);
      } catch (e) { return fallback; }
    },
    set: function (k, v) {
      try { window.localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; }
    }
  };

  /* ---------------- formatowanie ---------------- */
  function pln(n) { return R.formatPLN(n); }
  function plnKrotko(n) {
    var v = Math.round(n);
    return R.formatLiczba(v, 0, 0) + ' zł';
  }
  function dataPL(d) {
    try {
      return new Intl.DateTimeFormat('pl-PL', { day: 'numeric', month: 'long', year: 'numeric' }).format(d);
    } catch (e) { return d.toISOString().slice(0, 10); }
  }
  function dataKrotka(d) {
    try {
      return new Intl.DateTimeFormat('pl-PL', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(d);
    } catch (e) { return d.toISOString().slice(0, 16).replace('T', ' '); }
  }
  function godz(n) { return R.formatLiczba(n, 0, 1) + ' h'; }

  /* ---------------- formularz ---------------- */
  var POLE_NUMERYCZNE = [
    'cenaRyczalt', 'stawkaGodzinowa', 'godziny', 'kosztyBezposrednie', 'kosztyStaleMiesieczne',
    'zusSpoleczny', 'zdrowotnaRyczalt', 'godzinyWMiesiacu', 'udzialProcent', 'dochodNarastajaco'
  ];

  function formularz() { return document.getElementById('formularz'); }

  function czytajFormularz() {
    var f = formularz();
    var dane = {
      nazwa: (f.elements.nazwa.value || '').trim() || 'Nowe zlecenie',
      trybCeny: f.elements.trybCeny.value,
      udzialTryb: f.elements.udzialTryb.value,
      forma: f.elements.forma.value,
      ryczaltStawka: Number(f.elements.ryczaltStawka.value),
      vatPlatnik: f.elements.vatPlatnik.value === 'tak',
      vatKosztow: Number(f.elements.vatKosztow.value)
    };
    POLE_NUMERYCZNE.forEach(function (k) {
      var pole = f.elements[k];
      if (!pole) return;
      var v = String(pole.value).trim();
      if (v === '') { dane[k] = null; return; }
      var n = Number(v.replace(/\s/g, '').replace(',', '.'));
      dane[k] = isNaN(n) ? v : n;
    });
    return dane;
  }

  function wypelnijFormularz(dane) {
    var f = formularz();
    var d = R.normalizuj(dane);
    f.elements.nazwa.value = dane && dane.nazwa ? dane.nazwa : '';
    f.elements.trybCeny.value = d.trybCeny;
    f.elements.udzialTryb.value = d.udzialTryb;
    f.elements.forma.value = d.forma;
    f.elements.ryczaltStawka.value = String(d.ryczaltStawka);
    f.elements.vatPlatnik.value = d.vatPlatnik ? 'tak' : 'nie';
    f.elements.vatKosztow.value = String(d.vatKosztow);
    POLE_NUMERYCZNE.forEach(function (k) {
      var pole = f.elements[k];
      if (!pole) return;
      var zrodlo = dane && dane[k];
      var v = zrodlo === null || zrodlo === undefined ? d[k] : zrodlo;
      pole.value = v === null || v === undefined ? '' : String(v).replace('.', ',');
    });
  }

  function aktualizujWidocznosc() {
    var f = formularz();
    var tryb = f.elements.trybCeny.value;
    var udzial = f.elements.udzialTryb.value;
    var forma = f.elements.forma.value;
    var vat = f.elements.vatPlatnik.value === 'tak';

    $('#pole-cena').hidden = tryb !== 'ryczalt';
    $('#pole-stawka').hidden = tryb !== 'stawka';
    $('#pole-godzinyWMiesiacu').hidden = udzial !== 'godziny';
    $('#pole-udzialProcent').hidden = udzial !== 'procent';
    $('#pole-ryczaltStawka').hidden = forma !== 'ryczalt';
    $('#pole-zdrowotnaRyczalt').hidden = forma !== 'ryczalt';
    $('#pole-dochodNarastajaco').hidden = forma !== 'skala';
    $('#pole-vatKosztow').hidden = vat;
  }

  function pokazBledy(bledy) {
    POLE_NUMERYCZNE.concat(['cenaRyczalt']).forEach(function (k) {
      var p = document.getElementById('err-' + k);
      if (p) { p.hidden = true; p.textContent = ''; }
      var pole = formularz().elements[k];
      if (pole) pole.removeAttribute('aria-invalid');
    });
    bledy.forEach(function (b) {
      var p = document.getElementById('err-' + b.pole);
      if (p) { p.textContent = b.komunikat; p.hidden = false; }
      var pole = formularz().elements[b.pole];
      if (pole) pole.setAttribute('aria-invalid', 'true');
    });
  }

  /* ---------------- render wyniku ---------------- */
  function ustaw(sel, tekst) {
    var n = $(sel);
    if (n) n.textContent = tekst;
  }

  function renderWyniku() {
    var w = stan.wynik;
    var p = stan.prog;
    var i = stan.input;

    var nettoEl = $('#wynikNetto');
    nettoEl.textContent = pln(w.zyskNetto);
    nettoEl.classList.toggle('neg', w.zyskNetto < 0);

    var ocena = $('#wynikOcena');
    ocena.classList.remove('ok', 'bad');
    var ocenaTekst;
    if (!w.oplacalne) {
      ocenaTekst = 'To zlecenie dokłada ' + pln(Math.abs(w.zyskNetto)) + '. Podnieś cenę albo skróć czas pracy.';
      ocena.classList.add('bad');
    } else if (w.marza < 0.15) {
      ocenaTekst = 'Marża ' + R.formatProcent(w.marza, 1, 1) + ' — cienko. Jedna poprawka klienta zjada zysk.';
    } else if (w.marza < 0.35) {
      ocenaTekst = 'Marża ' + R.formatProcent(w.marza, 1, 1) + ' — przeciętnie, jest miejsce na lepszą wycenę.';
      ocena.classList.add('ok');
    } else {
      ocenaTekst = 'Marża ' + R.formatProcent(w.marza, 1, 1) + ' — solidnie.';
      ocena.classList.add('ok');
    }
    // komunikat dla czytników ekranu aktualizujemy po przerwie w pisaniu, żeby nie zagadywać
    if (ocena.textContent !== ocenaTekst) {
      odloz('ocena', function () { ocena.textContent = ocenaTekst; }, 700);
    }
    aktualizujPasek(w);

    ustaw('#wPrzychod', pln(w.przychod));
    ustaw('#wKosztyBezposrednie', pln(w.kosztyBezposrednie));
    ustaw('#wKosztyStale', pln(w.kosztyStale));
    ustaw('#wUdzialOpis', '(' + R.formatProcent(w.udzial, 0, 1) + ' miesiąca)');
    ustaw('#wDochod', pln(w.dochod));
    ustaw('#wZdrowotna', pln(w.zdrowotna));
    ustaw('#wPodatek', pln(w.podatek));
    ustaw('#wNetto', pln(w.zyskNetto));

    ustaw('#kMarza', R.formatProcent(w.marza, 1, 1));
    ustaw('#kStawka', i.godziny > 0 ? pln(w.stawkaEfektywna) + '/h' : '—');
    ustaw('#kProgCeny', p.minimalnaCena === null ? '—' : pln(p.minimalnaCena));
    ustaw('#kProgGodzin', p.maksymalneGodziny === null ? 'bez limitu' : godz(p.maksymalneGodziny));

    rysujWykres();
    odswiezPodglad();
  }

  function aktualizujPasek(w) {
    var pasek = $('#pasekWyniku');
    if (!pasek) return;
    var kwota = $('#pasekKwota');
    var meta = $('#pasekMeta');
    if (kwota) {
      kwota.textContent = pln(w.zyskNetto);
      kwota.classList.toggle('neg', w.zyskNetto < 0);
    }
    if (meta) meta.textContent = 'marża ' + R.formatProcent(w.marza, 1, 1) + ' · ' + pln(w.stawkaEfektywna) + '/h';
  }

  /* ---------------- wykres ---------------- */
  function rysujWykres() {
    var svg = $('#wykres');
    if (!svg || !stan.input || !stan.wynik || !stan.prog) return;
    var i = stan.input;
    var w = stan.wynik;
    var p = stan.prog;

    // na telefonie węższy viewBox = większa skala, czyli czytelne etykiety
    var dostepna = svg.clientWidth || (svg.parentNode ? svg.parentNode.clientWidth : 0) || 640;
    var waski = dostepna < 460;
    var W = waski ? 360 : 640;
    var H = waski ? 290 : 300;
    var pad = waski ? { l: 52, r: 12, t: 16, b: 34 } : { l: 62, r: 18, t: 18, b: 38 };
    var fsEtykieta = waski ? 12 : 11;
    var szer = W - pad.l - pad.r;
    var wys = H - pad.t - pad.b;
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    svg.style.aspectRatio = W + ' / ' + H;

    var maxH = Math.max(i.godziny * 2, 12);
    if (p.maksymalneGodziny !== null) maxH = Math.max(maxH, p.maksymalneGodziny * 1.2);
    maxH = Math.min(maxH, 1000);

    var punkty = [];
    var N = 64;
    for (var k = 0; k <= N; k++) {
      var h = (maxH * k) / N;
      var wejscie = {};
      Object.keys(i).forEach(function (key) { wejscie[key] = i[key]; });
      wejscie.godziny = h;
      punkty.push({ h: h, y: R.oblicz(wejscie).zyskNetto });
    }

    var minY = 0, maxY = 0;
    punkty.forEach(function (pt) { minY = Math.min(minY, pt.y); maxY = Math.max(maxY, pt.y); });
    if (maxY - minY < 1) { maxY += 100; minY -= 100; }
    var zapas = (maxY - minY) * 0.12;
    minY -= zapas; maxY += zapas;

    function sx(h) { return pad.l + (h / maxH) * szer; }
    function sy(y) { return pad.t + wys - ((y - minY) / (maxY - minY)) * wys; }

    var d = '';
    punkty.forEach(function (pt, idx) { d += (idx === 0 ? 'M' : 'L') + sx(pt.h).toFixed(1) + ' ' + sy(pt.y).toFixed(1) + ' '; });
    var obszar = d + 'L' + sx(maxH).toFixed(1) + ' ' + sy(Math.max(minY, 0)).toFixed(1) + ' L' + sx(0).toFixed(1) + ' ' + sy(Math.max(minY, 0)).toFixed(1) + ' Z';

    var kreski = '';
    for (var g = 0; g <= 4; g++) {
      var yv = minY + ((maxY - minY) * g) / 4;
      var yp = sy(yv);
      kreski += '<line x1="' + pad.l + '" y1="' + yp.toFixed(1) + '" x2="' + (W - pad.r) + '" y2="' + yp.toFixed(1) + '" stroke="var(--chart-grid)" stroke-width="1"/>';
      kreski += '<text x="' + (pad.l - 8) + '" y="' + (yp + 4).toFixed(1) + '" text-anchor="end" font-size="' + fsEtykieta + '" fill="var(--muted)">' + plnKrotko(yv) + '</text>';
    }

    var etykietyX = '';
    for (var x = 0; x <= 4; x++) {
      var hv = (maxH * x) / 4;
      etykietyX += '<text x="' + sx(hv).toFixed(1) + '" y="' + (H - pad.b + 21) + '" text-anchor="middle" font-size="' + fsEtykieta + '" fill="var(--muted)">' + R.formatLiczba(hv, 0, 0) + ' h</text>';
    }

    var zeroY = sy(0);
    var zero = '';
    if (zeroY >= pad.t - 2 && zeroY <= pad.t + wys + 2) {
      zero = '<line x1="' + pad.l + '" y1="' + zeroY.toFixed(1) + '" x2="' + (W - pad.r) + '" y2="' + zeroY.toFixed(1) + '" stroke="var(--chart-zero)" stroke-width="1.4" stroke-dasharray="5 4"/>' +
        '<text x="' + (W - pad.r) + '" y="' + (zeroY - 6).toFixed(1) + '" text-anchor="end" font-size="' + fsEtykieta + '" fill="var(--muted)">zero</text>';
    }

    var znacznikProg = '';
    if (p.maksymalneGodziny !== null && p.maksymalneGodziny <= maxH) {
      var px = sx(p.maksymalneGodziny), py = sy(0);
      znacznikProg = '<circle cx="' + px.toFixed(1) + '" cy="' + py.toFixed(1) + '" r="5.5" fill="var(--bad)" stroke="var(--surface)" stroke-width="2"/>' +
        '<text x="' + px.toFixed(1) + '" y="' + (py - 12).toFixed(1) + '" text-anchor="middle" font-size="' + fsEtykieta + '" font-weight="600" fill="var(--text)">próg ' + R.formatLiczba(p.maksymalneGodziny, 0, 0) + ' h</text>';
    }

    var biezacy = '';
    if (i.godziny > 0 && i.godziny <= maxH) {
      var bx = sx(i.godziny), by = sy(w.zyskNetto);
      biezacy = '<circle cx="' + bx.toFixed(1) + '" cy="' + by.toFixed(1) + '" r="5" fill="var(--chart-line)" stroke="var(--surface)" stroke-width="2"/>';
    }

    svg.innerHTML =
      '<title id="wykresTytul">Wykres zysku netto w zależności od liczby godzin</title>' +
      '<desc id="wykresOpis"></desc>' +
      '<defs><linearGradient id="gradZysk" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0%" stop-color="var(--chart-fill-a)"/><stop offset="100%" stop-color="var(--chart-fill-b)"/>' +
      '</linearGradient></defs>' +
      kreski + etykietyX + zero +
      '<path d="' + obszar + '" fill="url(#gradZysk)"/>' +
      '<path d="' + d + '" fill="none" stroke="var(--chart-line)" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/>' +
      znacznikProg + biezacy;

    var opis = 'Wykres pokazuje zysk netto przy ' + (i.trybCeny === 'stawka' ? 'stawce ' + pln(i.stawkaGodzinowa) + ' za godzinę' : 'cenie ' + pln(i.cenaRyczalt)) +
      '. Przy ' + godz(i.godziny) + ' zysk wynosi ' + pln(w.zyskNetto) + '.';
    if (p.maksymalneGodziny !== null) opis += ' Powyżej ' + godz(p.maksymalneGodziny) + ' zlecenie przestaje się opłacać.';
    var opisEl = $('#wykresOpis');
    if (opisEl) opisEl.textContent = opis;
    var tytulEl = $('#wykresTytul');
    if (tytulEl) tytulEl.textContent = 'Zysk netto a liczba godzin — ' + (i.nazwa || 'zlecenie');
    ustaw('#wykresNota', opis);

    svg.setAttribute('aria-label', opis);
  }

  /* ---------------- aktualizacja całości ---------------- */
  var odloz = (function () {
    var timery = {};
    return function (klucz, fn, ms) {
      if (timery[klucz]) clearTimeout(timery[klucz]);
      timery[klucz] = setTimeout(fn, ms);
    };
  })();

  function przelicz() {
    aktualizujWidocznosc();
    var dane = czytajFormularz();
    var bledy = R.waliduj(dane);
    pokazBledy(bledy);

    stan.input = R.normalizuj(dane);
    stan.wynik = R.oblicz(stan.input);
    stan.prog = R.progOplacalnosci(stan.input);
    renderWyniku();

    odloz('zapis', function () {
      magazyn.set(KLUCZE.ostatni, { zapisano: new Date().toISOString(), wejscie: R.czysteWejscie(stan.input) });
    }, 400);
  }

  /* ---------------- podgląd PDF ---------------- */
  function trescRaportu() {
    var w = stan.wynik, i = stan.input, p = stan.prog;
    var ukryj = $('#ukryjWewnetrzne') && $('#ukryjWewnetrzne').checked;
    var wiersze = [
      ['Przychód', pln(w.przychod)],
      ['Koszty bezpośrednie', '−' + pln(w.kosztyBezposrednie)],
      ['Koszty stałe (udział ' + R.formatProcent(w.udzial, 0, 1) + ')', '−' + pln(w.kosztyStale)]
    ];
    if (!ukryj) {
      wiersze.push(['Składka zdrowotna', '−' + pln(w.zdrowotna)]);
      wiersze.push(['Podatek ' + R.opisFormy(i.forma, i.ryczaltStawka).toLowerCase(), '−' + pln(w.podatek)]);
    }
    return { w: w, i: i, p: p, ukryj: ukryj, wiersze: wiersze };
  }

  function odswiezPodglad() {
    var box = $('#podgladPdf');
    if (!box || !stan.wynik) return;
    var t = trescRaportu();
    var w = t.w, i = t.i, p = t.p;

    var html =
      '<div class="doc" style="width:794px;height:1123px;background:#fff;color:#111;padding:0;position:relative;font-family:Helvetica,Arial,sans-serif;transform-origin:top left;">' +
      '<div style="background:#0d141c;color:#fff;padding:26px 40px 22px;">' +
      '<div style="font-size:9px;letter-spacing:2px;text-transform:uppercase;color:#9db3cc;">Raport rentowności zlecenia</div>' +
      '<div style="font-size:24px;font-weight:700;margin-top:6px;line-height:1.2;">' + escapeHtml(i.nazwa || 'Nowe zlecenie') + '</div>' +
      '<div style="font-size:11px;color:#b9c8d8;margin-top:6px;">Wyliczenie szacunkowe · ' + escapeHtml(dataPL(new Date())) + '</div>' +
      '</div>' +
      '<div style="padding:26px 40px;">' +
      '<div style="border:1px solid #d5dde6;border-radius:6px;padding:16px 18px;background:#f6f8fb;">' +
      '<div style="font-size:9px;letter-spacing:1.6px;text-transform:uppercase;color:#5c6b7c;">Na rękę z tego zlecenia</div>' +
      '<div style="font-size:32px;font-weight:700;margin-top:2px;color:' + (w.zyskNetto < 0 ? '#b42318' : '#0d141c') + ';">' + pln(w.zyskNetto) + '</div>' +
      '<div style="display:flex;gap:26px;margin-top:12px;font-size:11px;color:#3c4a59;">' +
      '<div><span style="color:#5c6b7c;">Marża</span><br><strong>' + R.formatProcent(w.marza, 1, 1) + '</strong></div>' +
      '<div><span style="color:#5c6b7c;">Na godzinę</span><br><strong>' + pln(w.stawkaEfektywna) + '</strong></div>' +
      '<div><span style="color:#5c6b7c;">Próg ceny</span><br><strong>' + (p.minimalnaCena === null ? '—' : pln(p.minimalnaCena)) + '</strong></div>' +
      '</div></div>' +
      '<table style="width:100%;border-collapse:collapse;font-size:11.5px;margin-top:22px;">' +
      t.wiersze.map(function (r) {
        return '<tr><td style="padding:7px 0;border-bottom:1px solid #e3e9ef;color:#3c4a59;">' + escapeHtml(r[0]) + '</td>' +
          '<td style="padding:7px 0;border-bottom:1px solid #e3e9ef;text-align:right;font-weight:600;">' + r[1] + '</td></tr>';
      }).join('') +
      '<tr><td style="padding:11px 0;font-weight:700;font-size:12.5px;">Na rękę</td>' +
      '<td style="padding:11px 0;text-align:right;font-weight:700;font-size:12.5px;">' + pln(w.zyskNetto) + '</td></tr>' +
      '</table>' +
      '<div style="margin-top:22px;font-size:11px;line-height:1.6;color:#3c4a59;">' +
      '<strong style="color:#0d141c;">Dane przyjęte do wyliczenia</strong><br>' +
      'Cena: ' + (i.trybCeny === 'stawka' ? pln(i.stawkaGodzinowa) + '/h × ' + godz(i.godziny) : pln(i.cenaRyczalt)) +
      ' · Czas: ' + godz(i.godziny) +
      ' · Forma: ' + R.opisFormy(i.forma, i.ryczaltStawka) +
      ' · VAT: ' + (i.vatPlatnik ? 'płatnik' : 'niepłatnik') + '<br>' +
      'Koszty stałe firmy: ' + pln(i.kosztyStaleMiesieczne) + ' + ZUS ' + pln(i.zusSpoleczny) + ' miesięcznie, udział zlecenia ' + R.formatProcent(w.udzial, 0, 1) + '<br>' +
      'Próg opłacalności: minimalna cena ' + (p.minimalnaCena === null ? '—' : pln(p.minimalnaCena)) +
      (p.maksymalneGodziny !== null ? ' · maksymalny czas ' + godz(p.maksymalneGodziny) : '') +
      '</div>' +
      '<div style="margin-top:26px;padding-top:12px;border-top:1px solid #d5dde6;font-size:9.5px;color:#5c6b7c;line-height:1.55;">' +
      'Wyliczenie szacunkowe, przygotowane w kalkulatorze rentowności zlecenia. Nie jest ofertą handlową ani poradą podatkową. ' +
      'Stawki podatków i składek według danych z ' + escapeHtml(stan.stawki ? dataPL(new Date(stan.stawki.aktualizacja)) : dataPL(new Date())) + '. ' +
      'Przed podjęciem decyzji sprawdź aktualne przepisy na podatki.gov.pl i zus.pl.' +
      '</div></div></div>';

    box.innerHTML = html;
    skalujPodglad();
  }

  function skalujPodglad() {
    var box = $('#podgladPdf');
    if (!box) return;
    var doc = box.querySelector('.doc');
    if (!doc) return;
    var skala = box.clientWidth / 794;
    doc.style.transform = 'scale(' + skala + ')';
    box.style.height = (1123 * skala) + 'px';
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  /* ---------------- scenariusze ---------------- */
  function wczytajScenariusze() {
    var lista = magazyn.get(KLUCZE.scenariusze, []);
    if (!Array.isArray(lista)) return [];
    return lista.filter(function (s) { return s && s.wejscie; });
  }

  function zapiszScenariusze(lista) {
    stan.scenariusze = lista;
    var ok = magazyn.set(KLUCZE.scenariusze, lista);
    renderScenariusze();
    return ok;
  }

  function noweId() {
    return 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  }

  function renderScenariusze() {
    var box = $('#listaScenariuszy');
    if (!box) return;
    var lista = stan.scenariusze;
    if (!lista.length) {
      box.innerHTML = '<p class="puste">Nie masz jeszcze zapisanych scenariuszy. Wypełnij kalkulator i kliknij „Zapisz jako scenariusz”.</p>';
    } else {
      box.innerHTML = lista.map(function (s) {
        var w = R.oblicz(s.wejscie);
        var zaznaczony = stan.wybrane.indexOf(s.id) !== -1;
        return '<div class="scenariusz' + (zaznaczony ? ' wybrany' : '') + '">' +
          '<div class="scenariusz-head">' +
          '<div><p class="scenariusz-nazwa">' + escapeHtml(s.nazwa) + '</p>' +
          '<p class="scenariusz-meta">' + escapeHtml(dataKrotka(new Date(s.utworzono))) + ' · ' + escapeHtml(R.opisFormy(s.wejscie.forma, s.wejscie.ryczaltStawka)) + '</p></div>' +
          '<label class="checkbox" style="min-height:auto" title="Dodaj do porównania">' +
          '<input type="checkbox" data-porownaj="' + s.id + '"' + (zaznaczony ? ' checked' : '') + '>' +
          '<span class="sr-only">Dodaj „' + escapeHtml(s.nazwa) + '” do porównania</span></label>' +
          '</div>' +
          '<div class="scenariusz-kwota' + (w.zyskNetto < 0 ? ' neg' : '') + '">' + pln(w.zyskNetto) + '</div>' +
          '<p class="scenariusz-meta">marża ' + R.formatProcent(w.marza, 1, 1) + ' · ' + godz(s.wejscie.godziny) + ' · ' + pln(w.stawkaEfektywna) + '/h</p>' +
          '<div class="scenariusz-akcje">' +
          '<button type="button" class="btn small" data-wczytaj="' + s.id + '">Wczytaj</button>' +
          '<button type="button" class="btn small danger" data-usun="' + s.id + '">Usuń</button>' +
          '</div></div>';
      }).join('');
    }
    renderPorownanie();
  }

  function renderPorownanie() {
    var karta = $('#kartaPorownania');
    var box = $('#tabelaPorownania');
    if (!karta || !box) return;
    var wybrane = stan.scenariusze.filter(function (s) { return stan.wybrane.indexOf(s.id) !== -1; });
    if (wybrane.length < 2) {
      karta.hidden = true;
      box.innerHTML = '';
      return;
    }
    karta.hidden = false;

    var wyniki = wybrane.map(function (s) {
      return { s: s, w: R.oblicz(s.wejscie), p: R.progOplacalnosci(s.wejscie) };
    });

    var wiersze = [
      { label: 'Przychód', get: function (r) { return r.w.przychod; }, fmt: pln },
      { label: 'Koszty razem', get: function (r) { return r.w.kosztyRazem; }, fmt: pln },
      { label: 'Dochód', get: function (r) { return r.w.dochod; }, fmt: pln },
      { label: 'ZUS i podatek', get: function (r) { return r.w.obciazenia; }, fmt: pln },
      { label: 'Na rękę', get: function (r) { return r.w.zyskNetto; }, fmt: pln, glowny: true },
      { label: 'Marża', get: function (r) { return r.w.marza; }, fmt: function (v) { return R.formatProcent(v, 1, 1); }, wyzej: true },
      { label: 'Na godzinę', get: function (r) { return r.w.stawkaEfektywna; }, fmt: pln, wyzej: true },
      { label: 'Godziny', get: function (r) { return r.s.wejscie.godziny; }, fmt: godz },
      { label: 'Próg ceny', get: function (r) { return r.p.minimalnaCena; }, fmt: function (v) { return v === null ? '—' : pln(v); }, nizej: true }
    ];

    var html = '<table><thead><tr><th scope="col">Wskaźnik</th>' +
      wyniki.map(function (r) { return '<th scope="col">' + escapeHtml(r.s.nazwa) + '</th>'; }).join('') +
      '</tr></thead><tbody>';

    wiersze.forEach(function (wiersz) {
      var wartosci = wyniki.map(wiersz.get);
      var najlepsza = null;
      if (wiersz.wyzej || wiersz.nizej) {
        var dobre = wartosci.filter(function (v) { return v !== null && isFinite(v); });
        if (dobre.length) najlepsza = wiersz.nizej ? Math.min.apply(null, dobre) : Math.max.apply(null, dobre);
      }
      html += '<tr><td>' + escapeHtml(wiersz.label) + '</td>' + wartosci.map(function (v) {
        var klasa = '';
        if (najlepsza !== null && v === najlepsza) klasa = 'najlepszy';
        else if (v !== null && isFinite(v) && v < 0) klasa = 'zly';
        return '<td data-label="' + escapeHtml(wiersz.label) + '" class="' + klasa + '">' + wiersz.fmt(v) + '</td>';
      }).join('') + '</tr>';
    });
    html += '</tbody></table>';
    box.innerHTML = html;
  }

  /* ---------------- PDF ---------------- */
  function wczytajSkrypt(src) {
    return new Promise(function (resolve, reject) {
      var istnieje = $$('script[src="' + src + '"]').length > 0;
      if (istnieje && (src.indexOf('pdf-lib') === -1 || window.PDFLib)) { resolve(); return; }
      var s = document.createElement('script');
      s.src = src;
      s.onload = function () { resolve(); };
      s.onerror = function () { reject(new Error('Nie udało się wczytać biblioteki PDF.')); };
      document.head.appendChild(s);
    });
  }

  async function pobierzPdf() {
    var info = $('#pdfInfo');
    var btn = $('#pobierzPdf');
    if (!stan.wynik) return;
    btn.disabled = true;
    if (info) info.textContent = 'Przygotowuję PDF…';
    try {
      if (!window.PDFLib) await wczytajSkrypt('vendor/pdf-lib.min.js');
      if (!window.fontkit) await wczytajSkrypt('vendor/fontkit.umd.js');
      if (!window.RentownoscPdf) await wczytajSkrypt('assets/pdf.js');

      var bajty = await window.RentownoscPdf.generuj({
        wynik: stan.wynik,
        prog: stan.prog,
        input: stan.input,
        ukryjWewnetrzne: $('#ukryjWewnetrzne') && $('#ukryjWewnetrzne').checked,
        data: new Date(),
        stawkiData: stan.stawki ? new Date(stan.stawki.aktualizacja) : new Date()
      });

      var blob = new Blob([bajty], { type: 'application/pdf' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      var slug = (stan.input.nazwa || 'zlecenie').toLowerCase()
        .replace(/[ąćęłńóśźż]/g, function (c) { return { 'ą': 'a', 'ć': 'c', 'ę': 'e', 'ł': 'l', 'ń': 'n', 'ó': 'o', 'ś': 's', 'ź': 'z', 'ż': 'z' }[c]; })
        .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'zlecenie';
      a.href = url;
      a.download = 'raport-rentownosci-' + slug + '-' + new Date().toISOString().slice(0, 10) + '.pdf';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
      if (info) info.textContent = 'PDF gotowy: ' + a.download;
    } catch (e) {
      if (info) info.textContent = 'Nie udało się wygenerować PDF: ' + (e && e.message ? e.message : 'nieznany błąd') + '. Odśwież stronę i spróbuj ponownie.';
    } finally {
      btn.disabled = false;
    }
  }

  /* ---------------- zakładki ---------------- */
  function pokazPanel(id) {
    ['panel-kalkulator', 'panel-scenariusze', 'panel-raport'].forEach(function (p) {
      var el = document.getElementById(p);
      if (!el) return;
      el.hidden = p !== id;
    });
    $$('.tab').forEach(function (t) {
      var aktywny = t.getAttribute('data-panel') === id;
      t.setAttribute('aria-selected', aktywny ? 'true' : 'false');
      t.tabIndex = aktywny ? 0 : -1;
    });
    if (id === 'panel-raport') odswiezPodglad();
    if (id === 'panel-scenariusze') renderScenariusze();
  }

  /* ---------------- motyw ---------------- */
  function efektywnyMotyw() {
    if (document.documentElement.dataset.theme) return document.documentElement.dataset.theme;
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
  }
  function ustawMotyw(m, zapisz) {
    document.documentElement.dataset.theme = m;
    var btn = $('#przelaczMotyw');
    if (btn) {
      btn.setAttribute('aria-pressed', m === 'light' ? 'true' : 'false');
      btn.setAttribute('title', m === 'light' ? 'Włącz tryb ciemny' : 'Włącz tryb jasny');
    }
    if (zapisz) magazyn.set(KLUCZE.motyw, m);
    stan.motyw = m;
    rysujWykres();
  }

  /* ---------------- stawki ---------------- */
  function pokazStawki() {
    var bar = $('#stawkiBar');
    var tekst = $('#stawkiTekst');
    var link = $('#stawkiLink');
    if (!bar || !stan.stawki) return;
    var s = stan.stawki;
    var pewnosc = (s.zus && s.zus.pewnosc === 'srednia') || (s.zdrowotna && s.zdrowotna.pewnosc === 'srednia');
    var krotki = 'Stawki ' + s.rok + ', stan na ' + dataKrotka(new Date(s.aktualizacja)).slice(0, 10) + ' — sprawdź aktualne.';
    var pelny = krotki + ' Skala 12/32% (próg ' + pln(s.podatki.skala.prog) + '), liniowy 19%, ryczałt 12/15%, ' +
      'zdrowotna 9%, pełny ZUS ' + pln(s.zus.spolecznePelne) + ' miesięcznie.' +
      (pewnosc ? ' ZUS i ryczałt: sprawdź swoją kwotę w PUE ZUS.' : '');
    tekst.textContent = krotki;
    tekst.setAttribute('title', pelny);
    bar.setAttribute('title', pelny);
    if (link) link.href = 'data/stawki-2026.json';
  }

  /* ---------------- start ---------------- */
  function noweZlecenie() {
    wypelnijFormularz(R.DEFAULTS);
    przelicz();
    var banner = $('#bannerOstatni');
    if (banner) banner.hidden = true;
    ustaw('#zapisInfo', '');
    formularz().elements.nazwa.focus();
  }

  function init() {
    stan.scenariusze = wczytajScenariusze();
    stan.motyw = magazyn.get(KLUCZE.motyw, null);
    if (stan.motyw === 'light' || stan.motyw === 'dark') {
      document.documentElement.dataset.theme = stan.motyw;
    } else {
      stan.motyw = efektywnyMotyw();
    }
    ustawMotyw(stan.motyw, false);

    var ostatni = magazyn.get(KLUCZE.ostatni, null);
    if (ostatni && ostatni.wejscie) {
      wypelnijFormularz(ostatni.wejscie);
      var banner = $('#bannerOstatni');
      if (banner) {
        banner.hidden = false;
        var w = R.oblicz(ostatni.wejscie);
        $('#bannerTytul').textContent = 'Wracasz do: ' + (ostatni.wejscie.nazwa || 'zlecenie');
        $('#bannerOpis').textContent = 'Ostatnio na rękę ' + pln(w.zyskNetto) + ' · ' + dataKrotka(new Date(ostatni.zapisano || Date.now())) + ' · zmiany zapisują się same.';
      }
    } else {
      wypelnijFormularz(R.DEFAULTS);
    }

    przelicz();
    renderScenariusze();

    // dane stawek
    fetch('data/stawki-2026.json', { cache: 'no-cache' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (json) {
        if (!json) return;
        stan.stawki = json;
        pokazStawki();
        if (json.podatki && json.podatki.skala) {
          var pole = formularz().elements.dochodNarastajaco;
          if (pole) pole.setAttribute('placeholder', '0');
        }
      })
      .catch(function () { /* bez pliku stawek aplikacja nadal liczy na domyślnych */ });

    // zdarzenia formularza
    var f = formularz();
    f.addEventListener('input', przelicz);
    f.addEventListener('change', przelicz);
    f.addEventListener('submit', function (e) { e.preventDefault(); przelicz(); });

    // zakładki
    $$('.tab').forEach(function (t) {
      t.addEventListener('click', function () { pokazPanel(t.getAttribute('data-panel')); });
      t.addEventListener('keydown', function (e) {
        var tabs = $$('.tab');
        var idx = tabs.indexOf(t);
        var cel = null;
        if (e.key === 'ArrowRight') cel = tabs[(idx + 1) % tabs.length];
        if (e.key === 'ArrowLeft') cel = tabs[(idx - 1 + tabs.length) % tabs.length];
        if (e.key === 'Home') cel = tabs[0];
        if (e.key === 'End') cel = tabs[tabs.length - 1];
        if (cel) { e.preventDefault(); cel.focus(); pokazPanel(cel.getAttribute('data-panel')); }
      });
    });

    // motyw
    $('#przelaczMotyw').addEventListener('click', function () {
      ustawMotyw(efektywnyMotyw() === 'dark' ? 'light' : 'dark', true);
    });

    // banner
    $('#bannerNowe').addEventListener('click', noweZlecenie);
    $('#bannerZamknij').addEventListener('click', function () { $('#bannerOstatni').hidden = true; });
    $('#przywrocDomyslne').addEventListener('click', noweZlecenie);

    // zapis scenariusza
    $('#zapiszScenariusz').addEventListener('click', function () {
      var pole = $('#poleNazwaScenariusza');
      pole.hidden = false;
      var inp = $('#nazwaScenariusza');
      if (!inp.value) inp.value = (stan.input.nazwa && stan.input.nazwa !== 'Nowe zlecenie') ? stan.input.nazwa : 'Scenariusz ' + (stan.scenariusze.length + 1);
      inp.focus();
      inp.select();
    });
    $('#potwierdzZapis').addEventListener('click', zapiszBiezacy);
    $('#nazwaScenariusza').addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); zapiszBiezacy(); }
      if (e.key === 'Escape') { $('#poleNazwaScenariusza').hidden = true; }
    });
    $('#idzDoRaportu').addEventListener('click', function () { pokazPanel('panel-raport'); });

    // lista scenariuszy (delegacja)
    $('#listaScenariuszy').addEventListener('click', function (e) {
      var t = e.target.closest('button');
      if (!t) return;
      var idW = t.getAttribute('data-wczytaj');
      var idU = t.getAttribute('data-usun');
      if (idW) wczytajScenariusz(idW);
      if (idU) usunScenariusz(idU);
    });
    $('#listaScenariuszy').addEventListener('change', function (e) {
      var cb = e.target.closest('input[data-porownaj]');
      if (!cb) return;
      var id = cb.getAttribute('data-porownaj');
      if (cb.checked) {
        if (stan.wybrane.length >= MAX_POROWNANIE) {
          cb.checked = false;
          ustaw('#scenariuszeInfo', 'Porównujesz maksymalnie ' + MAX_POROWNANIE + ' scenariusze. Odznacz jeden, żeby dodać inny.');
          return;
        }
        stan.wybrane.push(id);
      } else {
        stan.wybrane = stan.wybrane.filter(function (x) { return x !== id; });
      }
      ustaw('#scenariuszeInfo', '');
      // nie przerysowujemy całej listy: zachowujemy fokus i stan checkboxów
      var karta = cb.closest('.scenariusz');
      if (karta) karta.classList.toggle('wybrany', cb.checked);
      renderPorownanie();
    });

    $('#eksportujScenariusze').addEventListener('click', eksportuj);
    $('#importPlik').addEventListener('change', importuj);

    // PDF
    $('#pobierzPdf').addEventListener('click', pobierzPdf);
    $('#ukryjWewnetrzne').addEventListener('change', odswiezPodglad);

    window.addEventListener('resize', function () { skalujPodglad(); });

    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
      navigator.serviceWorker.register('sw.js').catch(function () { /* offline to bonus, nie warunek działania */ });
    }
  }

  function zapiszBiezacy() {
    var inp = $('#nazwaScenariusza');
    var nazwa = (inp.value || '').trim();
    var err = $('#err-nazwaScenariusza');
    if (!nazwa) {
      err.textContent = 'Podaj nazwę, żeby później rozpoznać wariant.';
      err.hidden = false;
      inp.focus();
      return;
    }
    err.hidden = true;
    var bledy = R.waliduj(czytajFormularz());
    if (bledy.length) {
      ustaw('#zapisInfo', 'Najpierw popraw dane w formularzu: ' + bledy[0].komunikat);
      return;
    }
    var wejscie = R.czysteWejscie(stan.input);
    wejscie.nazwa = nazwa;
    var lista = stan.scenariusze.slice();
    var istnieje = lista.findIndex(function (s) { return s.nazwa.toLowerCase() === nazwa.toLowerCase(); });
    var rekord = { id: istnieje >= 0 ? lista[istnieje].id : noweId(), nazwa: nazwa, utworzono: new Date().toISOString(), wejscie: wejscie };
    if (istnieje >= 0) lista[istnieje] = rekord;
    else lista.unshift(rekord);

    var ok = zapiszScenariusze(lista);
    $('#poleNazwaScenariusza').hidden = true;
    ustaw('#zapisInfo', ok
      ? (istnieje >= 0 ? 'Zaktualizowano scenariusz „' + nazwa + '”.' : 'Zapisano scenariusz „' + nazwa + '”. Jest w zakładce Scenariusze.')
      : 'Nie udało się zapisać — przeglądarka blokuje pamięć lokalną (tryb prywatny?). Skorzystaj z eksportu JSON.');
    if (ok) {
      var banner = $('#bannerOstatni');
      if (banner) banner.hidden = true;
    }
  }

  function wczytajScenariusz(id) {
    var s = stan.scenariusze.filter(function (x) { return x.id === id; })[0];
    if (!s) return;
    wypelnijFormularz(s.wejscie);
    przelicz();
    pokazPanel('panel-kalkulator');
    ustaw('#zapisInfo', 'Wczytano „' + s.nazwa + '”. Zmiany zapisują się jako bieżące zlecenie, nie nadpisują scenariusza.');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function usunScenariusz(id) {
    var s = stan.scenariusze.filter(function (x) { return x.id === id; })[0];
    if (!s) return;
    if (!window.confirm('Usunąć scenariusz „' + s.nazwa + '”?')) return;
    stan.wybrane = stan.wybrane.filter(function (x) { return x !== id; });
    zapiszScenariusze(stan.scenariusze.filter(function (x) { return x.id !== id; }));
    ustaw('#scenariuszeInfo', 'Usunięto „' + s.nazwa + '”.');
  }

  function eksportuj() {
    if (!stan.scenariusze.length) {
      ustaw('#scenariuszeInfo', 'Nie ma czego eksportować — najpierw zapisz scenariusz.');
      return;
    }
    var pakiet = { wersja: 1, eksport: new Date().toISOString(), scenariusze: stan.scenariusze };
    var blob = new Blob([JSON.stringify(pakiet, null, 2)], { type: 'application/json' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = 'scenariusze-rentownosc-' + new Date().toISOString().slice(0, 10) + '.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
    ustaw('#scenariuszeInfo', 'Wyeksportowano ' + stan.scenariusze.length + ' scenariuszy.');
  }

  function importuj(e) {
    var plik = e.target.files && e.target.files[0];
    if (!plik) return;
    var czytnik = new FileReader();
    czytnik.onload = function () {
      try {
        var dane = JSON.parse(String(czytnik.result));
        var lista = Array.isArray(dane) ? dane : (dane && dane.scenariusze);
        if (!Array.isArray(lista)) throw new Error('Brak listy scenariuszy');
        var dodane = 0;
        var nowa = stan.scenariusze.slice();
        lista.forEach(function (s) {
          if (!s || !s.wejscie) return;
          var nazwa = String(s.nazwa || 'Scenariusz z importu').slice(0, 60);
          var rekord = {
            id: noweId(),
            nazwa: nazwa,
            utworzono: s.utworzono || new Date().toISOString(),
            wejscie: R.czysteWejscie(s.wejscie)
          };
          rekord.wejscie.nazwa = nazwa;
          nowa.push(rekord);
          dodane++;
        });
        zapiszScenariusze(nowa);
        ustaw('#scenariuszeInfo', dodane ? 'Zaimportowano ' + dodane + ' scenariuszy.' : 'W pliku nie było poprawnych scenariuszy.');
      } catch (err) {
        ustaw('#scenariuszeInfo', 'Nie udało się odczytać pliku: to nie jest poprawny JSON ze scenariuszami.');
      }
      e.target.value = '';
    };
    czytnik.readAsText(plik);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
