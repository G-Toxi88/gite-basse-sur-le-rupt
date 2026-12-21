(function () {
  'use strict';

  /* ---- Header scroll state + barre de progression ---- */
  var header = document.getElementById('header');
  var progress = document.getElementById('scrollProgress');
  function onScroll() {
    var y = window.scrollY || window.pageYOffset;
    if (header) header.classList.toggle('scrolled', y > 40);
    if (progress) {
      var h = document.documentElement.scrollHeight - window.innerHeight;
      progress.style.width = (h > 0 ? (y / h) * 100 : 0) + '%';
    }
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* ---- Mobile nav ---- */
  var nav = document.getElementById('nav');
  var toggle = document.getElementById('navToggle');
  if (toggle) {
    toggle.addEventListener('click', function () { nav.classList.toggle('open'); });
    nav.querySelectorAll('a').forEach(function (a) {
      a.addEventListener('click', function () { nav.classList.remove('open'); });
    });
  }

  /* ---- Reveal on scroll ---- */
  var reveals = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) {
          var d = e.target.getAttribute('data-delay') || 0;
          setTimeout(function () { e.target.classList.add('in'); }, parseInt(d, 10));
          io.unobserve(e.target);
        }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -8% 0px' });
    reveals.forEach(function (r) { io.observe(r); });
  } else {
    reveals.forEach(function (r) { r.classList.add('in'); });
  }

  /* ---- Galerie (toutes les photos) + lightbox ---- */
  var TOTAL = 34;
  var grid = document.getElementById('galleryGrid');
  var photos = [];
  for (var i = 1; i <= TOTAL; i++) {
    var n = (i < 10 ? '0' : '') + i;
    photos.push('images/gite-' + n + '.jpg');
  }
  if (grid) {
    photos.forEach(function (src, idx) {
      var img = document.createElement('img');
      img.src = src;
      img.loading = 'lazy';
      img.alt = 'Gîte de Basse-sur-le-Rupt, photo ' + (idx + 1);
      img.addEventListener('click', function () { openLb(idx); });
      grid.appendChild(img);
    });
  }

  var lb = document.getElementById('lightbox');
  var lbImg = document.getElementById('lbImg');
  var cur = 0;
  function openLb(idx) { cur = idx; lbImg.src = photos[cur]; lb.classList.add('open'); lb.setAttribute('aria-hidden', 'false'); }
  function closeLb() { lb.classList.remove('open'); lb.setAttribute('aria-hidden', 'true'); }
  function move(step) { cur = (cur + step + photos.length) % photos.length; lbImg.src = photos[cur]; }
  document.getElementById('lbClose').addEventListener('click', closeLb);
  document.getElementById('lbPrev').addEventListener('click', function (e) { e.stopPropagation(); move(-1); });
  document.getElementById('lbNext').addEventListener('click', function (e) { e.stopPropagation(); move(1); });
  lb.addEventListener('click', function (e) { if (e.target === lb) closeLb(); });
  document.addEventListener('keydown', function (e) {
    if (!lb.classList.contains('open')) return;
    if (e.key === 'Escape') closeLb();
    else if (e.key === 'ArrowLeft') move(-1);
    else if (e.key === 'ArrowRight') move(1);
  });

  /* ---- Contact form -> envoi email direct FormSubmit depuis le navigateur ----
     Le relais serveur /api/contact ne passe plus : depuis oct. 2026, FormSubmit
     (derrière Cloudflare) répond 403 "Just a moment..." aux IP de Vercel.
     Les navigateurs des visiteurs, eux, passent (CORS ouvert par FormSubmit). */
  var FORM_ENDPOINT = 'https://formsubmit.co/ajax/coco.piquee@hotmail.fr';
  var form = document.getElementById('contactForm');
  if (form) {
    var hint = form.querySelector('.form-hint');
    var btn = form.querySelector('button[type="submit"]');
    var btnLabel = btn ? btn.textContent : '';

    function setHint(text, kind) {
      if (!hint) return;
      hint.textContent = text;
      hint.classList.remove('form-hint--ok', 'form-hint--err');
      if (kind) hint.classList.add('form-hint--' + kind);
    }

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var name = (document.getElementById('cf-name').value || '').trim();
      var email = (document.getElementById('cf-email').value || '').trim();
      var phone = (document.getElementById('cf-phone').value || '').trim();
      var dates = (document.getElementById('cf-dates').value || '').trim();
      var msg = (document.getElementById('cf-msg').value || '').trim();
      if (!name) { setHint('Merci d’indiquer votre nom.', 'err'); return; }

      if (btn) { btn.disabled = true; btn.textContent = 'Envoi en cours…'; }
      setHint('Envoi de votre demande…');

      fetch(FORM_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify({
          name: name,
          email: email,
          telephone: phone,
          dates_souhaitees: dates,
          message: msg,
          _subject: 'Demande de réservation Basse-sur-le-Rupt — ' + name,
          _template: 'table',
          _replyto: email,
          _honey: ''
        })
      })
        .then(function (r) { return r.json(); })
        .then(function (data) {
          if (data && (data.success === true || data.success === 'true')) {
            form.reset();
            setHint('Demande envoyée ✓ Corentin vous recontacte au plus vite.', 'ok');
            if (btn) btn.textContent = 'Demande envoyée ✓';
          } else {
            throw new Error('rejet');
          }
        })
        .catch(function () {
          setHint('Envoi impossible pour le moment. Appelez le 06 02 64 08 96 ou écrivez à coco.piquee@hotmail.fr.', 'err');
          if (btn) { btn.disabled = false; btn.textContent = btnLabel; }
        });
    });
  }

  /* ---- Calendrier de disponibilité (iCal Airbnb via /api/availability) ---- */
  var calRoot = document.getElementById('availabilityCal');
  if (calRoot) {
    var MONTHS = ['Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin', 'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'];
    var DOW = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
    var busySet = {}; // pas encore de calendrier iCal relié à ce gîte
    var view = new Date();
    view.setDate(1);

    var selStart = null, selEnd = null; // bornes de sélection (arrivée → départ)

    function pad(n) { return (n < 10 ? '0' : '') + n; }
    function key(y, m, d) { return y + '-' + pad(m + 1) + '-' + pad(d); }
    function keyOf(date) { return key(date.getFullYear(), date.getMonth(), date.getDate()); }
    function parseKey(s) { return new Date(s + 'T00:00:00'); }
    function frDate(date) { return date.getDate() + ' ' + MONTHS[date.getMonth()].toLowerCase() + ' ' + date.getFullYear(); }

    // Étend chaque plage [start, end) en jours occupés.
    function buildBusy(ranges) {
      var s = {};
      (ranges || []).forEach(function (r) {
        var a = new Date(r.start + 'T00:00:00');
        var b = new Date((r.end || r.start) + 'T00:00:00');
        for (var d = new Date(a); d < b; d.setDate(d.getDate() + 1)) {
          s[keyOf(d)] = true;
        }
      });
      return s;
    }

    // Une nuit réservée entre a (inclus) et b (exclu) ? Empêche de sélectionner par-dessus une résa.
    function rangeHasBusy(a, b) {
      if (!busySet) return false;
      for (var d = new Date(a); d < b; d.setDate(d.getDate() + 1)) {
        if (busySet[keyOf(d)]) return true;
      }
      return false;
    }

    function renderMonth(base) {
      var y = base.getFullYear(), m = base.getMonth();
      var first = new Date(y, m, 1);
      var startDow = (first.getDay() + 6) % 7; // Lundi = 0
      var days = new Date(y, m + 1, 0).getDate();
      var today = new Date(); today.setHours(0, 0, 0, 0);

      var html = '<div class="cal-month"><div class="cal-mtitle">' + MONTHS[m] + ' ' + y + '</div><div class="cal-grid">';
      DOW.forEach(function (d) { html += '<span class="cal-dow">' + d + '</span>'; });
      for (var i = 0; i < startDow; i++) html += '<span class="cal-cell cal-empty"></span>';
      for (var dd = 1; dd <= days; dd++) {
        var cellDate = new Date(y, m, dd);
        var k = key(y, m, dd);
        var cls = 'cal-cell', attr = '';
        if (cellDate < today) cls += ' cal-past';
        else if (busySet && busySet[k]) cls += ' cal-busy';
        else { cls += ' cal-free'; attr = ' data-d="' + k + '"'; }
        // surbrillance de la sélection
        if (selStart && keyOf(selStart) === k) cls += ' cal-sel cal-sel-edge';
        if (selEnd && keyOf(selEnd) === k) cls += ' cal-sel cal-sel-edge';
        if (selStart && selEnd && cellDate > selStart && cellDate < selEnd) cls += ' cal-sel';
        html += '<span class="' + cls + '"' + attr + '>' + dd + '</span>';
      }
      html += '</div></div>';
      return html;
    }

    function nights() {
      var n = Math.round((selEnd - selStart) / 86400000);
      return n + (n > 1 ? ' nuits' : ' nuit') + ', ' + (n * 425).toLocaleString('fr-FR') + ' €';
    }

    function summaryHtml() {
      if (selStart && selEnd) {
        return '<div class="cal-summary"><div class="cal-sum-txt"><strong>' + frDate(selStart) + '</strong> → <strong>' + frDate(selEnd) + '</strong> · ' + nights() + '</div>' +
          '<button class="btn btn-primary cal-apply" type="button">Demander ces dates</button>' +
          '<button class="cal-clear" type="button">Effacer</button></div>';
      }
      if (selStart) {
        return '<div class="cal-summary"><div class="cal-sum-txt">Arrivée le <strong>' + frDate(selStart) + '</strong> — choisissez la date de départ.</div>' +
          '<button class="cal-clear" type="button">Effacer</button></div>';
      }
      return '<div class="cal-summary cal-summary--empty"><div class="cal-sum-txt">Cliquez sur votre date d’arrivée, puis sur votre date de départ.</div></div>';
    }

    function applyToForm() {
      if (!(selStart && selEnd)) return;
      var field = document.getElementById('cf-dates');
      var txt = 'Du ' + frDate(selStart) + ' au ' + frDate(selEnd);
      if (field) {
        field.value = txt;
        field.dispatchEvent(new Event('input', { bubbles: true }));
      }
      var contact = document.getElementById('contact');
      if (contact) contact.scrollIntoView({ behavior: 'smooth', block: 'start' });
      if (field) setTimeout(function () { field.focus(); }, 600);
    }

    function onPick(k) {
      var d = parseKey(k);
      if (!selStart || selEnd) { selStart = d; selEnd = null; }   // (re)démarre une sélection
      else if (d.getTime() === selStart.getTime()) { return; }     // même jour : ignore
      else if (d < selStart) { selStart = d; }                     // clic avant l'arrivée : redéfinit l'arrivée
      else {
        // d > selStart : tentative de départ. Refuse si une nuit réservée est dans l'intervalle.
        if (rangeHasBusy(selStart, d)) { selStart = d; selEnd = null; }
        else { selEnd = d; }
      }
      render();
    }

    function render() {
      var m2 = new Date(view.getFullYear(), view.getMonth() + 1, 1);
      var body = '<div class="cal-head">' +
        '<button class="cal-nav" data-dir="-1" aria-label="Mois précédent">‹</button>' +
        '<div class="cal-legend">425 € la nuit</div>' +
        '<button class="cal-nav" data-dir="1" aria-label="Mois suivant">›</button>' +
        '</div><div class="cal-months">' + renderMonth(view) + renderMonth(m2) + '</div>';
      if (!busySet) body += '<p class="cal-note">Chargement des disponibilités…</p>';
      else body += summaryHtml() + '<p class="cal-note">Disponibilité à confirmer avec Corentin.</p>';
      calRoot.innerHTML = body;
      calRoot.querySelectorAll('.cal-nav').forEach(function (b) {
        b.addEventListener('click', function () {
          view.setMonth(view.getMonth() + parseInt(b.getAttribute('data-dir'), 10));
          render();
        });
      });
      calRoot.querySelectorAll('.cal-cell[data-d]').forEach(function (c) {
        c.addEventListener('click', function () { onPick(c.getAttribute('data-d')); });
      });
      var apply = calRoot.querySelector('.cal-apply');
      if (apply) apply.addEventListener('click', applyToForm);
      var clear = calRoot.querySelector('.cal-clear');
      if (clear) clear.addEventListener('click', function () { selStart = null; selEnd = null; render(); });
    }

    render();
  }
})();
