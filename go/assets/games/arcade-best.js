(function () {
  const button = document.getElementById("arcadeBest");
  const dialog = document.getElementById("arcadeBestDialog");
  if (!button || !dialog) return;
  const status = dialog.querySelector("[data-best-status]");
  const list = dialog.querySelector("[data-best-list]");
  const game = location.pathname.includes("/snake/") ? "snake" : "2048";
  let requestId = null, counter = 0;
  button.addEventListener("click", () => {
    dialog.showModal();
    list.replaceChildren();
    status.textContent = "Ranglijst laden…";
    const difficulty = game === "snake" ? document.querySelector("[data-difficulty][aria-pressed='true']")?.dataset.difficulty : null;
    if (window.parent === window) { status.textContent = "Open dit spel via Kievit Go voor de gedeelde ranglijst."; return; }
    requestId = "best-" + (++counter);
    window.parent.postMessage({channel:"kievit-arcade", action:"load", game, difficulty, requestId}, location.origin);
  });
  dialog.querySelector("[data-close-best]").addEventListener("click", () => dialog.close());
  window.addEventListener("message", event => {
    const data = event.data;
    if (event.origin !== location.origin || event.source !== window.parent || data?.channel !== "kievit-arcade" || !requestId || data.requestId !== requestId) return;
    requestId = null;
    if (data.status !== "ok") { status.textContent = data.message || "Ranglijst niet beschikbaar."; return; }
    const difficulty = document.querySelector("[data-difficulty][aria-pressed='true']")?.dataset.difficulty;
    const rows = data.boards?.[game === "snake" ? difficulty : "2048"] || [];
    status.textContent = rows.length ? "Hoogste vijf scores" : "Nog geen scores";
    list.replaceChildren();
    rows.forEach(row => {
      const item = document.createElement("li");
      const date = row.created_at ? new Date(row.created_at).toLocaleDateString("nl-NL") : "";
      const stats = game === "2048" && Number.isSafeInteger(row.moves) ? " · " + row.moves + " stappen · " + (row.moves ? (row.score / row.moves).toFixed(2) : "0") + " per stap" : "";
      item.textContent = row.player_name + " · " + row.score + " punten" + stats + (date ? " · " + date : "");
      list.appendChild(item);
    });
  });
}());
