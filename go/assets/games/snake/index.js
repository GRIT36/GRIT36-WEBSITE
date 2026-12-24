// Based on Snake-Game-JS by Sanjay_J (MIT); adapted for a compact touch-friendly embed.
const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");
const scoreEl = document.getElementById("score");
const bestScoreEl = document.getElementById("bestScore");
const statusEl = document.getElementById("status");
const gameHintEl = document.getElementById("gameHint");
const gameOverEl = document.getElementById("gameOver");
const finalScoreEl = document.getElementById("finalScore");
const scoreForm = document.getElementById("scoreForm");
const saveScoreButton = document.getElementById("saveScore");
const leaderboardStatus = document.getElementById("leaderboardStatus");
const leaderboardEl = document.getElementById("leaderboards");
const block = 20;
const cells = canvas.width / block;
const levels = { easy: { label: "Makkelijk", speed: 880 }, medium: { label: "Gemiddeld", speed: 330 }, hard: { label: "Moeilijk", speed: 125 } };
let snake, direction, nextDirection, food, score, running, timer;
let difficulty = "hard", finishedDifficulty = null, requestCounter = 0, pendingRequest = null, leaderboardCache = null;

function randomFood() {
  let next;
  do next = { x: Math.floor(Math.random() * cells), y: Math.floor(Math.random() * cells) };
  while (snake.some(part => part.x === next.x && part.y === next.y));
  return next;
}

function draw() {
  ctx.fillStyle = "#17232d";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "#ff6978";
  ctx.beginPath();
  ctx.arc(food.x * block + block / 2, food.y * block + block / 2, block * .38, 0, Math.PI * 2);
  ctx.fill();
  snake.forEach((part, index) => {
    ctx.fillStyle = index === 0 ? "#9be7a4" : "#56bd83";
    ctx.fillRect(part.x * block + 1, part.y * block + 1, block - 2, block - 2);
  });
}

function endGame() {
  running = false;
  clearInterval(timer);
  finishedDifficulty = difficulty;
  statusEl.textContent = "";
  finalScoreEl.textContent = `${score} punten · ${levels[finishedDifficulty].label}`;
  gameOverEl.hidden = false;
  scoreForm.reset();
  scoreForm.hidden = false;
  saveScoreButton.disabled = false;
  leaderboardStatus.textContent = "Ranglijst laden…";
  requestArcade("load");
}

function step() {
  if (!running) return;
  direction = nextDirection;
  const head = { x: snake[0].x + direction.x, y: snake[0].y + direction.y };
  const ate = head.x === food.x && head.y === food.y;
  const bodyToCheck = ate ? snake : snake.slice(0, -1);
  if (head.x < 0 || head.x >= cells || head.y < 0 || head.y >= cells || bodyToCheck.some(part => part.x === head.x && part.y === head.y)) {
    endGame();
    return;
  }
  snake.unshift(head);
  if (ate) {
    score += 1;
    scoreEl.textContent = score;
    food = randomFood();
  } else snake.pop();
  draw();
}

function setDirection(name) {
  if (!gameOverEl.hidden) return;
  const choices = { left: { x: -1, y: 0 }, right: { x: 1, y: 0 }, up: { x: 0, y: -1 }, down: { x: 0, y: 1 } };
  const chosen = choices[name];
  if (!chosen || (running && chosen.x === -nextDirection.x && chosen.y === -nextDirection.y)) return;
  nextDirection = chosen;
  if (!running) {
    direction = chosen;
    running = true;
    statusEl.textContent = "";
    gameHintEl.textContent = `Niveau: ${levels[difficulty].label} · veel succes!`;
    timer = setInterval(step, levels[difficulty].speed);
  }
}

function setDifficulty(level) {
  if (!levels[level]) return;
  difficulty = level;
  document.querySelectorAll("[data-difficulty]").forEach(button => button.setAttribute("aria-pressed", String(button.dataset.difficulty === level)));
  if (running) start();
  else {
    updateBestScore();
    if (!leaderboardCache) requestArcade("load");
    if (gameOverEl.hidden) gameHintEl.textContent = `Niveau: ${levels[difficulty].label} · kies een richting om te beginnen`;
  }
}

function updateBestScore() {
  const scoreList = leaderboardCache?.[difficulty];
  bestScoreEl.textContent = scoreList?.length ? String(scoreList[0].score) : "—";
}

function start() {
  clearInterval(timer);
  gameOverEl.hidden = true;
  finishedDifficulty = null;
  snake = [{ x: 8, y: 8 }, { x: 7, y: 8 }, { x: 6, y: 8 }];
  direction = { x: 1, y: 0 };
  nextDirection = direction;
  score = 0;
  scoreEl.textContent = "0";
  statusEl.textContent = "";
  gameHintEl.textContent = `Niveau: ${levels[difficulty].label} · kies een richting om te beginnen`;
  running = false;
  food = randomFood();
  draw();
  updateBestScore();
}

function requestArcade(action, payload = {}) {
  if (!window.parent || window.parent === window) {
    leaderboardStatus.textContent = "Ranglijst werkt wanneer Snake in Kievit Go is geopend.";
    return;
  }
  const requestId = `snake-${++requestCounter}`;
  pendingRequest = requestId;
  window.parent.postMessage({ channel: "kievit-arcade", action, game: "snake", difficulty: finishedDifficulty || difficulty, requestId, ...payload }, location.origin);
}

function renderBoards(boards) {
  leaderboardCache = boards || {};
  updateBestScore();
  leaderboardEl.replaceChildren();
  Object.entries(levels).forEach(([level, info]) => {
    const section = document.createElement("section");
    section.className = "arcade-board";
    const title = document.createElement("h3");
    title.textContent = info.label;
    section.appendChild(title);
    const list = document.createElement("ol");
    const scores = boards?.[level] || [];
    if (!scores.length) {
      const empty = document.createElement("li");
      empty.textContent = "Nog geen scores";
      list.appendChild(empty);
    }
    scores.forEach(entry => {
      const item = document.createElement("li");
      const name = document.createElement("strong");
      name.textContent = entry.player_name;
      const date = entry.created_at ? new Date(entry.created_at).toLocaleString("nl-NL", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "";
      item.append(name, document.createTextNode(` · ${entry.score} punten${date ? ` · ${date}` : ""}`));
      list.appendChild(item);
    });
    section.appendChild(list);
    leaderboardEl.appendChild(section);
  });
}

window.addEventListener("message", event => {
  if (event.origin !== location.origin || event.source !== window.parent || event.data?.channel !== "kievit-arcade" || event.data.requestId !== pendingRequest) return;
  const data = event.data;
  pendingRequest = null;
  if (data.status !== "ok") {
    leaderboardStatus.textContent = data.message || "Ranglijst niet beschikbaar. Voer de meegeleverde Supabase SQL-update uit.";
    saveScoreButton.disabled = false;
    scoreForm.hidden = false;
    return;
  }
  renderBoards(data.boards);
  if (data.action === "save") {
    leaderboardStatus.textContent = "Score opgeslagen. Hier staan de hoogste vijf per niveau.";
    saveScoreButton.disabled = false;
    scoreForm.hidden = true;
  } else leaderboardStatus.textContent = "Hoogste vijf scores per niveau";
});

window.addEventListener("keydown", event => {
  if (event.key === "Enter" && !event.repeat && !gameOverEl.hidden && !event.target.closest("button, a, form, input, textarea, select, [contenteditable='true']")) {
    event.preventDefault();
    start();
    return;
  }
  if (document.querySelector("dialog[open]") || event.target.closest("input,textarea,select,[contenteditable]")) return;
  const keys = { ArrowLeft: "left", ArrowRight: "right", ArrowUp: "up", ArrowDown: "down" };
  if (keys[event.key] && gameOverEl.hidden) {
    event.preventDefault();
    setDirection(keys[event.key]);
  }
});
document.querySelectorAll("[data-direction]").forEach(button => {
  button.addEventListener("click", () => setDirection(button.dataset.direction));
  button.addEventListener("pointerdown", event => { event.preventDefault(); setDirection(button.dataset.direction); });
});
document.querySelectorAll("[data-difficulty]").forEach(button => button.addEventListener("click", () => setDifficulty(button.dataset.difficulty)));
document.getElementById("restart").addEventListener("click", start);
scoreForm.addEventListener("submit", event => {
  event.preventDefault();
  if (saveScoreButton.disabled) return;
  const playerName = document.getElementById("playerName").value.trim().replace(/\s+/g, " ");
  if (!playerName || finishedDifficulty === null) return;
  saveScoreButton.disabled = true;
  scoreForm.hidden = true;
  leaderboardStatus.textContent = "Score opslaan…";
  requestArcade("save", { playerName: Array.from(playerName).slice(0, 20).join(""), score });
});
start();
requestArcade("load");
