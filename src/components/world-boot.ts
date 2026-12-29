import { ACCENT_BG, DEFAULT_ACCENT, type Accent } from "@/lib/accent";

/**
 * Welt (Tag/Nacht) und Farbwelt ohne Aufblitzen: Die UI spiegelt `theme_mode`, `day_start`, `night_start`
 * und die Farbwelt in localStorage. Das Inline-Script im <head> liest den Spiegel synchron und setzt `data-theme` und `data-accent`
 * am <html>, bevor der Browser das erste Bild malt. Ohne Spiegel entscheidet die Uhrzeit (07:00 / 20:00).
 */

export const WORLD_KEY = "cycle:world";

export const WORLD_BOOT_SCRIPT = `(function(){try{var p={m:"auto",d:"07:00",n:"20:00"};var s=localStorage.getItem("${WORLD_KEY}");if(s){var j=JSON.parse(s);if(j&&typeof j==="object"){p.m=j.m||p.m;p.d=j.d||p.d;p.n=j.n||p.n;p.a=j.a}}var B=${JSON.stringify(ACCENT_BG)};var a=Object.prototype.hasOwnProperty.call(B,p.a)?p.a:"${DEFAULT_ACCENT}";var w;if(p.m==="light")w="day";else if(p.m==="dark")w="night";else{var f=function(x){var a=String(x).split(":");return(+a[0]||0)*60+(+a[1]||0)};var t=new Date();t=t.getHours()*60+t.getMinutes();var d=f(p.d),n=f(p.n);w=d===n?"day":d<n?(t>=d&&t<n?"day":"night"):(t>=d||t<n?"day":"night")}var r=document.documentElement;r.setAttribute("data-theme",w);r.setAttribute("data-accent",a);r.style.backgroundColor=B[a][w];r.style.colorScheme=w==="day"?"light":"dark"}catch(e){}})();`;

export function rememberWorldPrefs(mode: string, dayStart: string, nightStart: string, accent: Accent) {
  try {
    localStorage.setItem(WORLD_KEY, JSON.stringify({ m: mode, d: dayStart, n: nightStart, a: accent }));
  } catch {
    /* privater Modus o. Ä. — dann entscheidet beim nächsten Start die Uhrzeit */
  }
}

export function applyWorldToDocument(world: "day" | "night", accent: Accent) {
  const r = document.documentElement;
  if (r.getAttribute("data-theme") !== world) r.setAttribute("data-theme", world);
  r.setAttribute("data-accent", accent);
  r.style.backgroundColor = ACCENT_BG[accent][world];
  r.style.colorScheme = world === "day" ? "light" : "dark";
  const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (meta) meta.content = ACCENT_BG[accent][world];
}
