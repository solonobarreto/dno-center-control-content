/* HUD FX — animações estilo J.A.R.V.I.S. para ações do usuário (nova classe, conteúdo, equipamento).
   Só observa o DOM e adiciona classes CSS temporárias; não altera nenhuma lógica do app.
   Nada anima durante o carregamento inicial (primeiros 2 s) nem para quem pede menos movimento. */
(function () {
  "use strict";

  /* ---------- Ícones de classe muito escuros (ex.: Dark Avenger) ----------
     O filtro azul do tema usa contraste/brilho que escurecem ainda mais; num ícone que já é quase preto o
     resultado vira uma mancha preta. Aqui medimos a luminosidade média de cada ícone e marcamos os escuros
     com data-dark="1"; o CSS aplica nesses um filtro que levanta as sombras (#hud-lift) antes do tom azul. */
  (function darkIcons() {
    var seen = {};
    function check(img) {
      try {
        if (!img || img.tagName !== "IMG" || !/classes\//.test(img.getAttribute("src") || "")) return;
        if (!img.complete || !img.naturalWidth) return;
        var key = img.currentSrc || img.src;
        if (key in seen) { if (seen[key]) img.setAttribute("data-dark", "1"); return; }
        var c = document.createElement("canvas"); c.width = c.height = 32;
        var x = c.getContext("2d", { willReadFrequently: true });
        x.drawImage(img, 0, 0, 32, 32);
        var d = x.getImageData(0, 0, 32, 32).data, sum = 0, n = 0;
        for (var i = 0; i < d.length; i += 4) {
          if (d[i + 3] < 40) continue;                                   // ignora o transparente
          sum += (0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]) / 255; n++;
        }
        var dark = n > 20 && (sum / n) < 0.26;
        seen[key] = dark;
        if (dark) img.setAttribute("data-dark", "1");
      } catch (_) { /* file:// bloqueia o canvas: nesse caso vale só a regra fixa do Dark Avenger no CSS */ }
    }
    document.addEventListener("load", function (e) { check(e.target); }, true);   // "load" não borbulha: captura
    function scan() { document.querySelectorAll('img[src*="classes/"]').forEach(check); }
    if (document.readyState !== "loading") scan(); else document.addEventListener("DOMContentLoaded", scan);
    new MutationObserver(function (list) {
      for (var i = 0; i < list.length; i++) for (var j = 0; j < list[i].addedNodes.length; j++) {
        var n = list[i].addedNodes[j];
        if (n.nodeType !== 1) continue;
        if (n.tagName === "IMG") check(n); else if (n.querySelectorAll) n.querySelectorAll('img[src*="classes/"]').forEach(check);
      }
    }).observe(document.documentElement, { childList: true, subtree: true });
  })();

  if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  var ready = false;
  setTimeout(function () { ready = true; }, 2000);

  function fx(el, cls, ms) {
    if (!ready || !el || el.nodeType !== 1) return;
    if (document.documentElement.classList.contains("is-shooting")) return;
    el.classList.remove(cls);
    void el.offsetWidth;                       // reinicia a animação se já estava aplicada
    el.classList.add(cls);
    setTimeout(function () { el.classList.remove(cls); }, ms);
  }

  /* ---------- "Mão" do Unova que traz a classe até a tabela + "trava" holográfica no destino ----------
     Só dispara quando a linha nasce de uma ação do usuário (botão Add / Enter no popover de nick);
     importar backup, trocar classe etc. continuam só com o efeito de linha. */
  var HAND_SRC = "img/cursor-unova-point.svg";
  var FLIGHT = 700;        // ms de voo
  var addStamp = 0, addFrom = null, flying = false;

  function markAdd() {
    addStamp = performance.now();
    var pop = document.querySelector(".nick-popover");
    var r = pop ? pop.getBoundingClientRect() : null;
    addFrom = r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null;
  }
  document.addEventListener("click", function (e) {
    if (e.target.closest && e.target.closest("#confirmNickPopover")) markAdd();
  }, true);
  document.addEventListener("keydown", function (e) {
    if (e.key === "Enter" && e.target && e.target.id === "nickPopoverInput") markAdd();
  }, true);

  function el(cls, parent) {
    var d = document.createElement("div");
    d.className = cls;
    (parent || document.body).appendChild(d);
    return d;
  }
  function anim(node, frames, opts, done) {
    var a = node.animate(frames, opts);
    a.onfinish = function () { if (done) done(); node.remove(); };
    return a;
  }

  function ghost(src, withHand) {
    var g = el("hud-summon");
    var ic = el("hud-summon-icon", g);
    if (src) { var im = document.createElement("img"); im.src = src; im.alt = ""; ic.appendChild(im); }
    if (withHand) {
      var h = document.createElement("img");
      h.className = "hud-summon-hand"; h.src = HAND_SRC; h.alt = ""; g.appendChild(h);
    }
    return g;
  }

  /* Chegada: colchetes de HUD "travam" no ícone, um feixe varre a linha inteira, anéis de energia e faíscas */
  function lockOn(tr) {
    var wrap = tr.querySelector(".class-cell-wrapper");
    var w = wrap && wrap.getBoundingClientRect();
    var r = tr.getBoundingClientRect();
    if (!w || !w.width || !r.width) return;
    var cx = w.left + w.width / 2, cy = w.top + w.height / 2, pad = 9;

    var lock = el("hud-lock");
    lock.style.cssText = "left:" + (w.left - pad) + "px;top:" + (w.top - pad) + "px;width:" + (w.width + pad * 2) + "px;height:" + (w.height + pad * 2) + "px";
    anim(lock, [
      { transform: "scale(3.2) rotate(-35deg)", opacity: 0, offset: 0 },
      { transform: "scale(1) rotate(0deg)", opacity: 1, offset: .38 },
      { transform: "scale(1)", opacity: 1, offset: .78 },
      { transform: "scale(1.18)", opacity: 0, offset: 1 }
    ], { duration: 1100, easing: "cubic-bezier(.2,.8,.2,1)", fill: "both" });

    var scan = el("hud-scan");
    scan.style.cssText = "left:0;top:" + r.top + "px;height:" + r.height + "px";
    anim(scan, [
      { transform: "translateX(" + (r.left - 140) + "px)", opacity: 0 },
      { transform: "translateX(" + (r.left + r.width * .12) + "px)", opacity: 1, offset: .15 },
      { transform: "translateX(" + (r.right) + "px)", opacity: .9, offset: .9 },
      { transform: "translateX(" + (r.right + 20) + "px)", opacity: 0 }
    ], { duration: 820, easing: "cubic-bezier(.45,.05,.25,1)", fill: "both" });

    [0, 140].forEach(function (delay, i) {
      var rp = el("hud-ripple");
      rp.style.left = cx + "px"; rp.style.top = cy + "px";
      anim(rp, [
        { transform: "scale(.3)", opacity: .95 },
        { transform: "scale(" + (i ? 3.4 : 2.4) + ")", opacity: 0 }
      ], { duration: 620, delay: delay, easing: "ease-out", fill: "both" });
    });

    for (var k = 0; k < 16; k++) {
      var pt = el("hud-particle" + (k % 4 === 0 ? " gold" : ""));
      pt.style.left = cx + "px"; pt.style.top = cy + "px";
      var ang = (Math.PI * 2 * k) / 16 + Math.random() * .35, dist = 34 + Math.random() * 46;
      anim(pt, [
        { transform: "translate(-50%,-50%) translate(0,0) scale(1)", opacity: 1 },
        { transform: "translate(-50%,-50%) translate(" + Math.cos(ang) * dist + "px," + Math.sin(ang) * dist + "px) scale(.2)", opacity: 0 }
      ], { duration: 520 + Math.random() * 380, easing: "cubic-bezier(.1,.7,.3,1)", fill: "both" });
    }
  }

  function summon(tr) {
    var wrap = tr.querySelector(".class-cell-wrapper");
    var rect = wrap && wrap.getBoundingClientRect();
    var vw = window.innerWidth, vh = window.innerHeight;
    if (flying || !rect || rect.width === 0 || rect.bottom < 0 || rect.top > vh || rect.right < 0 || rect.left > vw) {
      fx(tr, "hud-row-in", 1000);
      setTimeout(function () { lockOn(tr); }, 120);
      return;
    }
    flying = true;
    var img = wrap.querySelector("img");
    var src = img ? img.currentSrc || img.src : "";
    var tx = rect.left + rect.width / 2, ty = rect.top + rect.height / 2;
    var btn = document.getElementById("addClassBtn");
    var br = btn && btn.getBoundingClientRect();
    var from = addFrom || (br ? { x: br.left + br.width / 2, y: br.top + br.height / 2 } : { x: tx - 120, y: ty - 120 });
    var mx = (from.x + tx) / 2 + (from.y < ty ? 60 : -60), my = Math.min(from.y, ty) - 70;   // arco

    // a linha só "liga" quando a mão chega
    tr.style.setProperty("--hud-delay", (FLIGHT - 80) + "ms");
    fx(tr, "hud-row-in", 1400 + FLIGHT);
    setTimeout(function () { tr.style.removeProperty("--hud-delay"); }, 1500 + FLIGHT);

    function tf(x, y, s) { return "translate(" + x + "px," + y + "px) scale(" + s + ")"; }
    var frames = [
      { transform: tf(from.x, from.y, .3), opacity: 0, offset: 0 },
      { transform: tf(from.x, from.y - 8, 1), opacity: 1, offset: .18 },
      { transform: tf(mx, my, 1.15), opacity: 1, offset: .55 },
      { transform: tf(tx, ty, 1), opacity: 1, offset: .88 },
      { transform: tf(tx, ty, .75), opacity: 0, offset: 1 }
    ];
    var made = [];
    [[true, 0, 1], [false, 45, .45], [false, 90, .25]].forEach(function (c) {
      var g = ghost(src, c[0]);
      g.style.opacity = c[2];
      var a = g.animate(frames, { duration: FLIGHT, delay: c[1], easing: "cubic-bezier(.4,0,.2,1)", fill: "both" });
      made.push([g, a]);
    });
    var lockDone = false;
    function arrive() { if (lockDone) return; lockDone = true; lockOn(tr); }
    made[0][1].onfinish = arrive;
    made[made.length - 1][1].onfinish = function () {
      made.forEach(function (m) { m[0].remove(); });
      flying = false;
      arrive();
    };
    setTimeout(function () { flying = false; }, FLIGHT + 400);   // segurança: nunca trava o efeito seguinte
  }

  new MutationObserver(function (list) {
    if (!ready) return;
    for (var i = 0; i < list.length; i++) {
      var m = list[i];
      if (m.type === "childList") {
        for (var j = 0; j < m.addedNodes.length; j++) {
          var n = m.addedNodes[j];
          if (n.nodeType !== 1) continue;
          if (n.tagName === "TR") {
            if (addStamp && performance.now() - addStamp < 900) { addStamp = 0; summon(n); }
            else fx(n, "hud-row-in", 1000);
          }
          else if (n.classList.contains("content-chip") || n.classList.contains("event-chip")) fx(n, "hud-chip-in", 650);
        }
      } else if (m.type === "attributes") {
        var t = m.target, old = m.oldValue || "";
        if (t.classList.contains("gear-bubble") && /(^|\s)hidden(\s|$)/.test(old) && !t.classList.contains("hidden")) fx(t, "hud-bubble-in", 700);
        else if ((t.classList.contains("content-chip") || t.classList.contains("event-chip")) &&
                 !/(^|\s)done(\s|$)/.test(old) && t.classList.contains("done")) fx(t, "hud-done-pulse", 900);
      }
    }
  }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["class"], attributeOldValue: true });
})();
