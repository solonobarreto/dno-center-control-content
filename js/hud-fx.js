/* HUD FX — animações estilo J.A.R.V.I.S. para ações do usuário (nova classe, conteúdo, equipamento).
   Só observa o DOM e adiciona classes CSS temporárias; não altera nenhuma lógica do app.
   Nada anima durante o carregamento inicial (primeiros 2 s) nem para quem pede menos movimento. */
(function () {
  "use strict";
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

  /* ---------- "Mão" que traz a classe até a tabela ----------
     Só dispara quando a linha nasce de uma ação do usuário (botão Add / Enter no popover de nick);
     importar backup, trocar classe etc. continuam só com o efeito de linha. */
  var HAND = "M9 11.24V7.5C9 6.12 10.12 5 11.5 5S14 6.12 14 7.5v3.74c1.21-.81 2-2.18 2-3.74C16 5.01 13.99 3 11.5 3S7 5.01 7 7.5c0 1.56.79 2.93 2 3.74zm9.84 4.63l-4.54-2.26c-.17-.07-.35-.11-.54-.11H13v-6c0-.83-.67-1.5-1.5-1.5S10 6.67 10 7.5v10.74l-3.43-.72c-.08-.01-.15-.03-.24-.03-.31 0-.59.13-.79.33l-.79.8 4.94 4.94c.27.27.65.44 1.06.44h6.79c.75 0 1.33-.55 1.44-1.28l.75-5.27c.01-.07.02-.14.02-.2 0-.62-.38-1.16-.91-1.38z";
  var FLIGHT = 800;        // ms de voo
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

  function ghost(src, withHand) {
    var g = document.createElement("div");
    g.className = "hud-summon";
    var ic = document.createElement("div");
    ic.className = "hud-summon-icon";
    if (src) { var im = document.createElement("img"); im.src = src; im.alt = ""; ic.appendChild(im); }
    g.appendChild(ic);
    if (withHand) {
      g.insertAdjacentHTML("beforeend", '<svg class="hud-summon-hand" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="' + HAND + '"/></svg>');
    }
    document.body.appendChild(g);
    return g;
  }

  function summon(tr) {
    var wrap = tr.querySelector(".class-cell-wrapper");
    var rect = wrap && wrap.getBoundingClientRect();
    var vw = window.innerWidth, vh = window.innerHeight;
    if (flying || !rect || rect.width === 0 || rect.bottom < 0 || rect.top > vh || rect.right < 0 || rect.left > vw) {
      fx(tr, "hud-row-in", 1000); return;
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
    fx(tr, "hud-row-in", 1000 + FLIGHT);
    setTimeout(function () { tr.style.removeProperty("--hud-delay"); }, 1100 + FLIGHT);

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
    var last = made[made.length - 1][1];
    // mão "clica": pequeno pulso no destino
    made[0][1].onfinish = function () {
      var rp = document.createElement("div");
      rp.className = "hud-ripple";
      document.body.appendChild(rp);
      var ra = rp.animate([
        { transform: "translate(" + tx + "px," + ty + "px) scale(.3)", opacity: .95 },
        { transform: "translate(" + tx + "px," + ty + "px) scale(2)", opacity: 0 }
      ], { duration: 520, easing: "ease-out", fill: "both" });
      ra.onfinish = function () { rp.remove(); };
    };
    last.onfinish = function () {
      made.forEach(function (m) { m[0].remove(); });
      flying = false;
    };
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
