const COLS = 9;
const ROWS = 12;
const board = document.getElementById("game-board");
const laneMarkers = document.getElementById("lane-markers");
const overlay = document.getElementById("overlay");
const overlayTitle = document.getElementById("overlay-title");
const overlayMessage = document.getElementById("overlay-message");
const startButton = document.getElementById("start-button");
const scoreEl = document.getElementById("score");
const bestScoreEl = document.getElementById("best-score");
const skinButtons = document.querySelectorAll("[data-skin]");

const skins = {
  chicken: {
    name: "chicken",
    image: "images/ChatGPT Image Apr 8, 2026, 08_57_06 AM.png"
  },
  duck: {
    name: "duck",
    image: "images/ChatGPT Image Apr 8, 2026, 09_28_09 AM.png"
  },
  pigeon: {
    name: "pigeon",
    image: "images/ChatGPT Image Apr 8, 2026, 09_34_47 AM.png"
  },
  chick: {
    name: "chick",
    image: "images/ChatGPT Image Apr 8, 2026, 09_51_59 AM.png"
  }
};

const laneSequence = [
  "grass",
  "road",
  "road",
  "safe",
  "water",
  "water",
  "safe",
  "road",
  "road",
  "water",
  "road",
  "grass"
];

const laneConfigs = {
  road: [
    { speed: 100, length: 1.35, gap: 1.55, color: "car" },
    { speed: -140, length: 1.95, gap: 1.8, color: "truck" },
    { speed: 150, length: 1.15, gap: 1.45, color: "car" },
    { speed: -110, length: 1.5, gap: 1.7, color: "car" }
  ],
  water: [
    { speed: 70, length: 2.1, gap: 2.2 },
    { speed: -80, length: 1.8, gap: 1.9 },
    { speed: 95, length: 2.4, gap: 2.5 }
  ]
};

const state = {
  player: { row: ROWS - 1, col: Math.floor(COLS / 2) },
  entities: [],
  cells: [],
  running: false,
  lastTime: 0,
  score: 0,
  bestScore: Number(localStorage.getItem("crossy-best") || 0),
  skin: localStorage.getItem("crossy-skin") || "chicken"
};

bestScoreEl.textContent = state.bestScore;

const entityLayer = document.createElement("div");
entityLayer.className = "entity-layer";

const playerEl = document.createElement("div");
playerEl.className = "entity player";
const playerAvatar = document.createElement("img");
playerAvatar.className = "player-avatar";
playerEl.appendChild(playerAvatar);
entityLayer.appendChild(playerEl);

function setSkin(skinKey) {
  const skin = skins[skinKey] ? skinKey : "chicken";
  state.skin = skin;
  playerAvatar.src = skins[skin].image;
  playerAvatar.alt = `Player ${skins[skin].name}`;
  localStorage.setItem("crossy-skin", skin);

  skinButtons.forEach((button) => {
    button.classList.toggle("active", button.dataset.skin === skin);
  });
}

function setupBoard() {
  board.style.gridTemplateColumns = `repeat(${COLS}, minmax(0, 1fr))`;
  board.style.gridTemplateRows = `repeat(${ROWS}, minmax(0, 1fr))`;
  board.style.aspectRatio = `${COLS} / ${ROWS}`;

  laneMarkers.innerHTML = "";
  board.innerHTML = "";
  state.cells.length = 0;

  for (let row = 0; row < ROWS; row += 1) {
    const laneType = laneSequence[row];
    const marker = document.createElement("div");
    marker.className = "lane-marker";
    marker.style.top = `${(row / ROWS) * 100}%`;
    laneMarkers.appendChild(marker);

    for (let col = 0; col < COLS; col += 1) {
      const cell = document.createElement("div");
      cell.className = `cell ${laneType}`;
      board.appendChild(cell);
      state.cells.push(cell);
    }
  }

  board.appendChild(entityLayer);
}

function createEntity(type, laneIndex, xCells, config) {
  const el = document.createElement("div");
  el.className = `entity ${type} ${config.color || ""}`.trim();
  entityLayer.appendChild(el);

  return {
    type,
    laneIndex,
    x: xCells,
    widthCells: config.length,
    speed: config.speed,
    el
  };
}

function getCellWidth() {
  return board.clientWidth / COLS || 0;
}

function getCellHeight() {
  return board.clientHeight / ROWS || 0;
}

function seedEntities() {
  state.entities.forEach((entity) => entity.el.remove());
  state.entities = [];

  let roadConfigIndex = 0;
  let waterConfigIndex = 0;

  laneSequence.forEach((laneType, laneIndex) => {
    if (laneType === "road") {
      const config = laneConfigs.road[roadConfigIndex % laneConfigs.road.length];
      const spacing = (config.length + config.gap) * getCellWidth();
      for (let i = -1; i < 3; i += 1) {
        const startX = i * spacing + (roadConfigIndex % 2 === 0 ? 0 : spacing / 2);
        state.entities.push(createEntity("car", laneIndex, startX, config));
      }
      roadConfigIndex += 1;
    }

    if (laneType === "water") {
      const config = laneConfigs.water[waterConfigIndex % laneConfigs.water.length];
      const spacing = (config.length + config.gap) * getCellWidth();
      for (let i = -1; i < 3; i += 1) {
        const startX = i * spacing + (waterConfigIndex % 2 === 0 ? spacing * 0.2 : spacing * 0.55);
        state.entities.push(createEntity("log", laneIndex, startX, config));
      }
      waterConfigIndex += 1;
    }
  });
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function laneCenterY(row) {
  return ((row + 0.5) / ROWS) * board.clientHeight;
}

function colCenterX(col) {
  return ((col + 0.5) / COLS) * board.clientWidth;
}

function renderPlayer() {
  playerEl.style.left = `${colCenterX(state.player.col)}px`;
  playerEl.style.top = `${laneCenterY(state.player.row)}px`;
}

function renderEntities() {
  const cellWidth = getCellWidth();
  state.entities.forEach((entity) => {
    entity.el.style.width = `${entity.widthCells * cellWidth}px`;
    entity.el.style.left = `${entity.x}px`;
    entity.el.style.top = `${laneCenterY(entity.laneIndex)}px`;
  });
}

function resetPlayer() {
  state.player.row = ROWS - 1;
  state.player.col = Math.floor(COLS / 2);
  state.score = 0;
  updateScore();
  renderPlayer();
}

function updateScore() {
  scoreEl.textContent = state.score;
  if (state.score > state.bestScore) {
    state.bestScore = state.score;
    bestScoreEl.textContent = state.bestScore;
    localStorage.setItem("crossy-best", String(state.bestScore));
  }
}

function showOverlay(title, message, buttonText) {
  overlayTitle.textContent = title;
  overlayMessage.textContent = message;
  startButton.textContent = buttonText;
  overlay.classList.remove("hidden");
}

function hideOverlay() {
  overlay.classList.add("hidden");
}

function loseRound(reason) {
  state.running = false;
  showOverlay("Round Over", reason, "Try Again");
}

function movePlayer(direction) {
  if (!state.running) {
    return;
  }

  const previousRow = state.player.row;

  if (direction === "up") {
    state.player.row = clamp(state.player.row - 1, 0, ROWS - 1);
  } else if (direction === "down") {
    state.player.row = clamp(state.player.row + 1, 0, ROWS - 1);
  } else if (direction === "left") {
    state.player.col = clamp(state.player.col - 1, 0, COLS - 1);
  } else if (direction === "right") {
    state.player.col = clamp(state.player.col + 1, 0, COLS - 1);
  }

  if (state.player.row < previousRow) {
    state.score += 1;
    updateScore();
  }

  playerEl.classList.remove("bump");
  void playerEl.offsetWidth;
  playerEl.classList.add("bump");
  renderPlayer();
}

function updateEntities(delta) {
  const width = board.clientWidth;

  state.entities.forEach((entity) => {
    entity.x += entity.speed * delta;
    const entityWidth = entity.widthCells * getCellWidth();

    if (entity.speed > 0 && entity.x - entityWidth / 2 > width + 60) {
      entity.x = -entityWidth / 2 - getCellWidth() * 2;
    }

    if (entity.speed < 0 && entity.x + entityWidth / 2 < -60) {
      entity.x = width + entityWidth / 2 + getCellWidth() * 2;
    }
  });
}

function overlaps(entity, playerX, laneY) {
  const cellWidth = getCellWidth();
  const cellHeight = getCellHeight();
  const entityWidth = entity.widthCells * cellWidth;
  const entityLeft = entity.x - entityWidth / 2;
  const entityRight = entity.x + entityWidth / 2;
  const playerHalf = (cellWidth * 0.68) / 2;
  const playerTop = laneY - cellHeight * 0.3;
  const playerBottom = laneY + cellHeight * 0.3;
  const entityTop = laneCenterY(entity.laneIndex) - cellHeight * 0.32;
  const entityBottom = laneCenterY(entity.laneIndex) + cellHeight * 0.32;

  return playerX + playerHalf > entityLeft &&
    playerX - playerHalf < entityRight &&
    playerBottom > entityTop &&
    playerTop < entityBottom;
}

function handleCollisions(delta) {
  const laneType = laneSequence[state.player.row];
  const playerX = colCenterX(state.player.col);
  const laneY = laneCenterY(state.player.row);

  if (laneType === "road") {
    const hit = state.entities.some((entity) =>
      entity.type === "car" &&
      entity.laneIndex === state.player.row &&
      overlaps(entity, playerX, laneY)
    );

    if (hit) {
      loseRound("You got hit by traffic. Try another run!");
    }
    return;
  }

  if (laneType === "water") {
    const supportingLog = state.entities.find((entity) =>
      entity.type === "log" &&
      entity.laneIndex === state.player.row &&
      overlaps(entity, playerX, laneY)
    );

    if (!supportingLog) {
      loseRound("You fell into the water. Catch a log next time.");
      return;
    }

    const movementInCells = (supportingLog.speed * delta) / (board.clientWidth / COLS);
    state.player.col = clamp(state.player.col + movementInCells, 0, COLS - 1);
    renderPlayer();

    if (state.player.col === 0 || state.player.col === COLS - 1) {
      const boundaryX = colCenterX(state.player.col);
      if (!overlaps(supportingLog, boundaryX, laneY)) {
        loseRound("The log pushed you out of the river.");
      }
    }
  }
}

function checkWin() {
  if (state.player.row === 0) {
    state.running = false;
    showOverlay("You Made It!", `You crossed every lane and scored ${state.score} points.`, "Play Again");
  }
}

function frame(time) {
  if (!state.running) {
    return;
  }

  if (!state.lastTime) {
    state.lastTime = time;
  }

  const delta = Math.min((time - state.lastTime) / 1000, 0.03);
  state.lastTime = time;

  updateEntities(delta);
  renderEntities();
  handleCollisions(delta);
  checkWin();

  if (state.running) {
    requestAnimationFrame(frame);
  }
}

function startGame() {
  resetPlayer();
  seedEntities();
  renderEntities();
  hideOverlay();
  state.lastTime = 0;
  state.running = true;
  requestAnimationFrame(frame);
}

function resizeBoard() {
  seedEntities();
  renderPlayer();
  renderEntities();
}

window.addEventListener("resize", resizeBoard);

document.addEventListener("keydown", (event) => {
  const key = event.key.toLowerCase();
  const directions = {
    arrowup: "up",
    w: "up",
    arrowdown: "down",
    s: "down",
    arrowleft: "left",
    a: "left",
    arrowright: "right",
    d: "right"
  };

  if (directions[key]) {
    event.preventDefault();
    movePlayer(directions[key]);
  }
});

document.querySelectorAll("[data-move]").forEach((button) => {
  button.addEventListener("click", () => movePlayer(button.dataset.move));
});

skinButtons.forEach((button) => {
  button.addEventListener("click", () => setSkin(button.dataset.skin));
});

startButton.addEventListener("click", startGame);

setSkin(state.skin);
setupBoard();
resetPlayer();
seedEntities();
renderEntities();
showOverlay("Start Game", "Press Start and help your bird cross the whole course.", "Start");
