(function () {
  var panel = document.getElementById("arcadeScoreEntry");
  var finalScore = document.getElementById("arcadeFinalScore");
  var form = document.getElementById("arcadeScoreForm");
  var nameInput = document.getElementById("arcadePlayerName");
  var saveButton = document.getElementById("arcadeSaveScore");
  var status = document.getElementById("arcadeScoreStatus");
  var scoreList = document.getElementById("arcadeScoreList");
  var currentScore = 0;
  var requestNumber = 0;
  var pendingRequest = null;

  function request(action, payload) {
    var requestId = "2048-" + (++requestNumber);
    pendingRequest = requestId;
    window.parent.postMessage(Object.assign({ channel: "kievit-arcade", action: action, game: "2048", requestId: requestId }, payload || {}), location.origin);
  }

  function renderScores(scores) {
    scoreList.replaceChildren();
    if (!scores || !scores.length) {
      var empty = document.createElement("li");
      empty.textContent = "Nog geen scores";
      scoreList.appendChild(empty);
      return;
    }
    scores.forEach(function (entry) {
      var item = document.createElement("li");
      var name = document.createElement("strong");
      name.textContent = entry.player_name;
      var date = entry.created_at ? new Date(entry.created_at).toLocaleString("nl-NL", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "";
      item.append(name, document.createTextNode(" · " + entry.score + " punten" + (Number.isSafeInteger(entry.moves) ? " · " + entry.moves + " stappen · " + (entry.moves ? (entry.score / entry.moves).toFixed(2) : "0") + " per stap" : "") + (date ? " · " + date : "")));
      scoreList.appendChild(item);
    });
  }

  window.addEventListener("message", function (event) {
    if (event.origin !== location.origin || event.source !== window.parent || event.data?.channel !== "kievit-arcade" || event.data.requestId !== pendingRequest) return;
    pendingRequest = null;
    if (event.data.action === "best") return;
    if (event.data.status !== "ok") {
      status.textContent = event.data.message || "Ranglijst niet beschikbaar. Voer de meegeleverde Supabase SQL-update uit.";
      saveButton.disabled = false;
      form.hidden = false;
      return;
    }
    renderScores(event.data.boards?.["2048"]);
    if (event.data.action === "save") {
      status.textContent = "Score opgeslagen · hoogste vijf scores";
      saveButton.disabled = true;
      form.hidden = true;
    } else status.textContent = "Hoogste vijf scores";
  });

  var currentMoves = null;
  window.kievit2048ScoreEnd = function (score, moves) {
    currentMoves = Number.isSafeInteger(moves) ? moves : null;
    currentScore = Number(score) || 0;
    finalScore.textContent = "Jouw score: " + currentScore + (currentMoves === null ? "" : " · " + currentMoves + " stappen · " + (currentMoves ? (currentScore / currentMoves).toFixed(2) : "0") + " per stap");
    panel.hidden = false;
    form.reset();
    form.hidden = false;
    saveButton.disabled = false;
    status.textContent = "Ranglijst laden…";
    request("load");
  };

  window.kievit2048ScoreClear = function () {
    panel.hidden = true;
    pendingRequest = null;
  };

  form.addEventListener("submit", function (event) {
    event.preventDefault();
    if (saveButton.disabled) return;
    var playerName = Array.from(nameInput.value.trim().replace(/\s+/g, " ")).slice(0, 20).join("");
    if (!playerName) return;
    saveButton.disabled = true;
    form.hidden = true;
    status.textContent = "Score opslaan…";
    request("save", { playerName: playerName, score: currentScore, moves: currentMoves });
  });
}());
