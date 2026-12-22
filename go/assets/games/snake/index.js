// Based on Snake-Game-JS by Sanjay_J (MIT); adapted for a compact touch-friendly embed.
const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");
const scoreEl = document.getElementById("score");
const statusEl = document.getElementById("status");
const block = 20;
const cells = canvas.width / block;
let snake, direction, nextDirection, food, score, running, timer;

function randomFood() {
  let next;
  do {
    next = { x: Math.floor(Math.random() * cells), y: Math.floor(Math.random() * cells) };
  } while (snake.some(part => part.x === next.x && part.y === next.y));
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
  statusEl.textContent = "Game over · druk op opnieuw starten";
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
  const choices = { left: { x: -1, y: 0 }, right: { x: 1, y: 0 }, up: { x: 0, y: -1 }, down: { x: 0, y: 1 } };
  const chosen = choices[name];
  if (!chosen || (chosen.x === -nextDirection.x && chosen.y === -nextDirection.y)) return;
  nextDirection = chosen;
}

function start() {
  clearInterval(timer);
  snake = [{ x: 8, y: 8 }, { x: 7, y: 8 }, { x: 6, y: 8 }];
  direction = { x: 1, y: 0 };
  nextDirection = direction;
  score = 0;
  scoreEl.textContent = "0";
  statusEl.textContent = "";
  running = true;
  food = randomFood();
  draw();
  timer = setInterval(step, 125);
}

window.addEventListener("keydown", event => {
  const keys = { ArrowLeft: "left", ArrowRight: "right", ArrowUp: "up", ArrowDown: "down" };
  if (keys[event.key]) {
    event.preventDefault();
    setDirection(keys[event.key]);
  }
});
document.querySelectorAll("[data-direction]").forEach(button => {
  button.addEventListener("click", () => setDirection(button.dataset.direction));
  button.addEventListener("pointerdown", event => { event.preventDefault(); setDirection(button.dataset.direction); });
});
document.getElementById("restart").addEventListener("click", start);
start();
