/** Kopiert Text. Manche In-App-Browser sperren die Zwischenablage, dann hilft der ältere Weg über ein Textfeld. `false`: beides ging nicht. */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return copyWithField(text);
  }
}

function copyWithField(text: string): boolean {
  const field = document.createElement("textarea");
  field.value = text;
  // Ohne readonly klappt am iPhone die Tastatur auf, unter 16 px Schrift zoomt die Seite
  field.readOnly = true;
  field.style.cssText = "position:fixed;top:0;left:0;opacity:0;font-size:16px";
  document.body.appendChild(field);
  try {
    field.select();
    field.setSelectionRange(0, text.length);
    return document.execCommand("copy");
  } catch {
    return false;
  } finally {
    field.remove();
  }
}
