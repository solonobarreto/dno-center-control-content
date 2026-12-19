/* HUD FX — animações estilo J.A.R.V.I.S. para ações do usuário (nova classe, conteúdo, equipamento).
   Só observa o DOM e adiciona classes CSS temporárias; não altera nenhuma lógica do app.
   Nada anima durante o carregamento inicial (primeiros 2 s) nem para quem pede menos movimento. */
(function () {
  "use strict";

  /* ---------- Ícones de classe muito escuros (ex.: Dark Avenger) ----------
     O filtro azul do tema (contraste/brilho/sépia) transforma um ícone quase preto numa mancha escura, e o filtro
     anterior (#hud-lift) clareava o disco inteiro e deixava o ícone com "preenchimento azul".
     Agora o ícone escuro é reprocessado UMA vez num canvas: só a arte é re-escalonada (as sombras sobem, os detalhes
     ficam claros) e o resultado volta como a própria imagem do ícone. Depois disso ele recebe exatamente o mesmo
     fundo, anel e filtro dos demais ícones — fica igual aos outros, só que legível.
     Ajuste fino: DARK_FLOOR (piso de brilho da arte, 0–1) e DARK_RANGE (quanto os detalhes clareiam). */
  (function darkIcons() {
    var DARK_FLOOR = 0.25, DARK_RANGE = 0.72, DARK_MEAN = 0.26;
    var done = {};                                   // url original -> Promise<dataURL | null>

    function lum(r, g, b) { return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255; }

    function lift(img) {                             // devolve dataURL com a arte re-escalonada, ou null se o ícone não é escuro
      var w = img.naturalWidth, h = img.naturalHeight;
      var c = document.createElement("canvas"); c.width = w; c.height = h;
      var x = c.getContext("2d", { willReadFrequently: true });
      x.drawImage(img, 0, 0, w, h);
      var id = x.getImageData(0, 0, w, h), d = id.data, hist = new Uint32Array(256), n = 0, sum = 0, i, l;
      for (i = 0; i < d.length; i += 4) {
        if (d[i + 3] < 40) continue;                 // ignora o transparente
        l = lum(d[i], d[i + 1], d[i + 2]); sum += l; n++; hist[Math.min(255, (l * 255) | 0)]++;
      }
      if (n < 20 || sum / n >= DARK_MEAN) return null;
      var lo = 0, hi = 255, acc = 0;
      for (i = 0; i < 256; i++) { acc += hist[i]; if (acc >= n * 0.02) { lo = i; break; } }
      acc = 0;
      for (i = 255; i >= 0; i--) { acc += hist[i]; if (acc >= n * 0.02) { hi = i; break; } }
      lo /= 255; hi /= 255; if (hi - lo < 0.06) hi = lo + 0.06;
      for (i = 0; i < d.length; i += 4) {
        if (d[i + 3] === 0) continue;
        l = lum(d[i], d[i + 1], d[i + 2]);
        var t = Math.max(0, Math.min(1, (l - lo) / (hi - lo)));
        var shift = (DARK_FLOOR + Math.pow(t, 0.8) * DARK_RANGE - l) * 255;   // soma a diferença: mantém o tom, muda só o brilho
        d[i]     = Math.max(0, Math.min(255, d[i] + shift));
        d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + shift));
        d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + shift));
      }
      x.putImageData(id, 0, 0);
      return c.toDataURL("image/png");
    }

    function check(img) {
      try {
        if (!img || img.tagName !== "IMG" || img.hasAttribute("data-cls-icon")) return;
        var src = img.getAttribute("src") || "";
        if (!/classes\//.test(src) || !img.complete || !img.naturalWidth) return;
        var key = img.currentSrc || img.src;
        if (!(key in done)) { try { done[key] = lift(img); } catch (_) { done[key] = null; } }   // file:// bloqueia o canvas
        var url = done[key];
        if (!url) return;
        img.setAttribute("data-orig-src", src);      // o selector CSS passa a usar data-cls-icon (o src agora é um data URL)
        img.setAttribute("data-cls-icon", "1");
        img.setAttribute("data-lifted", "1");
        img.src = url;
      } catch (_) { /* sem canvas: vale só a regra de reserva do Dark Avenger no CSS */ }
    }

    // ícones que NÃO precisam de ajuste também ganham data-cls-icon para os selectors do tema continuarem valendo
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

  /* (de propósito NÃO respeita "reduzir movimento" do sistema: os efeitos de janela foram pedidos e o Windows com animações desligadas os escondia) */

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

  /* ---------- Classe nova: uma "janela" vem da esquerda da tela até a linha, abre e revela a linha + "trava" holográfica ----------
     Só dispara quando a linha nasce de uma ação do usuário (botão Add / Enter no popover de nick);
     importar backup, trocar classe etc. continuam só com o efeito de linha. */
  var FLIGHT = 1150;       // ms: desliza da esquerda (fechada) + gira abrindo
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
    var r = tr.getBoundingClientRect();
    var box = tr.closest && tr.closest(".table-container");
    var vw = window.innerWidth, vh = window.innerHeight;
    // fora da tela, em tabela que ainda está abrindo (medida distorcida) ou com outra janela em voo: só o efeito de linha
    if (flying || !r.width || r.width < 120 || r.bottom < 0 || r.top > vh || r.right < 0 || r.left > vw ||
        (box && box.getAnimations && box.getAnimations().some(function (an) { return an.playState === "running" || an.playState === "pending"; }))) {
      fx(tr, "hud-row-in", 1000);
      setTimeout(function () { lockOn(tr); }, 120);
      return;
    }
    flying = true;
    var wrap = tr.querySelector(".class-cell-wrapper");
    var img = wrap && wrap.querySelector("img");
    var nick = tr.querySelector(".class-nickname");
    var win = el("hud-win");
    win.style.cssText = "width:" + Math.min(r.width, 360) + "px;height:" + r.height + "px;left:" + r.left + "px;top:" + r.top + "px";
    var ic = el("hud-win-icon", win);
    if (img) { var im = document.createElement("img"); im.src = img.getAttribute("data-orig-src") || img.getAttribute("src") || ""; im.alt = ""; ic.appendChild(im); }
    var nk = el("hud-win-nick", win);
    nk.textContent = nick ? nick.innerText.replace(/\s+/g, " ").trim() : "";

    // a linha real só "liga" quando a janela termina de abrir
    var reveal = Math.round(FLIGHT * 0.72);
    tr.style.setProperty("--hud-delay", reveal + "ms");
    fx(tr, "hud-row-in", 1500 + reveal);
    setTimeout(function () { tr.style.removeProperty("--hud-delay"); }, 1600 + reveal);

    var off = r.left + Math.min(r.width, 360) + 60;            // começa totalmente fora, à esquerda
    function tf(x, ry) { return "perspective(1500px) translateX(" + x + "px) rotateY(" + ry + "deg)"; }
    var a = win.animate([
      { transform: tf(-off, 88), opacity: 0, offset: 0,   easing: "cubic-bezier(.2,.75,.25,1)" },
      { transform: tf(-off * .86, 88), opacity: 1, offset: .08, easing: "cubic-bezier(.2,.75,.25,1)" },
      { transform: tf(0, 88), opacity: 1, offset: .42,    easing: "cubic-bezier(.35,0,.15,1)" },
      { transform: tf(0, -5), opacity: 1, offset: .74,    easing: "ease-in-out" },
      { transform: tf(0, 2),  opacity: 1, offset: .86,    easing: "ease-in-out" },
      { transform: tf(0, 0),  opacity: 1, offset: .94 },
      { transform: tf(0, 0),  opacity: 0, offset: 1 }
    ], { duration: FLIGHT, fill: "both" });
    var done = false;
    function arrive() { if (done) return; done = true; flying = false; win.remove(); }
    setTimeout(function () { lockOn(tr); }, Math.round(FLIGHT * 0.78));
    a.onfinish = arrive;
    setTimeout(arrive, FLIGHT + 500);                           // segurança: nunca trava o efeito seguinte
  }


  /* ---------- Fechar uma janela (X, clique fora, Esc): a folha gira fechando e volta para o lado esquerdo ----------
     Os módulos fecham com classList.add("hidden") (display:none, instantâneo). Aqui, ao ver isso, o "hidden" é tirado
     na hora (antes da tela pintar), a animação de fechamento roda e só no fim o "hidden" volta. Se o módulo for
     reaberto no meio do fechamento, o fechamento é cancelado. */
  var CLOSE_MS = 650;
  var BOX_SEL = ".guide-modal, .manual-modal, .leveling-modal, .freedom-modal, .fd-pass-box, .modal";
  function tfc(x, ry) { return "perspective(1500px) translateX(" + x + "vw) rotateY(" + ry + "deg)"; }
  function closeOverlay(ov) {
    if (ov.__hudClosing) return;
    var boxes = Array.prototype.filter.call(ov.querySelectorAll(BOX_SEL), function (b) { return !b.parentElement.closest(BOX_SEL); });
    if (!boxes.length || document.documentElement.classList.contains("is-shooting")) return;
    ov.__hudClosing = true;
    ov.classList.remove("hidden");                       // mantém visível durante a animação
    ov.style.pointerEvents = "none";
    var anims = boxes.map(function (b) {
      b.style.transformOrigin = "0% 50%";
      return b.animate([
        { transform: "none", opacity: 1, filter: "brightness(1)", offset: 0, easing: "cubic-bezier(.4,0,.6,1)" },
        { transform: tfc(0, 88), opacity: 1, filter: "brightness(1.8)", offset: .55, easing: "cubic-bezier(.5,0,.8,.4)" },
        { transform: tfc(-58, 88), opacity: 0, filter: "brightness(2.2)", offset: 1 }
      ], { duration: CLOSE_MS, fill: "forwards" });
    });
    var bg = ov.animate([{ opacity: 1 }, { opacity: 1, offset: .55 }, { opacity: 0 }], { duration: CLOSE_MS, fill: "forwards" });
    function finish() {
      if (!ov.__hudClosing) return;
      ov.__hudClosing = false;
      ov.style.pointerEvents = "";
      anims.forEach(function (a) { a.cancel(); }); bg.cancel();
      boxes.forEach(function (b) { b.style.transformOrigin = ""; });
      ov.classList.add("hidden");
      ov.__hudIgnore = true;                             // essa mutação é nossa: não reiniciar o fechamento
    }
    bg.onfinish = finish;
    setTimeout(finish, CLOSE_MS + 150);
    // reaberto durante o fechamento (a animação de abertura recomeça): cancela o fechamento
    boxes.forEach(function (b) {
      b.addEventListener("animationstart", function once() {
        b.removeEventListener("animationstart", once);
        if (!ov.__hudClosing) return;
        ov.__hudClosing = false; ov.style.pointerEvents = "";
        anims.forEach(function (a) { a.cancel(); }); bg.cancel();
        b.style.transformOrigin = "";
      });
    });
  }
  new MutationObserver(function (list) {
    for (var i = 0; i < list.length; i++) {
      var ov = list[i].target;
      if (!ov.classList || !ov.classList.contains("modal-overlay")) continue;
      var was = /(^|\s)hidden(\s|$)/.test(list[i].oldValue || "");
      var now = ov.classList.contains("hidden");
      if (ov.__hudIgnore) { ov.__hudIgnore = false; continue; }
      if (!was && now && ready) closeOverlay(ov);
    }
  }).observe(document.body, { subtree: true, attributes: true, attributeFilter: ["class"], attributeOldValue: true });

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
