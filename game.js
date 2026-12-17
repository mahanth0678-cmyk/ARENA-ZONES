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

  const levelTimes = { 1: 90, 2: 120, 3: 135, 4: 150, 5: 180 };
  const levelNames = {
    1: "ZONE TRAINING",
    2: "HAZARD SURVIVAL",
    3: "LASER GRID",
    4: "SHIFTING ARENA",
    5: "CORE OVERLOAD"
  };

  const state = {
    screen: "start",
    level: 1,
    nextLevel: 1,
    unlockedLevel: 1,
    paused: false,
    sound: true,
    elapsed: 0,
    lastTime: performance.now(),
    toastTimer: 0,
    score: 0,
    timeLeft: 90,
    health: 100,
    energy: 100,
    shieldCharge: 100,
    damageCooldown: 0,
    zone: null,
    visitedZones: new Set(),
    level1Stage: "visit",
    challengeTarget: { x: WIDTH / 2, y: HEIGHT / 2, radius: 30 },
    jumpTimer: 0,
    jumpCount: 0,
    destroyedBlocks: 0,
    finalAbilityIndex: 0,
    finalSequence: ["speed", "shield", "jump", "energy"],
    shieldActive: 0,
    speedActive: 0,
    shieldHeat: 0,
    shieldOverheated: false,
    shieldCoolTimer: 0,
    level2Stage: "dodge",
    dodgeCount: 0,
    dodgeTimer: 0,
    dodgeHit: false,
    toughDestroyed: 0,
    waveIndex: 0,
    waveMode: "waiting",
    waveTimer: 8,
    waveWarning: 0,
    waveActive: 0,
    level2FinalTimer: 20,
    closedTimer: 6,
    closedActive: false,
    closedDuration: 0,
    laserWarningTimer: 2,
    laserWarning: true,
    laserActive: false,
    laserPhase: 0,
    nodesDestroyed: 0,
    level3Stage: "nodes",
    level3FinalTimer: 15,
    zoneSwapTimer: 12,
    zoneSwapPreview: false,
    zoneSwapIndex: 0,
    zonePreviewPositions: [],
    rotatingPhase: 0,
    fallingTimer: 3,
    fallingIndex: 0,
    lockedZone: null,
    lockoutTimer: 7,
    level4Stage: "collect",
    orbsCollected: 0,
    level4FinalTimer: 25,
    level5Stage: "barriers",
    barriersDestroyed: 0,
    coreHealth: 100,
    level5Countdown: 180,
    levelScores: [0, 0, 0, 0, 0],
    coreAttackIndex: 0,
    coreAttackType: "speed",
    coreAttackMode: "waiting",
    coreAttackTimer: 6,
    coreAttackWarning: 0,
    coreAttackActive: 0,
    coreCountered: false,
    coreStage: 1,
    coreAttackSecondary: null,
    audioContext: null
  };

  const player = {
    x: WIDTH / 2,
    y: HEIGHT / 2,
    radius: 14,
    speed: 230,
    friction: 0.82,
    vx: 0,
    vy: 0,
    ability: null
  };

  const blocks = [
    { x: 300, y: 300, size: 36, alive: true },
    { x: 480, y: 180, size: 36, alive: true },
    { x: 680, y: 460, size: 36, alive: true }
  ];

  const movingBlocks = [
    { axis: "x", base: 180, position: 180, range: 150, speed: 1.4, y: 170, size: 38, phase: 0 },
    { axis: "y", base: 470, position: 470, range: 130, speed: 1.1, x: 720, size: 38, phase: Math.PI / 2 },
    { axis: "x", base: 540, position: 540, range: 110, speed: 1.7, y: 520, size: 34, phase: Math.PI }
  ];

  const toughBlocks = [
    { x: 250, y: 250, size: 42, health: 2, alive: true },
    { x: 380, y: 430, size: 42, health: 2, alive: true },
    { x: 560, y: 200, size: 42, health: 2, alive: true },
    { x: 690, y: 390, size: 42, health: 2, alive: true },
    { x: 820, y: 250, size: 42, health: 2, alive: true }
  ];

  const closedAreas = [
    { x: 150, y: 220, w: 220, h: 145 },
    { x: 590, y: 350, w: 220, h: 145 }
  ];

  const lasers = [
    { x: 240, y: 170, orientation: "vertical", length: 300, phase: 0, section: 0, disabled: false },
    { x: 480, y: 420, orientation: "horizontal", length: 330, phase: Math.PI / 2, section: 1, disabled: false },
    { x: 720, y: 180, orientation: "vertical", length: 280, phase: Math.PI, section: 2, disabled: false }
  ];

  const powerNodes = [
    { x: 180, y: 470, size: 34, health: 2, alive: true, section: 0 },
    { x: 480, y: 120, size: 34, health: 2, alive: true, section: 1 },
    { x: 790, y: 480, size: 34, health: 2, alive: true, section: 2 }
  ];

  const fallingObjects = [
    { x: 180, y: 250, fallTime: 0, active: false },
    { x: 760, y: 250, fallTime: 0, active: false },
    { x: 280, y: 480, fallTime: 0, active: false },
    { x: 680, y: 500, fallTime: 0, active: false }
  ];

  const energyOrbs = [
    { x: 180, y: 180, active: true },
    { x: 480, y: 180, active: true },
    { x: 780, y: 180, active: true },
    { x: 180, y: 320, active: true },
    { x: 780, y: 320, active: true },
    { x: 180, y: 520, active: true },
    { x: 480, y: 520, active: true },
    { x: 780, y: 520, active: true }
  ];

  const core = { x: WIDTH / 2, y: HEIGHT / 2, radius: 54, health: 100 };
  const coreBarriers = [
    { x: 420, y: 250, w: 120, h: 28, health: 2, alive: true },
    { x: 420, y: 362, w: 120, h: 28, health: 2, alive: true },
    { x: 390, y: 280, w: 28, h: 82, health: 2, alive: true },
    { x: 542, y: 280, w: 28, h: 82, health: 2, alive: true }
  ];

  const particles = [];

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

  function playTone(frequency, duration = 0.08) {
    if (!state.sound) return;
    try {
      if (!state.audioContext) {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        if (!AudioContext) return;
        state.audioContext = new AudioContext();
      }
      const oscillator = state.audioContext.createOscillator();
      const gain = state.audioContext.createGain();
      oscillator.frequency.value = frequency;
      oscillator.type = "sine";
      gain.gain.setValueAtTime(0.08, state.audioContext.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, state.audioContext.currentTime + duration);
      oscillator.connect(gain);
      gain.connect(state.audioContext.destination);
      oscillator.start();
      oscillator.stop(state.audioContext.currentTime + duration);
    } catch (error) {
      console.warn("Audio unavailable", error);
    }
  }

  function spawnParticles(x, y, color, count = 12) {
    for (let index = 0; index < count; index += 1) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 40 + Math.random() * 90;
      particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 0.5 + Math.random() * 0.4,
        color
      });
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

  function resetLevelState(level) {
    state.level = level;
    state.screen = "playing";
    state.paused = false;
    state.elapsed = 0;
    state.score = 0;
    state.timeLeft = levelTimes[level] || 90;
    state.health = 100;
    state.energy = 100;
    state.shieldCharge = 100;
    state.damageCooldown = 0;
    state.zone = null;
    state.visitedZones.clear();
    state.level1Stage = "visit";
    state.jumpTimer = 0;
    state.jumpCount = 0;
    state.destroyedBlocks = 0;
    state.finalAbilityIndex = 0;
    state.shieldActive = 0;
    state.speedActive = 0;
    state.shieldHeat = 0;
    state.shieldOverheated = false;
    state.shieldCoolTimer = 0;
    state.level2Stage = "dodge";
    state.dodgeCount = 0;
    state.dodgeTimer = 0;
    state.dodgeHit = false;
    state.toughDestroyed = 0;
    state.waveIndex = 0;
    state.waveMode = "waiting";
    state.waveTimer = 8;
    state.waveWarning = 0;
    state.waveActive = 0;
    state.level2FinalTimer = 20;
    state.closedTimer = 6;
    state.closedActive = false;
    state.closedDuration = 0;
    state.laserWarningTimer = 2;
    state.laserWarning = true;
    state.laserActive = false;
    state.laserPhase = 0;
    state.nodesDestroyed = 0;
    state.level3Stage = "nodes";
    state.level3FinalTimer = 15;
    state.zoneSwapTimer = 12;
    state.zoneSwapPreview = false;
    state.zoneSwapIndex = 0;
    state.zonePreviewPositions = [];
    state.rotatingPhase = 0;
    state.fallingTimer = 3;
    state.fallingIndex = 0;
    state.lockedZone = null;
    state.lockoutTimer = 7;
    state.level4Stage = "collect";
    state.orbsCollected = 0;
    state.level4FinalTimer = 25;
    state.level5Stage = "barriers";
    state.barriersDestroyed = 0;
    state.coreHealth = 100;
    state.level5Countdown = 180;
    state.coreAttackIndex = 0;
    state.coreAttackType = "speed";
    state.coreAttackMode = "waiting";
    state.coreAttackTimer = 6;
    state.coreAttackWarning = 0;
    state.coreAttackActive = 0;
    state.coreCountered = false;
    state.coreStage = 1;
    state.coreAttackSecondary = null;
    core.health = 100;
    coreBarriers.forEach((barrier) => {
      barrier.alive = true;
      barrier.health = 2;
    });
    energyOrbs.forEach((orb) => { orb.active = true; });
    fallingObjects.forEach((object) => {
      object.active = false;
      object.fallTime = 0;
    });
    zones[0].x = 92;
    zones[0].y = 92;
    zones[1].x = WIDTH - 92;
    zones[1].y = 92;
    zones[2].x = 92;
    zones[2].y = HEIGHT - 92;
    zones[3].x = WIDTH - 92;
    zones[3].y = HEIGHT - 92;
    lasers.forEach((laser) => { laser.disabled = false; });
    powerNodes.forEach((node) => {
      node.alive = true;
      node.health = 2;
    });
    blocks.forEach((block) => { block.alive = true; });
    toughBlocks.forEach((block) => {
      block.alive = true;
      block.health = 2;
    });
    movingBlocks.forEach((block, index) => {
      block.phase = index * Math.PI / 2;
      block.position = block.base;
    });
    player.x = WIDTH / 2;
    player.y = HEIGHT / 2;
    player.vx = 0;
    player.vy = 0;
    player.ability = null;
    hideScreen();
  }

  function startLevel(level) {
    if (level > state.unlockedLevel) {
      showToast(`LEVEL ${level} IS LOCKED`);
      return;
    }
    resetLevelState(level);
  }

  function startGame() {
    startLevel(state.level);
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
    startLevel(state.level);
    showToast("LEVEL RESTARTED");
  }

  function enterZone(zone) {
    if (!zone || state.zone === zone.ability) return;
    if (state.lockedZone === zone.ability) {
      showToast(`${zone.name.toUpperCase()} ZONE LOCKED`);
      return;
    }
    state.zone = zone.ability;
    player.ability = zone.ability;
    state.visitedZones.add(zone.ability);
    spawnParticles(zone.x, zone.y, zone.color);
    playTone(420 + zones.indexOf(zone) * 70);
    showToast(`${zone.name.toUpperCase()} ZONE · ${zone.ability.toUpperCase()} READY`);
  }

  function useEnergy(amount) {
    if (state.energy < amount) {
      showToast("NOT ENOUGH ENERGY");
      return false;
    }
    state.energy -= amount;
    return true;
  }

  function activateAbility() {
    if (!player.ability) {
      showToast("ENTER A ZONE TO ACTIVATE AN ABILITY");
      return;
    }
    playTone(620, 0.12);

    if (state.level === 1 && state.level1Stage === "final") {
      const expected = state.finalSequence[state.finalAbilityIndex];
      if (player.ability === expected) {
        state.finalAbilityIndex += 1;
        showToast(`FINAL COMBO · ${state.finalAbilityIndex}/4`);
        if (state.finalAbilityIndex === state.finalSequence.length) completeLevel();
      } else {
        showToast(`FINAL COMBO · ACTIVATE ${expected.toUpperCase()}`);
      }
      return;
    }

    if (player.ability === "shield") {
      if (state.shieldOverheated) {
        showToast("SHIELD OVERHEATED · LEAVE ZONE TO COOL");
        return;
      }
      if (!useEnergy(25)) return;
      state.shieldActive = 4;
      state.shieldCharge = Math.max(0, state.shieldCharge - 25);
      showToast("SHIELD ACTIVE · 4 SEC");
    } else if (player.ability === "speed") {
      if (!useEnergy(20)) return;
      state.speedActive = 5;
      showToast("SPEED BOOST · 5 SEC");
    } else if (player.ability === "jump") {
      if (!useEnergy(15) || state.jumpTimer > 0) return;
      state.jumpTimer = 0.65;
      state.jumpCount += 1;
      showToast(`JUMP ${state.jumpCount}/3`);
      if (state.level === 1 && state.level1Stage === "jump" && state.jumpCount >= 3) {
        state.level1Stage = "destroy";
        state.destroyedBlocks = 0;
        blocks.forEach((block) => { block.alive = true; });
        showToast("ENERGY TUTORIAL · DESTROY 3 BLOCKS");
      }
    } else if (player.ability === "energy") {
      if (!useEnergy(25)) return;
      if (state.level === 5) {
        if (state.level5Stage === "core" && state.coreAttackType === "energy" &&
          Math.hypot(player.x - core.x, player.y - core.y) < 130) {
          state.coreCountered = true;
          core.health = Math.max(0, core.health - 10);
          state.coreHealth = core.health;
          showToast("CORE OVERLOAD COUNTERED");
          return;
        }
        const barrier = coreBarriers.find((item) =>
          item.alive &&
          player.x > item.x - 60 &&
          player.x < item.x + item.w + 60 &&
          player.y > item.y - 60 &&
          player.y < item.y + item.h + 60
        );
        if (!barrier) {
          showToast("MOVE CLOSE TO A CORE BARRIER");
          return;
        }
        barrier.health -= 1;
        if (barrier.health <= 0) {
          barrier.alive = false;
          state.barriersDestroyed += 1;
          showToast(`BARRIER BROKEN · ${state.barriersDestroyed}/4`);
          if (state.barriersDestroyed >= 4) {
            state.level5Stage = "core";
            showToast("CORE EXPOSED · ATTACK PATTERNS ACTIVE");
          }
        } else {
          showToast("BARRIER DAMAGED · HIT AGAIN");
        }
        return;
      }
      if (state.level === 3) {
        const node = powerNodes.find((item) =>
          item.alive && Math.hypot(player.x - item.x, player.y - item.y) < 88
        );
        if (!node) {
          showToast("MOVE CLOSE TO A POWER NODE");
          return;
        }
        node.health -= 1;
        if (node.health <= 0) {
          node.alive = false;
          state.nodesDestroyed += 1;
          lasers[node.section].disabled = true;
          showToast(`POWER NODE OFFLINE · ${state.nodesDestroyed}/3`);
        } else {
          showToast("POWER NODE DAMAGED · HIT AGAIN");
        }
        return;
      }
      const target = state.level === 2 && state.level2Stage === "energy"
        ? toughBlocks.find((block) =>
          block.alive && Math.hypot(player.x - block.x, player.y - block.y) < 88
        )
        : blocks.find((block) =>
          block.alive && Math.hypot(player.x - block.x, player.y - block.y) < 82
        );

      if (!target) {
        showToast("MOVE CLOSE TO A BLOCK");
        return;
      }

      if (state.level === 2 && state.level2Stage === "energy") {
        target.health -= 1;
        if (target.health <= 0) {
          target.alive = false;
          state.toughDestroyed += 1;
          showToast(`TOUGH BLOCK DESTROYED · ${state.toughDestroyed}/5`);
          if (state.toughDestroyed >= 5) {
            state.level2Stage = "final";
            state.level2FinalTimer = 20;
            showToast("FINAL SURVIVAL · MIXED HAZARDS");
          }
        } else {
          showToast("TOUGH BLOCK DAMAGED · HIT AGAIN");
        }
      } else {
        target.alive = false;
        state.destroyedBlocks += 1;
        showToast(`BLOCK DESTROYED · ${state.destroyedBlocks}/3`);
        if (state.level === 1 && state.level1Stage === "destroy" && state.destroyedBlocks >= 3) {
          state.level1Stage = "final";
          state.finalAbilityIndex = 0;
          showToast("FINAL CHALLENGE · USE ALL FOUR ABILITIES");
        }
      }
    }
  }

  function takeDamage(amount) {
    if (state.damageCooldown > 0 || state.shieldActive > 0) return;
    state.health = Math.max(0, state.health - amount);
    state.damageCooldown = 0.7;
    spawnParticles(player.x, player.y, "#ff4f64", 8);
    playTone(120, 0.16);
    showToast(`DAMAGE · ${amount}`);
    if (state.health <= 0) gameOver("ARENA DEPLETED");
  }

  function gameOver(reason) {
    state.screen = "gameover";
    state.paused = false;
    showScreen("GAME OVER", reason, `Score ${state.score} · Level ${state.level}`, "RETRY");
  }

  function completeLevel() {
    state.screen = "complete";
    state.paused = false;
    state.unlockedLevel = Math.max(state.unlockedLevel, Math.min(5, state.level + 1));
    state.nextLevel = Math.min(5, state.level + 1);
    state.levelScores[state.level - 1] = state.score;
    playTone(880, 0.35);
    try {
      localStorage.setItem("arenaZonesUnlocked", String(state.unlockedLevel));
    } catch (error) {
      console.warn("Unlock storage unavailable", error);
    }
    const title = levelNames[state.level] || "ARENA CLEARED";
    if (state.level === 5) {
      const scores = state.levelScores.map((score, index) => `L${index + 1}:${score}`).join(" · ");
      showScreen("VICTORY", "CORE OVERLOAD DEFEATED", scores, "PLAY AGAIN");
    } else {
      showScreen(`LEVEL ${state.level} COMPLETE`, title, `Score ${state.score} · Next arena unlocked`, `ENTER LEVEL ${state.nextLevel}`);
    }
  }

  function updateLevel1Challenge(dt) {
    if (state.level !== 1) return;
    if (state.level1Stage === "visit" && state.visitedZones.size === 4) {
      state.level1Stage = "speedTarget";
      showToast("SPEED TUTORIAL · REACH THE TARGET");
    }

    if (state.level1Stage === "speedTarget") {
      const target = state.challengeTarget;
      if (Math.hypot(player.x - target.x, player.y - target.y) < target.radius) {
        state.level1Stage = "shieldStrip";
        showToast("SHIELD TUTORIAL · CROSS THE HAZARD STRIP");
      }
    }

    if (state.level1Stage === "shieldStrip") {
      const inStrip = player.y > 285 && player.y < 355;
      if (inStrip && state.shieldActive <= 0) {
        showToast("ACTIVATE SHIELD BEFORE CROSSING");
        takeDamage(12);
      }
      if (inStrip && state.shieldActive > 0 && player.x > 760) {
        state.level1Stage = "jump";
        state.jumpCount = 0;
        showToast("JUMP TUTORIAL · MAKE 3 JUMPS");
      }
    }
  }

  function updateMovingBlocks(dt) {
    if (state.level !== 2 && state.level !== 3) return;
    movingBlocks.forEach((block) => {
      block.phase += dt * block.speed;
      block.position = block.base + Math.sin(block.phase) * block.range;
      const x = block.axis === "x" ? block.position : block.x;
      const y = block.axis === "y" ? block.position : block.y;
      if (Math.hypot(player.x - x, player.y - y) < player.radius + block.size / 2) {
        state.dodgeHit = true;
        takeDamage(10);
      }
    });
  }

  function updateLevel2Challenge(dt) {
    if (state.level !== 2) return;
    if (state.level2Stage === "dodge") {
      if (state.dodgeHit) {
        state.dodgeHit = false;
        state.dodgeTimer = 0;
      } else {
        state.dodgeTimer += dt;
        if (state.dodgeTimer >= 2) {
          state.dodgeTimer = 0;
          state.dodgeCount += 1;
          showToast(`DODGE ${state.dodgeCount}/5`);
          if (state.dodgeCount >= 5) {
            state.level2Stage = "energy";
            showToast("ENERGY PHASE · DESTROY 5 TOUGH BLOCKS");
          }
        }
      }
    } else if (state.level2Stage === "final") {
      state.level2FinalTimer = Math.max(0, state.level2FinalTimer - dt);
      if (state.level2FinalTimer <= 0) completeLevel();
    }
  }

  function updateLevel3Challenge(dt) {
    if (state.level !== 3) return;
    if (state.level3Stage === "nodes" && state.nodesDestroyed >= 3) {
      state.level3Stage = "final";
      state.level3FinalTimer = 15;
      showToast("FINAL CHALLENGE · SURVIVE THE GRID");
    } else if (state.level3Stage === "final") {
      state.level3FinalTimer = Math.max(0, state.level3FinalTimer - dt);
      if (state.level3FinalTimer <= 0) completeLevel();
    }
  }

  function updateCoreAttacks(dt) {
    if (state.level !== 5 || state.level5Stage !== "core") return;
    if (state.coreAttackMode === "waiting") {
      state.coreAttackTimer -= dt;
      if (state.coreAttackTimer <= 0) {
        const types = ["speed", "shield", "jump", "energy"];
        state.coreAttackType = types[state.coreAttackIndex % types.length];
        state.coreStage = core.health > 66 ? 1 : core.health > 33 ? 2 : 3;
        state.coreAttackSecondary = state.coreStage === 3
          ? types[(state.coreAttackIndex + 1) % types.length]
          : null;
        state.coreAttackIndex += 1;
        state.coreAttackMode = "warning";
        state.coreAttackWarning = state.coreStage === 1 ? 2 : state.coreStage === 2 ? 1.5 : 1;
        state.coreCountered = false;
        showToast(`CORE ATTACK · ${state.coreAttackType.toUpperCase()}`);
      }
    } else if (state.coreAttackMode === "warning") {
      state.coreAttackWarning -= dt;
      if (state.coreAttackWarning <= 0) {
        state.coreAttackMode = "active";
        state.coreAttackActive = state.coreStage === 1 ? 2.2 : state.coreStage === 2 ? 2.6 : 3;
      }
    } else {
      state.coreAttackActive -= dt;
      const countered = state.coreAttackType === "speed"
        ? state.speedActive > 0
        : state.coreAttackType === "shield"
          ? state.shieldActive > 0
          : state.coreAttackType === "jump"
            ? state.jumpTimer > 0
            : state.coreCountered;
      const secondaryCountered = state.coreAttackSecondary
        ? state.coreAttackSecondary === "speed"
          ? state.speedActive > 0
          : state.coreAttackSecondary === "shield"
            ? state.shieldActive > 0
            : state.coreAttackSecondary === "jump"
              ? state.jumpTimer > 0
              : state.coreCountered
        : true;
      if (!countered || !secondaryCountered) takeDamage(state.coreStage === 3 ? 22 : 16);
      if (state.coreAttackActive <= 0) {
        state.coreAttackMode = "waiting";
        state.coreAttackTimer = state.coreStage === 1 ? 5 : state.coreStage === 2 ? 3.5 : 2.5;
        state.coreCountered = false;
      }
    }
  }

  function updateLevel5Challenge(dt) {
    if (state.level !== 5) return;
    state.level5Countdown = Math.max(0, state.level5Countdown - dt);
    if (state.level5Stage === "core" && core.health <= 0) completeLevel();
  }

  function updateHazardWaves(dt) {
    if (state.level !== 2 || state.waveIndex >= 3) return;
    if (state.waveMode === "waiting") {
      state.waveTimer -= dt;
      if (state.waveTimer <= 0) {
        state.waveMode = "warning";
        state.waveWarning = 2;
        showToast(`HAZARD WAVE ${state.waveIndex + 1}/3 · WARNING`);
      }
    } else if (state.waveMode === "warning") {
      state.waveWarning -= dt;
      if (state.waveWarning <= 0) {
        state.waveMode = "active";
        state.waveActive = 2.2;
      }
    } else {
      state.waveActive -= dt;
      const protectedByZone = state.zone === "shield";
      if (!protectedByZone && state.shieldActive <= 0) {
        const inWave = state.waveIndex === 0
          ? Math.abs(player.y - 190) < 42
          : state.waveIndex === 1
            ? Math.abs(player.x - 480) < 42
            : Math.abs(player.y - 450) < 42 || Math.abs(player.x - 300) < 42;
        if (inWave) takeDamage(18);
      }
      if (state.waveActive <= 0) {
        state.waveIndex += 1;
        state.waveMode = "waiting";
        state.waveTimer = 9;
      }
    }
  }

  function updateClosedAreas(dt) {
    if (state.level !== 2 || state.level2Stage !== "final") return;
    if (state.closedActive) {
      state.closedDuration -= dt;
      closedAreas.forEach((area) => {
        const inside = player.x > area.x && player.x < area.x + area.w &&
          player.y > area.y && player.y < area.y + area.h;
        if (inside) takeDamage(14);
      });
      if (state.closedDuration <= 0) {
        state.closedActive = false;
        state.closedTimer = 7;
      }
    } else {
      state.closedTimer -= dt;
      if (state.closedTimer <= 0) {
        state.closedActive = true;
        state.closedDuration = 3;
        showToast("AREAS TEMPORARILY CLOSED");
      }
    }
  }

  function updateZoneSwaps(dt) {
      if (state.level !== 4) return;
      state.zoneSwapTimer -= dt;
      if (state.zoneSwapTimer <= 3 && !state.zoneSwapPreview) {
        state.zoneSwapPreview = true;
        const corners = [
          { x: 92, y: 92 },
          { x: WIDTH - 92, y: 92 },
          { x: WIDTH - 92, y: HEIGHT - 92 },
          { x: 92, y: HEIGHT - 92 }
        ];
        const offset = (state.zoneSwapIndex + 1) % corners.length;
        state.zonePreviewPositions = zones.map((zone, index) => ({
          x: corners[(index + offset) % corners.length].x,
          y: corners[(index + offset) % corners.length].y,
          color: zone.color
        }));
        showToast("ZONE SWAP IN 3 SEC");
  }
      if (state.zoneSwapTimer <= 0) {
        state.zoneSwapIndex += 1;
        zones.forEach((zone, index) => {
          const preview = state.zonePreviewPositions[index];
          if (preview) {
            zone.x = preview.x;
            zone.y = preview.y;
          }
        });
        state.zoneSwapPreview = false;
        state.zonePreviewPositions = [];
        state.zoneSwapTimer = 12;
        showToast("ZONES SWAPPED");
      }
    }

  function updateRotatingHazards(dt) {
      if (state.level !== 4) return;
      state.rotatingPhase += dt * 1.2;
      const radius = 190;
      for (let index = 0; index < 3; index += 1) {
        const angle = state.rotatingPhase + index * Math.PI * 2 / 3;
        const x = WIDTH / 2 + Math.cos(angle) * radius;
        const y = HEIGHT / 2 + Math.sin(angle) * radius;
        if (Math.hypot(player.x - x, player.y - y) < player.radius + 28) takeDamage(12);
  }
    }

  function updateFallingObjects(dt) {
      if (state.level !== 4) return;
      state.fallingTimer -= dt;
      if (state.fallingTimer <= 0) {
        const object = fallingObjects[state.fallingIndex % fallingObjects.length];
        object.active = true;
        object.fallTime = 0;
        state.fallingIndex += 1;
        state.fallingTimer = 4;
        showToast("OBJECT INCOMING · WATCH THE SHADOW");
  }
      fallingObjects.forEach((object) => {
        if (!object.active) return;
        object.fallTime += dt;
        if (object.fallTime >= 1.5) {
          if (Math.hypot(player.x - object.x, player.y - object.y) < 48) takeDamage(18);
          object.active = false;
        }
      });
    }

  function updateZoneLockouts(dt) {
      if (state.level !== 4) return;
      state.lockoutTimer -= dt;
      if (state.lockoutTimer <= 0) {
        const fallingActive = fallingObjects.some((object) => object.active);
        const neededAbility = fallingActive ? "jump" : "shield";
        const candidates = zones.filter((zone) => zone.ability !== neededAbility);
        const selected = candidates[Math.floor(state.elapsed / 5) % candidates.length];
        state.lockedZone = selected.ability;
        state.lockoutTimer = 7;
        showToast(`${selected.name.toUpperCase()} ZONE TEMPORARILY LOCKED`);
  }
    }

  function updateLevel4Challenge(dt) {
      if (state.level !== 4) return;
      if (state.level4Stage === "collect") {
        energyOrbs.forEach((orb) => {
          if (orb.active && Math.hypot(player.x - orb.x, player.y - orb.y) < 34) {
            orb.active = false;
            state.orbsCollected += 1;
            state.score += 100;
            showToast(`ENERGY ORB · ${state.orbsCollected}/8`);
            if (state.orbsCollected >= 8) {
              state.level4Stage = "final";
              state.level4FinalTimer = 25;
              showToast("FINAL SURVIVAL · MIXED HAZARDS");
  }
          }
        });
      } else if (state.level4Stage === "final") {
        state.level4FinalTimer = Math.max(0, state.level4FinalTimer - dt);
        if (state.level4FinalTimer <= 0) completeLevel();
      }
    }

  function updateShieldOverheat(dt) {
      if (state.shieldActive > 0) {
        state.shieldHeat += dt;
        if (state.shieldHeat >= 4) {
          state.shieldActive = 0;
          state.shieldOverheated = true;
          state.shieldCharge = 0;
          state.shieldCoolTimer = 0;
          showToast("SHIELD OVERHEATED · LEAVE ZONE TO COOL");
  }
      }
      if (state.shieldOverheated) {
        if (state.zone !== "shield") state.shieldCoolTimer += dt;
        else state.shieldCoolTimer = 0;
        if (state.shieldCoolTimer >= 2) {
          state.shieldOverheated = false;
          state.shieldHeat = 0;
          state.shieldCharge = 100;
          showToast("SHIELD COOLED");
        }
      }
    }

  function updateLaserGrid(dt) {
      if (state.level !== 3) return;
      state.laserWarningTimer -= dt;
      state.laserPhase += dt;
      if (state.laserWarningTimer <= 0) {
        state.laserWarning = !state.laserWarning;
        state.laserActive = !state.laserWarning;
        state.laserWarningTimer = state.laserWarning ? 1.8 : 1.1;
      }
      if (state.laserActive && state.zone !== "shield" && state.shieldActive <= 0) {
        lasers.forEach((laser) => {
          if (laser.disabled) return;
          const sweep = Math.sin(state.laserPhase * 1.7 + laser.phase) * 90;
          const nearBeam = laser.orientation === "vertical"
            ? Math.abs(player.x - (laser.x + sweep)) < 18 &&
              Math.abs(player.y - laser.y) < laser.length / 2
            : Math.abs(player.y - (laser.y + sweep)) < 18 &&
              Math.abs(player.x - laser.x) < laser.length / 2;
          if (nearBeam) takeDamage(16);
        });
    }
  }

  function update(dt) {
    state.elapsed += dt;
    if (state.toastTimer > 0) {
      state.toastTimer -= dt;
      if (state.toastTimer <= 0) toast.classList.remove("show");
    }
    state.shieldActive = Math.max(0, state.shieldActive - dt);
    state.speedActive = Math.max(0, state.speedActive - dt);
    state.damageCooldown = Math.max(0, state.damageCooldown - dt);
    state.jumpTimer = Math.max(0, state.jumpTimer - dt);
    particles.forEach((particle) => {
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.vx *= Math.pow(0.92, dt * 60);
      particle.vy *= Math.pow(0.92, dt * 60);
      particle.life -= dt;
    });
    for (let index = particles.length - 1; index >= 0; index -= 1) {
      if (particles[index].life <= 0) particles.splice(index, 1);
    }
    state.timeLeft = Math.max(0, state.timeLeft - dt);
    if (state.timeLeft <= 0 && state.screen === "playing") gameOver("TIME EXPIRED");

    updateMovingBlocks(dt);
    updateHazardWaves(dt);
    updateLevel2Challenge(dt);
    updateLevel3Challenge(dt);
    updateCoreAttacks(dt);
    updateLevel5Challenge(dt);
    updateClosedAreas(dt);
    updateLaserGrid(dt);
    updateShieldOverheat(dt);
    updateZoneSwaps(dt);
    updateRotatingHazards(dt);
    updateFallingObjects(dt);
    updateZoneLockouts(dt);
    updateLevel4Challenge(dt);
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

    const currentZone = zones.find((zone) =>
      Math.hypot(player.x - zone.x, player.y - zone.y) < 72
    );
    if (currentZone) enterZone(currentZone);
    else if (state.zone) {
      state.zone = null;
      player.ability = null;
    }

    updateLevel1Challenge(dt);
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
      if (state.lockedZone === zone.ability) {
        ctx.strokeStyle = "#ff4f64";
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(-24, -24);
        ctx.lineTo(24, 24);
        ctx.moveTo(24, -24);
        ctx.lineTo(-24, 24);
        ctx.stroke();
      }
      ctx.restore();
    });
  }

  function drawLevel1Challenge() {
    if (state.level !== 1) return;
    if (state.level1Stage === "speedTarget") {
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

    if (state.level1Stage === "shieldStrip") {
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

    if (state.level1Stage === "destroy") {
      blocks.forEach((block) => {
        if (!block.alive) return;
        ctx.save();
        ctx.translate(block.x, block.y);
        ctx.fillStyle = "#ffb648";
        ctx.shadowColor = "#ffb648";
        ctx.shadowBlur = 14;
        ctx.fillRect(-block.size / 2, -block.size / 2, block.size, block.size);
        ctx.shadowBlur = 0;
        ctx.strokeStyle = "#fff4d6";
        ctx.strokeRect(-block.size / 2, -block.size / 2, block.size, block.size);
        ctx.restore();
      });
    }
  }

  function drawMovingBlocks() {
    if (state.level !== 2 && state.level !== 3) return;
    movingBlocks.forEach((block) => {
      const x = block.axis === "x" ? block.position : block.x;
      const y = block.axis === "y" ? block.position : block.y;
      ctx.save();
      ctx.translate(x, y);
      ctx.fillStyle = "#ff4f64";
      ctx.shadowColor = "#ff4f64";
      ctx.shadowBlur = 16;
      ctx.fillRect(-block.size / 2, -block.size / 2, block.size, block.size);
      ctx.restore();
    });
  }

  function drawToughBlocks() {
    if (state.level !== 2 || state.level2Stage !== "energy") return;
    toughBlocks.forEach((block) => {
      if (!block.alive) return;
      ctx.save();
      ctx.translate(block.x, block.y);
      ctx.fillStyle = block.health === 2 ? "#ffb648" : "#ff4f64";
      ctx.shadowColor = ctx.fillStyle;
      ctx.shadowBlur = 14;
      ctx.fillRect(-block.size / 2, -block.size / 2, block.size, block.size);
      ctx.fillStyle = "#07111f";
      ctx.font = "900 17px system-ui";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(String(block.health), 0, 0);
      ctx.restore();
    });
  }

  function drawHazardWave() {
    if (state.level !== 2 || state.waveMode === "waiting" || state.waveIndex >= 3) return;
    const warning = state.waveMode === "warning";
    ctx.save();
    ctx.strokeStyle = warning ? "#ffb648" : "#ff4f64";
    ctx.fillStyle = warning ? "#ffb64818" : "#ff4f6428";
    ctx.lineWidth = warning ? 3 : 5;
    ctx.shadowColor = ctx.strokeStyle;
    ctx.shadowBlur = warning ? 16 : 26;
    ctx.setLineDash(warning ? [14, 12] : []);
    if (state.waveIndex === 0) {
      ctx.fillRect(0, 148, WIDTH, 84);
      ctx.strokeRect(0, 148, WIDTH, 84);
    } else if (state.waveIndex === 1) {
      ctx.fillRect(438, 0, 84, HEIGHT);
      ctx.strokeRect(438, 0, 84, HEIGHT);
    } else {
      ctx.fillRect(0, 408, WIDTH, 84);
      ctx.strokeRect(0, 408, WIDTH, 84);
      ctx.fillRect(258, 0, 84, HEIGHT);
      ctx.strokeRect(258, 0, 84, HEIGHT);
    }
    ctx.restore();
  }

  function drawClosedAreas() {
    if (state.level !== 2 || state.level2Stage !== "final" || !state.closedActive) return;
    ctx.save();
    ctx.fillStyle = "#ff4f6430";
    ctx.strokeStyle = "#ff4f64";
    ctx.lineWidth = 3;
    ctx.setLineDash([12, 8]);
    closedAreas.forEach((area) => {
      ctx.fillRect(area.x, area.y, area.w, area.h);
      ctx.strokeRect(area.x, area.y, area.w, area.h);
    });
    ctx.restore();
  }

  function drawZonePreview() {
    if (state.level !== 4 || !state.zoneSwapPreview) return;
    state.zonePreviewPositions.forEach((position) => {
      ctx.save();
      ctx.translate(position.x, position.y);
      ctx.strokeStyle = position.color;
      ctx.lineWidth = 3;
      ctx.setLineDash([10, 8]);
      ctx.globalAlpha = 0.8;
      ctx.beginPath();
      ctx.arc(0, 0, 64, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    });
  }

  function drawRotatingHazards() {
    if (state.level !== 4) return;
    ctx.save();
    ctx.translate(WIDTH / 2, HEIGHT / 2);
    ctx.strokeStyle = "#ff4f64";
    ctx.lineWidth = 3;
    ctx.globalAlpha = 0.45;
    ctx.beginPath();
    ctx.arc(0, 0, 190, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
    for (let index = 0; index < 3; index += 1) {
      const angle = state.rotatingPhase + index * Math.PI * 2 / 3;
      const x = Math.cos(angle) * 190;
      const y = Math.sin(angle) * 190;
      ctx.fillStyle = "#ff4f64";
      ctx.shadowColor = "#ff4f64";
      ctx.shadowBlur = 18;
      ctx.beginPath();
      ctx.arc(x, y, 28, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawFallingObjects() {
      if (state.level !== 4) return;
      fallingObjects.forEach((object) => {
        if (!object.active) return;
        const progress = Math.min(1, object.fallTime / 1.5);
        ctx.save();
        ctx.fillStyle = "#00000055";
        ctx.beginPath();
        ctx.ellipse(object.x, object.y, 34 * (1 - progress * 0.4), 16 * (1 - progress * 0.4), 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.translate(object.x, object.y - (1 - progress) * 220);
        ctx.fillStyle = "#ffb648";
        ctx.shadowColor = "#ffb648";
        ctx.shadowBlur = 18;
        ctx.fillRect(-20, -20, 40, 40);
        ctx.restore();
      });
  }

  function drawEnergyOrbs() {
      if (state.level !== 4) return;
      energyOrbs.forEach((orb) => {
        if (!orb.active) return;
        ctx.save();
        ctx.translate(orb.x, orb.y);
        ctx.fillStyle = "#ffb648";
        ctx.shadowColor = "#ffb648";
        ctx.shadowBlur = 22;
        ctx.beginPath();
        ctx.arc(0, 0, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });
  }

  function drawCore() {
      if (state.level !== 5) return;
      ctx.save();
      ctx.translate(core.x, core.y);
      ctx.fillStyle = "#ffb648";
      ctx.shadowColor = "#ffb648";
      ctx.shadowBlur = 28;
      ctx.beginPath();
      ctx.arc(0, 0, core.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#07111f";
      ctx.beginPath();
      ctx.arc(0, 0, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      coreBarriers.forEach((barrier) => {
        if (!barrier.alive) return;
        ctx.save();
        ctx.fillStyle = "#40ddff";
        ctx.shadowColor = "#40ddff";
        ctx.shadowBlur = 14;
        ctx.fillRect(barrier.x, barrier.y, barrier.w, barrier.h);
        ctx.restore();
      });
  }

  function drawCoreAttacks() {
      if (state.level !== 5 || state.coreAttackMode === "waiting") return;
      ctx.save();
      ctx.strokeStyle = state.coreAttackMode === "warning" ? "#ffb648" : "#ff4f64";
      ctx.fillStyle = "#ff4f6422";
      ctx.lineWidth = state.coreAttackMode === "warning" ? 3 : 7;
      ctx.setLineDash(state.coreAttackMode === "warning" ? [12, 10] : []);
      ctx.shadowColor = ctx.strokeStyle;
      ctx.shadowBlur = 20;
      if (state.coreAttackType === "speed") {
        ctx.beginPath();
        ctx.arc(core.x, core.y, 170, 0, Math.PI * 2);
        ctx.stroke();
      } else if (state.coreAttackType === "shield") {
        ctx.fillRect(0, 0, WIDTH, HEIGHT);
        ctx.strokeRect(0, 0, WIDTH, HEIGHT);
      } else if (state.coreAttackType === "jump") {
        for (let x = 100; x < WIDTH; x += 100) {
          ctx.beginPath();
          ctx.moveTo(x, HEIGHT);
          ctx.lineTo(x + 40, HEIGHT - 110);
          ctx.lineTo(x + 80, HEIGHT);
          ctx.stroke();
        }
      } else {
        ctx.beginPath();
        ctx.arc(core.x, core.y, 120, 0, Math.PI * 2);
        ctx.stroke();
      }
      if (state.coreAttackSecondary) {
        ctx.globalAlpha = 0.6;
        ctx.beginPath();
        ctx.arc(core.x, core.y, 225, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

  function drawParticles() {
    particles.forEach((particle) => {
      ctx.save();
      ctx.globalAlpha = Math.max(0, particle.life * 2);
      ctx.fillStyle = particle.color;
      ctx.beginPath();
      ctx.arc(particle.x, particle.y, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
  }

  function drawLaserGrid() {
    if (state.level !== 3) return;
    lasers.forEach((laser) => {
      if (laser.disabled) return;
      ctx.save();
      ctx.translate(laser.x, laser.y);
      ctx.fillStyle = "#40ddff";
      ctx.shadowColor = "#40ddff";
      ctx.shadowBlur = 18;
      ctx.fillRect(-12, -12, 24, 24);
      ctx.shadowBlur = 0;
      ctx.strokeStyle = state.laserWarning ? "#ff4f64" : "#ffb648";
      ctx.lineWidth = state.laserWarning ? 3 : 1;
      ctx.setLineDash(state.laserWarning ? [12, 10] : [4, 12]);
      ctx.globalAlpha = state.laserWarning ? 0.9 : 0.45;
      ctx.beginPath();
      if (laser.orientation === "vertical") {
        ctx.moveTo(0, -laser.length / 2);
        ctx.lineTo(0, laser.length / 2);
      } else {
        ctx.moveTo(-laser.length / 2, 0);
        ctx.lineTo(laser.length / 2, 0);
      }
      ctx.stroke();
      if (state.laserActive) {
        const sweep = Math.sin(state.laserPhase * 1.7 + laser.phase) * 90;
        ctx.strokeStyle = "#ff4f64";
        ctx.lineWidth = 7;
        ctx.setLineDash([]);
        ctx.globalAlpha = 0.95;
        ctx.shadowColor = "#ff4f64";
        ctx.shadowBlur = 24;
        ctx.beginPath();
        if (laser.orientation === "vertical") {
          ctx.moveTo(sweep, -laser.length / 2);
          ctx.lineTo(sweep, laser.length / 2);
        } else {
          ctx.moveTo(-laser.length / 2, sweep);
          ctx.lineTo(laser.length / 2, sweep);
        }
        ctx.stroke();
      }
      ctx.restore();
    });
  }

  function drawPowerNodes() {
    if (state.level !== 3) return;
    powerNodes.forEach((node) => {
      if (!node.alive) return;
      ctx.save();
      ctx.translate(node.x, node.y);
      ctx.fillStyle = "#ffb648";
      ctx.shadowColor = "#ffb648";
      ctx.shadowBlur = 16;
      ctx.fillRect(-node.size / 2, -node.size / 2, node.size, node.size);
      ctx.fillStyle = "#07111f";
      ctx.font = "900 17px system-ui";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(String(node.health), 0, 0);
      ctx.restore();
    });
  }

  function drawPlayer() {
    ctx.save();
    const jumpOffset = state.jumpTimer > 0
      ? Math.sin((0.65 - state.jumpTimer) / 0.65 * Math.PI) * 22
      : 0;
    ctx.translate(player.x, player.y - jumpOffset);
    if (state.shieldActive > 0) {
      ctx.strokeStyle = "#40ddff";
      ctx.lineWidth = 3;
      ctx.globalAlpha = 0.75;
      ctx.beginPath();
      ctx.arc(0, 0, 26, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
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

  function getProgress() {
    if (state.level === 1) {
      const progress = {
        visit: 0,
        speedTarget: 15,
        shieldStrip: 30,
        jump: 60,
        destroy: 75,
        final: 90
      };
      return progress[state.level1Stage] || 100;
    }
    if (state.level === 2) {
      const progress = {
        dodge: 20,
        energy: 55,
        final: 90
      };
      return progress[state.level2Stage] || 100;
    }
    if (state.level === 3) {
      return state.level3Stage === "nodes"
        ? Math.min(90, state.nodesDestroyed / 3 * 90)
        : 90;
    }
    if (state.level === 4) {
      return state.level4Stage === "collect"
        ? state.orbsCollected / 8 * 90
        : 90;
    }
    if (state.level === 5) {
      return state.level5Stage === "barriers"
        ? state.barriersDestroyed / 4 * 40
        : 40;
    }
    return 100;
  }

  function drawHUD() {
    const panel = (x, label, value, color, width = 112) => {
      ctx.save();
      ctx.fillStyle = "#071421cc";
      ctx.fillRect(x, 18, width, 48);
      ctx.strokeStyle = "#284866";
      ctx.strokeRect(x, 18, width, 48);
      ctx.fillStyle = "#94abc4";
      ctx.font = "700 10px system-ui";
      ctx.fillText(label, x + 12, 34);
      ctx.fillStyle = color;
      ctx.font = "900 18px system-ui";
      ctx.fillText(value, x + 12, 56);
      ctx.restore();
    };

    panel(18, "LEVEL", `0${state.level}`, "#eef7ff", 92);
    panel(118, "SCORE", String(state.score).padStart(5, "0"), "#40ddff", 118);
    panel(244, "TIME", `${Math.ceil(state.timeLeft)} SEC`, "#ffb648", 112);
    panel(364, "HEALTH", `${Math.ceil(state.health)}%`, "#ff4f64", 112);
    panel(484, "ENERGY", `${Math.ceil(state.energy)}%`, "#ffb648", 112);
    panel(604, "SHIELD", state.shieldOverheated ? "HOT" : `${Math.ceil(state.shieldCharge)}%`, "#40ddff", 112);
    panel(724, "ZONE", (state.zone || "NONE").toUpperCase(), "#42ef98", 112);

    ctx.save();
    ctx.fillStyle = "#071421cc";
    ctx.fillRect(18, HEIGHT - 52, WIDTH - 36, 34);
    ctx.fillStyle = "#17314b";
    ctx.fillRect(112, HEIGHT - 40, WIDTH - 148, 10);
    ctx.fillStyle = "#42ef98";
    ctx.fillRect(112, HEIGHT - 40, (WIDTH - 148) * getProgress() / 100, 10);
    ctx.fillStyle = "#94abc4";
    ctx.font = "800 11px system-ui";
    ctx.fillText("PROGRESS", 30, HEIGHT - 31);
    ctx.restore();
  }

  function render() {
    ctx.clearRect(0, 0, WIDTH, HEIGHT);
    drawBackground();
    drawZones();
    drawLevel1Challenge();
    drawMovingBlocks();
    drawToughBlocks();
    drawHazardWave();
    drawClosedAreas();
    drawLaserGrid();
    drawPowerNodes();
    drawZonePreview();
    drawRotatingHazards();
    drawFallingObjects();
    drawEnergyOrbs();
    drawCore();
    drawCoreAttacks();
    drawParticles();
    drawPlayer();
    drawHUD();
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
    if (state.paused) togglePause();
    else if (state.screen === "complete") startLevel(state.nextLevel);
    else startLevel(state.level);
  });
  pauseButton.addEventListener("click", togglePause);
  restartButton.addEventListener("click", restart);
  soundButton.addEventListener("click", () => {
    state.sound = !state.sound;
    soundButton.textContent = state.sound ? "♪" : "×";
    playTone(520);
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

  try {
    state.unlockedLevel = Math.max(1, Number(localStorage.getItem("arenaZonesUnlocked")) || 1);
  } catch (error) {
    console.warn("Unlock storage unavailable", error);
  }

  resizeCanvas();
  window.addEventListener("resize", resizeCanvas);
  showScreen("LEVEL 1 · 90 SEC", "ZONE TRAINING", "Visit every ability zone, complete its tutorial, and prove you can combine every power.", "ENTER ARENA");
  requestAnimationFrame(loop);
})();
