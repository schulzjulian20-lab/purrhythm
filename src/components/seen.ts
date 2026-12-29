/**
 * Diagramme bauen sich erst auf, wenn sie ins Bild kommen; sonst liefe die Animation ungesehen unter dem Rand.
 * Ref-Funktion für die Karte: setzt einmalig `data-seen`, das CSS hält die Animationen bis dahin an (`.seen`).
 * Im Zweifel (alter Browser, reduzierte Bewegung) ist die Karte sofort fertig, nie leer.
 */
export function whenSeen(el: HTMLElement | null) {
  if (!el) return;
  if (typeof IntersectionObserver === "undefined" || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
    el.dataset.seen = "";
    return;
  }
  const io = new IntersectionObserver(
    (entries) => {
      // Hohe Karten auf niedrigen Bildschirmen erreichen nie 30 %: dann zählt der gefüllte Bildschirm
      const visible = entries.some((e) => e.isIntersecting && (e.intersectionRatio >= 0.3 || e.intersectionRect.height >= (e.rootBounds?.height ?? window.innerHeight) * 0.4));
      if (!visible) return;
      el.dataset.seen = "";
      io.disconnect();
    },
    { threshold: [0, 0.1, 0.2, 0.3, 0.5], rootMargin: "0px 0px -90px" },
  );
  io.observe(el);
  return () => io.disconnect();
}
