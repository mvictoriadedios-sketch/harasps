/* Formulario de contacto, links para compartir cada ficha y apertura directa por link. */
(function () {
  var T = function (s) { return window.T ? window.T(s) : s; };

  /* --- formulario de contacto --- */
  (function () {
    var form = document.getElementById('f-contacto'); if (!form) return;
    var err = document.getElementById('cf-err'), ok = document.getElementById('cf-ok'), send = document.getElementById('cf-send');
    form.addEventListener('submit', function (e) {
      e.preventDefault(); err.hidden = true;
      var f = form.elements, msg = '';
      if (f.nombre.value.trim().length < 3) msg = 'Ingresá tu nombre y apellido.';
      else if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(f.email.value.trim())) msg = 'Revisá tu email.';
      else if (f.mensaje.value.trim().length < 3) msg = 'Escribí tu mensaje.';
      if (msg) { err.textContent = msg; err.hidden = false; return; }
      send.disabled = true; send.textContent = 'Enviando…';
      fetch('/.netlify/functions/contacto', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nombre: f.nombre.value.trim(), email: f.email.value.trim(), telefono: f.telefono.value.trim(), mensaje: f.mensaje.value.trim(), web: f.web.value, lang: document.documentElement.lang === 'en' ? 'en' : 'es' })
      }).then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) throw new Error(j.error || 'error'); return j; }); })
        .then(function () { form.hidden = true; ok.hidden = false; form.reset(); })
        .catch(function (x) {
          err.textContent = (x && x.message && x.message !== 'error' && x.message !== 'Failed to fetch') ? x.message : 'No pudimos enviar tu mensaje. Probá de nuevo o escribinos a info.harasps@gmail.com.';
          err.hidden = false; send.disabled = false; send.textContent = 'Enviar mensaje';
        });
    });
  })();

  /* --- compartir cada ficha --- */
  function shareUrl(id) { return new URL('potrillos.html', location.href).href.split('#')[0] + '#' + id; }
  function copy(text, done) {
    function fallback() {
      var ta = document.createElement('textarea'); ta.value = text; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;left:-9999px;top:0';
      document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); } catch (e) {} document.body.removeChild(ta); done();
    }
    try { navigator.clipboard.writeText(text).then(done, fallback); } catch (e) { fallback(); }
  }
  document.querySelectorAll('dialog.ficha').forEach(function (d) {
    var close = d.querySelector('.ficha__close'); if (!close) return;
    var nav = d.querySelector('.ficha__nav');
    if (!nav) { nav = document.createElement('div'); nav.className = 'ficha__nav'; close.parentNode.insertBefore(nav, close); }
    var b = document.createElement('button'); b.type = 'button'; b.setAttribute('data-share', ''); b.textContent = 'Compartir';
    nav.appendChild(b);
    b.addEventListener('click', function () {
      var url = shareUrl(d.id), h = d.querySelector('h3'), title = (h ? h.textContent.replace(/\s+/g, ' ').trim() : 'Haras PS') + ' · Haras PS';
      function flash() { b.textContent = 'Link copiado'; setTimeout(function () { b.textContent = 'Compartir'; }, 2200); }
      if (navigator.share && /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent)) {
        navigator.share({ title: title, url: url }).catch(function (x) { if (!x || x.name !== 'AbortError') copy(url, flash); });
      } else copy(url, flash);
    });
    /* hash de la URL según la ficha abierta */
    new MutationObserver(function () {
      if (d.hasAttribute('open')) { try { history.replaceState(null, '', '#' + d.id); } catch (e) {} }
    }).observe(d, { attributes: true, attributeFilter: ['open'] });
    d.addEventListener('close', function () {
      setTimeout(function () {
        if (!document.querySelector('dialog[open]') && location.hash === '#' + d.id) { try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {} }
      }, 0);
    });
  });

  /* --- abrir una ficha desde un link compartido --- */
  function openFromHash() {
    var id = location.hash.slice(1); if (!/^d-[\w-]+$/.test(id)) return;
    var d = document.getElementById(id);
    if (d && d.tagName === 'DIALOG') { try { d.showModal(); } catch (e) { d.setAttribute('open', ''); } return; }
    if (!/potrillos\.html$/.test(location.pathname) && !/\/potrillos\/?$/.test(location.pathname)) location.replace('potrillos.html' + location.hash);
  }
  openFromHash();
})();
