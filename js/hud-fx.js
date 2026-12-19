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

  new MutationObserver(function (list) {
    if (!ready) return;
    for (var i = 0; i < list.length; i++) {
      var m = list[i];
      if (m.type === "childList") {
        for (var j = 0; j < m.addedNodes.length; j++) {
          var n = m.addedNodes[j];
          if (n.nodeType !== 1) continue;
          if (n.tagName === "TR") fx(n, "hud-row-in", 1000);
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
