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
  const zones = [
    { name: "Speed", ability: "speed", x: 92, y: 92, color: "#598cff", icon: "»" },
    { name: "Shield", ability: "shield", x: WIDTH - 92, y: 92, color: "#40ddff", icon: "◆" },
    { name: "Jump", ability: "jump", x: 92, y: HEIGHT - 92, color: "#42ef98", icon: "↑" },
    { name: "Energy", ability: "energy", x: WIDTH - 92, y: HEIGHT - 92, color: "#ffb648", icon: "⚡" }
  ];

  const state = {
    screen: "start",
    level: 1,
    zone: null,
    visitedZones: new Set(),
    challengeStage: "visit",
    challengeTarget: { x: WIDTH / 2, y: HEIGHT / 2, radius: 30 },
    shieldActive: 0,
    speedActive: 0,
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
    vy: 0,
    ability: null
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

  function enterZone(zone) {
    if (!zone || state.zone === zone.ability) return;
    state.zone = zone.ability;
    player.ability = zone.ability;
    state.visitedZones.add(zone.ability);
    showToast(`${zone.name.toUpperCase()} ZONE · ${zone.ability.toUpperCase()} READY`);
  }

  function activateAbility() {
    if (!player.ability) {
      showToast("ENTER A ZONE TO ACTIVATE AN ABILITY");
      return;
    }
    if (player.ability === "shield") {
      state.shieldActive = 4;
      showToast("SHIELD ACTIVE · 4 SEC");
    } else if (player.ability === "speed") {
      state.speedActive = 5;
      showToast("SPEED BOOST · 5 SEC");
    } else {
      showToast(`${player.ability.toUpperCase()} ACTIVATED`);
    }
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
    state.challengeStage = "visit";
    state.visitedZones.clear();
    state.shieldActive = 0;
    state.speedActive = 0;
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
    state.shieldActive = Math.max(0, state.shieldActive - dt);
    state.speedActive = Math.max(0, state.speedActive - dt);
    if (state.screen !== "playing" || state.paused) return;

    const left = keys.has("ArrowLeft") || keys.has("KeyA");
    const right = keys.has("ArrowRight") || keys.has("KeyD");
    const up = keys.has("ArrowUp") || keys.has("KeyW");
    const down = keys.has("ArrowDown") || keys.has("KeyS");
    const dx = (right ? 1 : 0) - (left ? 1 : 0);
    const dy = (down ? 1 : 0) - (up ? 1 : 0);
    const length = Math.hypot(dx, dy) || 1;
    const activeSpeed = player.speed * (state.speedActive > 0 ? 1.45 : 1);
    const targetVx = (dx / length) * activeSpeed;
    const targetVy = (dy / length) * activeSpeed;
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

    const currentZone = zones.find((zone) => Math.hypot(player.x - zone.x, player.y - zone.y) < 72);
    if (currentZone) enterZone(currentZone);
    else if (state.zone) {
      state.zone = null;
      player.ability = null;
    }

    updateChallenge(dt);
  }

  function updateChallenge(dt) {
    if (state.challengeStage === "visit" && state.visitedZones.size === 4) {
      state.challengeStage = "speedTarget";
      showToast("SPEED TUTORIAL · REACH THE TARGET");
    }

    if (state.challengeStage === "speedTarget") {
      const target = state.challengeTarget;
      if (Math.hypot(player.x - target.x, player.y - target.y) < target.radius) {
        state.challengeStage = "shieldStrip";
        showToast("SHIELD TUTORIAL · CROSS THE HAZARD STRIP");
      }
    }

    if (state.challengeStage === "shieldStrip") {
      const inStrip = player.y > 285 && player.y < 355;
      if (inStrip && state.shieldActive <= 0) {
        showToast("ACTIVATE SHIELD BEFORE CROSSING");
      }
      if (inStrip && state.shieldActive > 0 && player.x > 760) {
        state.challengeStage = "complete";
        showToast("SPEED + SHIELD TUTORIAL COMPLETE");
      }
    }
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

    function drawZones() {
      zones.forEach((zone) => {
        const active = state.zone === zone.ability;
        ctx.save();
        ctx.translate(zone.x, zone.y);
        ctx.strokeStyle = zone.color;
        ctx.fillStyle = `${zone.color}18`;
        ctx.lineWidth = active ? 4 : 2;
        ctx.shadowColor = zone.color;
        ctx.shadowBlur = active ? 26 : 10;
        ctx.beginPath();
        ctx.arc(0, 0, active ? 64 : 58, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.shadowBlur = 0;
        ctx.fillStyle = zone.color;
        ctx.font = "900 25px system-ui";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(zone.icon, 0, -7);
        ctx.font = "800 11px system-ui";
        ctx.fillText(zone.name.toUpperCase(), 0, 24);
        ctx.restore();
      });
    }

    function drawChallenge() {
      if (state.challengeStage === "speedTarget") {
        const target = state.challengeTarget;
        ctx.save();
        ctx.translate(target.x, target.y);
        ctx.strokeStyle = "#598cff";
        ctx.lineWidth = 3;
        ctx.shadowColor = "#598cff";
        ctx.shadowBlur = 18;
        ctx.beginPath();
        ctx.arc(0, 0, target.radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = "#598cff";
        ctx.beginPath();
        ctx.arc(0, 0, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      if (state.challengeStage === "shieldStrip") {
        ctx.save();
        ctx.fillStyle = "#ff4f6428";
        ctx.strokeStyle = "#ff4f64";
        ctx.lineWidth = 2;
        ctx.fillRect(180, 285, 600, 70);
        ctx.strokeRect(180, 285, 600, 70);
        ctx.fillStyle = "#ff4f64";
        ctx.font = "900 12px system-ui";
        ctx.textAlign = "center";
        ctx.fillText("HAZARD STRIP · SHIELD REQUIRED", WIDTH / 2, 326);
        ctx.restore();
      }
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
    drawZones();
    drawChallenge();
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
    if (event.code === "Space" && !event.repeat) activateAbility();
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
  abilityButton.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    activateAbility();
  });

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
