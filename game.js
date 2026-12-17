(() => {
  "use strict";

  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");
  const overlay = document.getElementById("screenOverlay");
  const overlayEyebrow = document.getElementById("overlayEyebrow");
  const overlayTitle = document.getElementById("overlayTitle");
  const overlayText = document.getElementById("overlayText");
  const startButton = document.getElementById("startButton");
  const pauseButton = document.getElementById("pauseButton");
  const restartButton = document.getElementById("restartButton");
  const soundButton = document.getElementById("soundButton");
  const abilityButton = document.getElementById("abilityButton");
  const toast = document.getElementById("toast");

  const WIDTH = 960;
  const HEIGHT = 640;
  const keys = new Set();

  const state = {
    screen: "start",
    level: 1,
    paused: false,
    sound: true,
    lastTime: performance.now(),
    elapsed: 0,
    toastTimer: 0
  };

  const player = {
    x: WIDTH / 2,
    y: HEIGHT / 2,
    radius: 14,
    speed: 230,
    acceleration: 900,
    friction: 0.82,
    vx: 0,
    vy: 0
  };

  function resizeCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = WIDTH * dpr;
    canvas.height = HEIGHT * dpr;
    canvas.style.aspectRatio = `${WIDTH} / ${HEIGHT}`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function showToast(message) {
    toast.textContent = message;
    toast.classList.add("show");
    state.toastTimer = 1.8;
  }

  function showScreen(eyebrow, title, text, buttonText) {
    overlayEyebrow.textContent = eyebrow;
    overlayTitle.textContent = title;
    overlayText.textContent = text;
    startButton.textContent = buttonText;
    overlay.classList.remove("hidden");
  }

  function hideScreen() {
    overlay.classList.add("hidden");
  }

  function startGame() {
    state.screen = "playing";
    state.paused = false;
    state.elapsed = 0;
    player.x = WIDTH / 2;
    player.y = HEIGHT / 2;
    hideScreen();
  }

  function togglePause() {
    if (state.screen !== "playing") return;
    state.paused = !state.paused;
    if (state.paused) {
      showScreen("GAME PAUSED", "PAUSED", "Your run is frozen. Resume when ready.", "RESUME");
    } else {
      hideScreen();
    }
  }

  function restart() {
    if (state.screen === "start") return;
    startGame();
    showToast("LEVEL RESTARTED");
  }

  function update(dt) {
    state.elapsed += dt;
    if (state.toastTimer > 0) {
      state.toastTimer -= dt;
      if (state.toastTimer <= 0) toast.classList.remove("show");
    }
    if (state.screen !== "playing" || state.paused) return;

    const left = keys.has("ArrowLeft") || keys.has("KeyA");
    const right = keys.has("ArrowRight") || keys.has("KeyD");
    const up = keys.has("ArrowUp") || keys.has("KeyW");
    const down = keys.has("ArrowDown") || keys.has("KeyS");
    const dx = (right ? 1 : 0) - (left ? 1 : 0);
    const dy = (down ? 1 : 0) - (up ? 1 : 0);
    const length = Math.hypot(dx, dy) || 1;
    const targetVx = (dx / length) * player.speed;
    const targetVy = (dy / length) * player.speed;
    const response = 1 - Math.pow(player.friction, dt * 60);
    player.vx += (targetVx - player.vx) * response;
    player.vy += (targetVy - player.vy) * response;

    if (dx === 0 && dy === 0) {
      player.vx *= Math.pow(player.friction, dt * 60);
      player.vy *= Math.pow(player.friction, dt * 60);
    }

    player.x += player.vx * dt;
    player.y += player.vy * dt;
    player.x = Math.max(player.radius, Math.min(WIDTH - player.radius, player.x));
    player.y = Math.max(player.radius, Math.min(HEIGHT - player.radius, player.y));
  }

  function drawBackground() {
    const gradient = ctx.createRadialGradient(WIDTH / 2, HEIGHT / 2, 20, WIDTH / 2, HEIGHT / 2, 620);
    gradient.addColorStop(0, "#10283f");
    gradient.addColorStop(1, "#050b13");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    ctx.strokeStyle = "#17314b";
    ctx.lineWidth = 1;
    for (let x = 0; x <= WIDTH; x += 40) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, HEIGHT);
      ctx.stroke();
    }
    for (let y = 0; y <= HEIGHT; y += 40) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(WIDTH, y);
      ctx.stroke();
    }
  }

  function drawPlayer() {
    ctx.save();
    ctx.translate(player.x, player.y);
    ctx.fillStyle = "#eef7ff";
    ctx.shadowColor = "#40ddff";
    ctx.shadowBlur = 18;
    ctx.beginPath();
    ctx.arc(0, 0, player.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = "#07111f";
    ctx.beginPath();
    ctx.arc(0, 0, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function render() {
    ctx.clearRect(0, 0, WIDTH, HEIGHT);
    drawBackground();
    drawPlayer();
  }

  function loop(now) {
    const dt = Math.min((now - state.lastTime) / 1000, 0.05);
    state.lastTime = now;
    update(dt);
    render();
    requestAnimationFrame(loop);
  }

  function setKey(code, pressed) {
    if (pressed) keys.add(code);
    else keys.delete(code);
  }

  window.addEventListener("keydown", (event) => {
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(event.code)) {
      event.preventDefault();
    }
    if (event.code === "KeyP" && !event.repeat) togglePause();
    setKey(event.code, true);
  });

  window.addEventListener("keyup", (event) => setKey(event.code, false));
  window.addEventListener("blur", () => keys.clear());

  startButton.addEventListener("click", () => {
    if (state.paused) {
      togglePause();
    } else {
      startGame();
    }
  });
  pauseButton.addEventListener("click", togglePause);
  restartButton.addEventListener("click", restart);
  soundButton.addEventListener("click", () => {
    state.sound = !state.sound;
    soundButton.textContent = state.sound ? "♪" : "×";
    showToast(state.sound ? "SOUND ON" : "SOUND OFF");
  });
  abilityButton.addEventListener("click", () => setKey("Space", true));
  abilityButton.addEventListener("pointerup", () => setKey("Space", false));

  document.querySelectorAll("[data-key]").forEach((button) => {
    const code = button.dataset.key;
    button.addEventListener("pointerdown", (event) => {
      event.preventDefault();
      setKey(code, true);
    });
    button.addEventListener("pointerup", () => setKey(code, false));
    button.addEventListener("pointercancel", () => setKey(code, false));
  });

  resizeCanvas();
  window.addEventListener("resize", resizeCanvas);
  showScreen("LEVEL 1 · 90 SEC", "ZONE TRAINING", "Visit every ability zone, complete its tutorial, and prove you can combine every power.", "ENTER ARENA");
  requestAnimationFrame(loop);
})();
