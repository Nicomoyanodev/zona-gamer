/* Navidad: decoración de temporada (guirnalda en el encabezado, gorrito en el logo y nieve suave).
   Se activa sola del 1/12 al 6/1 inclusive, con la fecha de Córdoba (GMT-3); fuera de eso no hace nada.
   Para sacarla del todo: borrar navidad.css y navidad.js, sus 2 líneas en index.html y en scripts/sello.js. */
(function () {
  'use strict';

  function hoyEnCordoba() {
    try {
      var partes = new Intl.DateTimeFormat('en-US', {
        timeZone: 'America/Argentina/Buenos_Aires', month: 'numeric', day: 'numeric'
      }).formatToParts(new Date());
      var f = {};
      partes.forEach(function (p) { f[p.type] = parseInt(p.value, 10); });
      if (f.month && f.day) return f;
    } catch (e) { /* navegador sin Intl con zonas: sigue abajo */ }
    var d = new Date(Date.now() - 3 * 3600 * 1000); // Córdoba: GMT-3 fijo, sin horario de verano
    return { month: d.getUTCMonth() + 1, day: d.getUTCDate() };
  }

  var hoy = hoyEnCordoba();
  if (!(hoy.month === 12 || (hoy.month === 1 && hoy.day <= 6))) return;

  var raiz = document.documentElement;
  raiz.classList.add('navidad');

  // Guirnalda de lucecitas en el borde de abajo del encabezado
  var top = document.querySelector('.top');
  if (top) {
    var guirnalda = document.createElement('div');
    guirnalda.className = 'nav-guirnalda';
    guirnalda.setAttribute('aria-hidden', 'true');
    top.appendChild(guirnalda);
  }

  // Gorrito sobre el logo
  var logo = document.querySelector('.top .logo');
  if (logo) {
    var gorro = document.createElement('span');
    gorro.className = 'nav-gorro';
    gorro.setAttribute('aria-hidden', 'true');
    gorro.innerHTML = '<svg viewBox="0 0 32 26" focusable="false">' +
      '<path d="M3 19C5 9 11 3 18 3c6 0 9.5 4 10.5 10l-3 1c-1-4-3-5.5-5-4.5 1.5 3.5 2.5 6.5 3 9.5Z" fill="#d81e1e"/>' +
      '<path d="M18 3c6 0 9.5 4 10.5 10l-3 1c-1-4-3-5.5-5-4.5C19 6 16 4.5 12 5c1.8-1.3 3.8-2 6-2Z" fill="#a50f0f" opacity=".55"/>' +
      '<rect x="1" y="17.5" width="25" height="6.5" rx="3.2" fill="#f5f5f5"/>' +
      '<circle cx="27" cy="15" r="3.3" fill="#fff"/></svg>';
    logo.appendChild(gorro);
  }

  // Nieve: canvas detrás del contenido (z-index -1), pocas partículas, ~30 cuadros por segundo
  var sinMovimiento = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  var lienzo = null, ctx = null, copos = [], ancho = 0, alto = 0, escala = 1;
  var cuadro = 0, ultimo = 0, esperaResize = 0;

  function armarCopos() {
    var cantidad = Math.max(12, Math.min(40, Math.round(ancho / 45)));
    copos = [];
    for (var i = 0; i < cantidad; i++) copos.push(nuevoCopo(true));
  }

  function nuevoCopo(enCualquierAltura) {
    return {
      x: Math.random() * ancho,
      y: enCualquierAltura ? Math.random() * alto : -6,
      r: 0.8 + Math.random() * 1.6,
      v: 18 + Math.random() * 30,          // px por segundo
      fase: Math.random() * Math.PI * 2,
      vaiven: 6 + Math.random() * 14,
      a: 0.35 + Math.random() * 0.45
    };
  }

  function medir() {
    ancho = window.innerWidth;
    alto = window.innerHeight;
    escala = Math.min(window.devicePixelRatio || 1, 1.5);
    lienzo.width = Math.round(ancho * escala);
    lienzo.height = Math.round(alto * escala);
    ctx.setTransform(escala, 0, 0, escala, 0, 0);
    armarCopos();
  }

  function dibujar(t) {
    cuadro = requestAnimationFrame(dibujar);
    if (t - ultimo < 33) return;             // tope ~30 fps para cuidar la batería
    var dt = ultimo ? Math.min((t - ultimo) / 1000, 0.1) : 0;
    ultimo = t;
    ctx.clearRect(0, 0, ancho, alto);
    ctx.fillStyle = '#fff';
    for (var i = 0; i < copos.length; i++) {
      var c = copos[i];
      c.y += c.v * dt;
      c.fase += dt * 0.8;
      if (c.y > alto + 6) { copos[i] = c = nuevoCopo(false); }
      ctx.globalAlpha = c.a;
      ctx.beginPath();
      ctx.arc(c.x + Math.sin(c.fase) * c.vaiven, c.y, c.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function arrancar() {
    if (cuadro || document.hidden) return;
    ultimo = 0;
    cuadro = requestAnimationFrame(dibujar);
  }

  function frenar() {
    if (cuadro) cancelAnimationFrame(cuadro);
    cuadro = 0;
  }

  function alCambiarVisibilidad() { if (document.hidden) frenar(); else arrancar(); }

  function alCambiarTamano() {
    clearTimeout(esperaResize);
    esperaResize = setTimeout(medir, 200);
  }

  function prenderNieve() {
    if (lienzo || (sinMovimiento && sinMovimiento.matches)) return;
    lienzo = document.createElement('canvas');
    lienzo.className = 'nav-nieve';
    lienzo.setAttribute('aria-hidden', 'true');
    ctx = lienzo.getContext('2d');
    if (!ctx) { lienzo = null; return; }
    document.body.appendChild(lienzo);
    medir();
    window.addEventListener('resize', alCambiarTamano, { passive: true });
    document.addEventListener('visibilitychange', alCambiarVisibilidad);
    arrancar();
  }

  function apagarNieve() {
    frenar();
    clearTimeout(esperaResize);
    window.removeEventListener('resize', alCambiarTamano);
    document.removeEventListener('visibilitychange', alCambiarVisibilidad);
    if (lienzo && lienzo.parentNode) lienzo.parentNode.removeChild(lienzo);
    lienzo = ctx = null;
    copos = [];
  }

  if (sinMovimiento) {
    var alCambiarPreferencia = function () { if (sinMovimiento.matches) apagarNieve(); else prenderNieve(); };
    if (sinMovimiento.addEventListener) sinMovimiento.addEventListener('change', alCambiarPreferencia);
    else if (sinMovimiento.addListener) sinMovimiento.addListener(alCambiarPreferencia);
  }

  if (document.body) prenderNieve();
  else document.addEventListener('DOMContentLoaded', prenderNieve);
})();
