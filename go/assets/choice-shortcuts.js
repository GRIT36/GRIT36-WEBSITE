// Use the order shown on screen for keyboard shortcuts, including shuffled choices.
document.addEventListener("keydown", event => {
  if (event.defaultPrevented || event.isComposing || event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) return;
  if (event.target?.closest?.('input,textarea,select,[contenteditable],[role="dialog"]') || state.modal || state.session?.answered || state.session?.finished) return;
  if (historyIndex !== null || !["study", "geography", "science"].includes(state.view)) return;
  if (state.view === "study" && state.mode !== "mc") return;
  const selector = state.view === "study" ? "[data-opt]" : state.view === "geography" ? "[data-geo-option]" : "[data-naut-option]";
  const options = [...document.querySelectorAll(selector)].filter(button => !button.disabled);
  if (!options.length) return;
  const digit = /^Numpad[1-4]$/.test(event.code) ? event.code.slice(-1) : event.key;
  let index = -1;
  if (/^[1-4]$/.test(digit)) {
    if (event.repeat) { event.preventDefault(); return; }
    index = Number(digit) - 1;
  } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
    const focused = options.indexOf(document.activeElement);
    const selected = options.findIndex(button => button.getAttribute("aria-pressed") === "true");
    const current = focused >= 0 ? focused : selected;
    index = current < 0 ? (event.key === "ArrowDown" ? 0 : options.length - 1) : (current + (event.key === "ArrowDown" ? 1 : -1) + options.length) % options.length;
  }
  if (index < 0 || index >= options.length) return;
  event.preventDefault();
  const button = options[index];
  const alreadySelected = button.getAttribute("aria-pressed") === "true";
  // Arrows move the selection in single-choice questions. In multiple-choice
  // questions they move focus; number keys toggle the corresponding choice.
  const multiple = (state.view === "geography" && geoRound?.questions[geoRound.index]?.type === "multi") ||
    (state.view === "science" && nautRound?.questions[nautRound.index]?.type === "multi");
  if (!(multiple && (event.key === "ArrowDown" || event.key === "ArrowUp")) && (!alreadySelected || multiple)) button.click();
  document.querySelectorAll(selector)[index]?.focus({ preventScroll: true });
}, true);
