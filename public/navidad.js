/* Navidad: decoración de temporada (guirnalda en el encabezado, gorrito en el logo, luces de fondo y nieve suave).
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

  // Gorrito sobre el logo (la posición la da navidad.css)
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

  /* Fondo: un solo canvas detrás del contenido (z-index -1) con luces desenfocadas (bokeh) que brillan suave
     y nieve liviana. Tope ~30 cuadros por segundo, se pausa con la pestaña oculta.
     Con movimiento reducido: solo las luces, quietas, sin nieve y sin animación. */
  var sinMovimiento = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  var lienzo = null, ctx = null, copos = [], luces = [], sprites = [];
  var ancho = 0, alto = 0, escala = 1, cuadro = 0, ultimo = 0, reloj = 0, esperaResize = 0;

  function quieto() { return !!(sinMovimiento && sinMovimiento.matches); }

  function coloresDeMarca() {
    var txt = getComputedStyle(raiz).getPropertyValue('--nav-bokeh') || '';
    var lista = txt.split('|').map(function (s) { return s.trim(); }).filter(function (s) { return /^\d+\s*,\s*\d+\s*,\s*\d+$/.test(s); });
    return lista.length ? lista : ['255,255,255'];
  }

  // Cada color se dibuja una sola vez en un canvas chico y después se copia escalado (barato en celulares)
  function armarSprites() {
    sprites = coloresDeMarca().map(function (rgb) {
      var c = document.createElement('canvas');
      c.width = c.height = 128;
      var g = c.getContext('2d');
      var grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
      grad.addColorStop(0, 'rgba(' + rgb + ',1)');
      grad.addColorStop(0.55, 'rgba(' + rgb + ',.8)');
      grad.addColorStop(0.82, 'rgba(' + rgb + ',.3)');
      grad.addColorStop(1, 'rgba(' + rgb + ',0)');
      g.fillStyle = grad;
      g.fillRect(0, 0, 128, 128);
      return c;
    });
  }

  function armarLuces() {
    var chico = ancho < 700;
    var cantidad = Math.max(5, Math.min(11, Math.round(ancho / 170)));
    luces = [];
    for (var i = 0; i < cantidad; i++) {
      luces.push({
        x: (i + 0.2 + Math.random() * 0.6) / cantidad * ancho,   // repartidas a lo ancho
        y: Math.random() * alto,
        r: chico ? 22 + Math.random() * 26 : 34 + Math.random() * 50,
        s: sprites[i % sprites.length],
        a: 0.14 + Math.random() * 0.12,                           // muy tenues: no bajan la legibilidad
        fase: Math.random() * Math.PI * 2,
        vel: 0.6 + Math.random() * 0.7
      });
    }
  }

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

  function pintar(dt) {
    var animado = !quieto();
    ctx.clearRect(0, 0, ancho, alto);
    for (var i = 0; i < luces.length; i++) {
      var l = luces[i];
      var brillo = animado ? 0.6 + 0.4 * Math.sin(reloj * l.vel + l.fase) : 0.85;
      ctx.globalAlpha = l.a * brillo;
      ctx.drawImage(l.s, l.x - l.r, l.y - l.r, l.r * 2, l.r * 2);
    }
    if (animado) {
      ctx.fillStyle = '#fff';
      for (var j = 0; j < copos.length; j++) {
        var c = copos[j];
        c.y += c.v * dt;
        c.fase += dt * 0.8;
        if (c.y > alto + 6) { copos[j] = c = nuevoCopo(false); }
        ctx.globalAlpha = c.a;
        ctx.beginPath();
        ctx.arc(c.x + Math.sin(c.fase) * c.vaiven, c.y, c.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }

  function medir() {
    ancho = window.innerWidth;
    alto = window.innerHeight;
    escala = Math.min(window.devicePixelRatio || 1, 1.5);
    lienzo.width = Math.round(ancho * escala);
    lienzo.height = Math.round(alto * escala);
    ctx.setTransform(escala, 0, 0, escala, 0, 0);
    armarLuces();
    armarCopos();
    if (quieto()) pintar(0);
  }

  function cuadroNuevo(t) {
    cuadro = requestAnimationFrame(cuadroNuevo);
    if (t - ultimo < 33) return;             // tope ~30 fps para cuidar la batería
    var dt = ultimo ? Math.min((t - ultimo) / 1000, 0.1) : 0;
    ultimo = t;
    reloj += dt;
    pintar(dt);
  }

  function arrancar() {
    if (!lienzo || cuadro || document.hidden || quieto()) return;
    ultimo = 0;
    cuadro = requestAnimationFrame(cuadroNuevo);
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

  function alCambiarPreferencia() {
    frenar();
    if (quieto()) pintar(0); else arrancar();
  }

  function prender() {
    if (lienzo) return;
    lienzo = document.createElement('canvas');
    lienzo.className = 'nav-fondo';
    lienzo.setAttribute('aria-hidden', 'true');
    ctx = lienzo.getContext('2d');
    if (!ctx) { lienzo = null; return; }
    document.body.appendChild(lienzo);
    armarSprites();
    medir();
    window.addEventListener('resize', alCambiarTamano, { passive: true });
    document.addEventListener('visibilitychange', alCambiarVisibilidad);
    if (sinMovimiento) {
      if (sinMovimiento.addEventListener) sinMovimiento.addEventListener('change', alCambiarPreferencia);
      else if (sinMovimiento.addListener) sinMovimiento.addListener(alCambiarPreferencia);
    }
    if (quieto()) pintar(0); else arrancar();
  }

  // Para apagar todo sin recargar (por ejemplo desde la consola): window.navidadApagar()
  window.navidadApagar = function () {
    frenar();
    clearTimeout(esperaResize);
    window.removeEventListener('resize', alCambiarTamano);
    document.removeEventListener('visibilitychange', alCambiarVisibilidad);
    if (sinMovimiento) {
      if (sinMovimiento.removeEventListener) sinMovimiento.removeEventListener('change', alCambiarPreferencia);
      else if (sinMovimiento.removeListener) sinMovimiento.removeListener(alCambiarPreferencia);
    }
    Array.prototype.forEach.call(document.querySelectorAll('.nav-fondo, .nav-guirnalda, .nav-gorro'), function (n) { n.parentNode.removeChild(n); });
    raiz.classList.remove('navidad');
    lienzo = ctx = null;
    copos = []; luces = []; sprites = [];
  };

  if (document.body) prender();
  else document.addEventListener('DOMContentLoaded', prender);
})();
