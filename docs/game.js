(() => {
  "use strict";

  // ===================== A* PATHFINDER (32x32 grid on 7168x5120 map) =====================
  const CELL = 32;
  const GRID_W = Math.floor(7168 / CELL) + 1; // 225
  const GRID_H = Math.floor(5120 / CELL) + 1; // 161
  const TOTAL = GRID_W * GRID_H;
  const blocked = new Uint8Array(TOTAL);
  const gScore = new Int32Array(TOTAL);
  const fScore = new Int32Array(TOTAL);
  const cameFrom = new Int32Array(TOTAL);
  const pState = new Uint8Array(TOTAL);
  const heap = new Int32Array(TOTAL);
  const heapPos = new Int32Array(TOTAL);
  let heapSize = 0;

  const DX = [1, -1, 0, 0, 1, 1, -1, -1];
  const DY = [0, 0, 1, -1, 1, -1, 1, -1];
  const COST = [10, 10, 10, 10, 14, 14, 14, 14];

  function clampX(x) { return x < 0 ? 0 : (x >= GRID_W ? GRID_W - 1 : x); }
  function clampY(y) { return y < 0 ? 0 : (y >= GRID_H ? GRID_H - 1 : y); }

  function markObstacleRect(l, t, r, b) {
    const gx0 = clampX(Math.floor(l / CELL)), gy0 = clampY(Math.floor(t / CELL));
    const gx1 = clampX(Math.floor(r / CELL)), gy1 = clampY(Math.floor(b / CELL));
    for (let y = gy0; y <= gy1; y++) {
      const row = y * GRID_W;
      for (let x = gx0; x <= gx1; x++) blocked[row + x] = 1;
    }
  }

  function findNearestOpen(cx, cy) {
    cx = clampX(cx); cy = clampY(cy);
    if (!blocked[cy * GRID_W + cx]) return cy * GRID_W + cx;
    for (let r = 1; r <= 6; r++) {
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          if (Math.abs(dx) !== r && Math.abs(dy) !== r) continue;
          const nx = cx + dx, ny = cy + dy;
          if (nx >= 0 && nx < GRID_W && ny >= 0 && ny < GRID_H) {
            const idx = ny * GRID_W + nx;
            if (!blocked[idx]) return idx;
          }
        }
      }
    }
    return cy * GRID_W + cx;
  }

  function heuristic(x0, y0, x1, y1) {
    const dx = Math.abs(x0 - x1), dy = Math.abs(y0 - y1);
    return 10 * (dx + dy) - 6 * (dx < dy ? dx : dy);
  }

  function heapSiftUp(idx) {
    const node = heap[idx], fn = fScore[node];
    while (idx > 0) {
      const parent = (idx - 1) >> 1, pNode = heap[parent];
      if (fScore[pNode] <= fn) break;
      heap[idx] = pNode; heapPos[pNode] = idx; idx = parent;
    }
    heap[idx] = node; heapPos[node] = idx;
  }

  function heapSiftDown(idx) {
    const node = heap[idx], fn = fScore[node], half = heapSize >> 1;
    while (idx < half) {
      let child = (idx << 1) + 1, cNode = heap[child], fc = fScore[cNode];
      const right = child + 1;
      if (right < heapSize && fScore[heap[right]] < fc) {
        child = right; cNode = heap[right]; fc = fScore[cNode];
      }
      if (fn <= fc) break;
      heap[idx] = cNode; heapPos[cNode] = idx; idx = child;
    }
    heap[idx] = node; heapPos[node] = idx;
  }

  function heapPush(node) { const i = heapSize++; heap[i] = node; heapPos[node] = i; heapSiftUp(i); }
  function heapPop() {
    const top = heap[0]; heapSize--;
    if (heapSize > 0) { const last = heap[heapSize]; heap[0] = last; heapPos[last] = 0; heapSiftDown(0); }
    return top;
  }

  function findPath(sx, sy, gxIn, gyIn) {
    const start = findNearestOpen(sx, sy), goal = findNearestOpen(gxIn, gyIn);
    if (start === goal) return null;
    pState.fill(0); gScore.fill(0x7fffffff); heapSize = 0;
    const gx = goal % GRID_W, gy = (goal / GRID_W) | 0;
    gScore[start] = 0;
    fScore[start] = heuristic(start % GRID_W, (start / GRID_W) | 0, gx, gy);
    cameFrom[start] = -1; pState[start] = 1; heapPush(start);
    while (heapSize > 0) {
      const cur = heapPop();
      if (cur === goal) {
        const path = [];
        let n = goal;
        while (n !== -1 && n !== start) { path.push(n); n = cameFrom[n]; }
        path.reverse();
        return path;
      }
      pState[cur] = 2;
      const cx = cur % GRID_W, cy = (cur / GRID_W) | 0, curG = gScore[cur];
      for (let d = 0; d < 8; d++) {
        const nx = cx + DX[d], ny = cy + DY[d];
        if (nx < 0 || nx >= GRID_W || ny < 0 || ny >= GRID_H) continue;
        const nb = ny * GRID_W + nx;
        if (pState[nb] === 2 || (blocked[nb] && nb !== goal)) continue;
        if (d >= 4 && (blocked[cy * GRID_W + nx] || blocked[ny * GRID_W + cx])) continue;
        const tentG = curG + COST[d];
        if (tentG < gScore[nb]) {
          cameFrom[nb] = cur; gScore[nb] = tentG; fScore[nb] = tentG + heuristic(nx, ny, gx, gy);
          if (pState[nb] === 0) { pState[nb] = 1; heapPush(nb); }
          else heapSiftUp(heapPos[nb]);
        }
      }
    }
    return null;
  }

  // ===================== AUDIO (Web Audio API + HTML5 Music for iOS Safari) =====================
  const musicEl = new Audio();
  musicEl.preload = "auto";
  musicEl.loop = true;
  musicEl.src = musicEl.canPlayType("audio/mp4") ? "assets/audio/null_snuk.m4a" : "assets/audio/null_snuk.ogg";

  const trackEl = new Audio();
  trackEl.preload = "auto";
  trackEl.loop = false;
  let activeTrackPath = "";

  let audioCtx = null;
  const sfxBuffers = {};
  const SFX_NAMES = [
    "sfx_predme", "sfx_shotgun", "sfx_rifle", "sfx_bfg",
    "sfx_hit", "sfx_door", "sfx_pickup", "sfx_hurt",
    "sfx_glitch", "sfx_jumpscare", "sfx_victory",
    "sfx_ut_blip", "sfx_ut_slash", "sfx_ut_blaster", "sfx_fnaf_heal", "sfx_fnaf_skill",
    "bf_note_0", "bf_note_1", "bf_note_2", "bf_note_3",
    "bf_note_4", "bf_note_5", "bf_note_6", "bf_note_7",
    "sfx_bf_miss", "sfx_bf_hey", "sfx_bf_go", "sfx_fnf_tick"
  ];
  let audioUnlocked = false;
  let sfxPreloaded = false;

  async function loadAllSfx() {
    if (sfxPreloaded || !audioCtx) return;
    sfxPreloaded = true;
    for (const name of SFX_NAMES) {
      try {
        const buf = await (await fetch(`assets/audio/${name}.wav`)).arrayBuffer();
        sfxBuffers[name] = await audioCtx.decodeAudioData(buf);
      } catch (_) {}
    }
  }

  function unlockAudio() {
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) audioCtx = new AC();
    }
    if (audioCtx && audioCtx.state === "suspended") {
      audioCtx.resume().catch(() => {});
    }
    loadAllSfx();
    if (!audioUnlocked) {
      audioUnlocked = true;
      musicEl.play().then(() => { musicEl.pause(); musicEl.currentTime = 0; }).catch(() => {});
    }
  }

  function playMusic() { playMusicTrack("audio/null_snuk.ogg", true); }
  function playMusicTrack(relPath, looping) {
    try {
      if (relPath === "audio/null_snuk.ogg") {
        trackEl.pause();
        activeTrackPath = relPath;
        musicEl.loop = !!looping;
        musicEl.currentTime = 0;
        musicEl.play().catch(() => {});
      } else {
        musicEl.pause();
        activeTrackPath = relPath;
        trackEl.loop = !!looping;
        trackEl.src = `assets/${relPath}`;
        trackEl.currentTime = 0;
        trackEl.play().catch(() => {});
      }
    } catch (_) {}
  }
  function getFnfPosMs() {
    return (activeTrackPath && activeTrackPath !== "audio/null_snuk.ogg" && !trackEl.paused) ? trackEl.currentTime * 1000 : -1;
  }
  function stopMusic() {
    activeTrackPath = "";
    try { musicEl.pause(); musicEl.currentTime = 0; } catch (_) {}
    try { trackEl.pause(); trackEl.currentTime = 0; } catch (_) {}
  }
  function playSfx(name) {
    if (!audioCtx || !sfxBuffers[name]) return;
    try {
      const src = audioCtx.createBufferSource();
      src.buffer = sfxBuffers[name];
      src.connect(audioCtx.destination);
      src.start(0);
    } catch (_) {}
  }

  // ===================== CONSTANTS & STORY DATA =====================
  const FRAME_W = 7168, FRAME_H = 5120;
  const MAX_BOSS_HP = 300, MAX_PLAYER_HP = 100;
  const SCREEN_MENU = 0, SCREEN_CUTSCENE = 1, SCREEN_PLAYING = 2;
  const SCREEN_KEYPAD = 3, SCREEN_JUMPSCARE = 4, SCREEN_GAMEOVER = 5, SCREEN_VICTORY = 6;
  const SCREEN_FNF = 7, SCREEN_FNAF_WORLD = 8, SCREEN_UNDERTALE = 9, SCREEN_STORY = 10;
  const WEP_PREDME = 0, WEP_SHOTGUN = 1, WEP_RIFLE = 2, WEP_BFG = 3;
  const WEP_NAMES = ["ПРЕДМЕ", "ДРОБОВИК ВАРЕНЬЯ", "ИМПУЛЬСНИК ШЕРА", "АНТИ-NULL БФГ"];

  const NOTE_TEXTS = [
    "ЗАПИСКА 1/6: Под Ивой раньше пели песни и пекли пироги, пока трещина [ERR_NULL] не расколола миры!",
    "ЗАПИСКА 2/6: На доске 2+2=NULL — это портал в FNaF World Flipside!",
    "ЗАПИСКА 3/6: Бойфренд услышал бит из школы и прыгнул в портал со своим микрофоном!",
    "ЗАПИСКА 4/6: Код от Бункера Генерала Шера — 4242 (или жми ВЗЛОМ из Scary Uncle 3D!).",
    "ЗАПИСКА 5/6: В подвале синяя гравитация Undertale: Синие кости не бьют, если стоять на месте!",
    "ЗАПИСКА 6/6: Секрет истинной концовки — пощади Дядю Шнюка (ACT -> MERCY) в битве ДУШИ!"
  ];

  // ===================== WORLD STATE =====================
  const floors = [], stenas = [], stenas2 = [], stenas2D = [], solidWalls = [], doors = [];
  const npcs = [], pickups = [], mobs = [], projectiles = [], bugSpawns = [], fxParticles = [];
  let spawnPX = 3200, spawnPY = 1408, spawnBX = 3200, spawnBY = 640;
  const FINALE_STAGE_X = 4864, FINALE_STAGE_Z = 3760;
  const FINALE_DURATIONS_MS = [3600, 3800, 4000, 4000, 4200];

  let screenState = SCREEN_MENU;
  let hardcoreCrash = false, fullbright = false;
  let quickPlayMode = false, campaignChapter = 1, pacifistRoute = false;
  let storySeqId = 0, storyIndex = 0, storyReveal = 0, storyReplyOverride = null, currentStory = [];
  let dialogueFreezeMs = 0, cutsceneId = 0, cutsceneIndex = 0, cutsceneTotalSteps = 1;
  let cutsceneStepTimeMs = 0, cutsceneStepDurationMs = 3800;
  let dialogueReveal = 0, currentCutscene = [];
  let fxSpawnAccumMs = 0, cutCamX = 3200, cutCamY = 150, cutCamZ = 980, cutCamYaw = 0;
  let bossYOffset = 0, bossScale = 1;
  let fnfTriggerChance = 0.10;
  const fnfChart1 = [], fnfChart2 = [], fnfNotes = [];
  let fnfSongIndex = 0, fnfReturnMode = 0, fnfBpm = 150, fnfTrackLabel = "NULL RAP BATTLE • 150 BPM";
  let fnfSongTimeMs = 0, fnfSongDurationMs = 40000, fnfSong1Dur = 40000, fnfSong2Dur = 36500;
  let fnfHealth = 0.5, fnfScore = 0, fnfCombo = 0, fnfHits = 0, fnfMisses = 0;
  let fnfJudgeText = "", fnfJudgeColor = "#fff", fnfJudgeTimerMs = 0, fnfBeatPulse = 0, fnfLastBeatIdx = -1;
  let fnfFocusTarget = 2, fnfBfPose = 0, fnfBfPoseTimerMs = 0, fnfSnukPose = 0, fnfSnukPoseTimerMs = 0;
  const fnfLaneHeld = [false, false, false, false], fnfLaneSplashMs = [0, 0, 0, 0];
  let fnfResultState = 0, fnfResultTimerMs = 0;
  let bfX = 4999, bfY = 3790, bfYOffset = 0, speakerX = 4864, speakerY = 3665, fnfLookX = 4864;
  let preFnfPX = 0, preFnfPY = 0, preFnfBlackout = 1;
  const preFnfNpcs = [];
  let keypadInput = "", pendingKeypadDoor = null;

  let playerHp = MAX_PLAYER_HP, playerX = 3200, playerY = 1408, playerVx = 0, playerVy = 0, cameraYawDeg = 0;
  let currentWeapon = WEP_PREDME;
  const weaponUnlocked = [true, false, false, false];
  let weaponCooldownMs = 0, weaponRecoil = 0, muzzleFlashMs = 0, walkBobPhase = 0, playerHurtIframesMs = 0;

  let storyAct = 1, anchorsCollected = 0, notesFound = 0, bugsDefeated = 0, playTimeSec = 0;
  let questText = "АКТ I: Поговори с Лунтиком и найди 3 Якоря";

  let bossX = 3200, bossY = 640, bossJitterX = 0, bossJitterZ = 0;
  let bossHp = MAX_BOSS_HP, bossPhase = 0, bossCorrupted = true, bossStunMs = 0;
  let headstartMs = 18000, pathRecalcMs = 0, bossStepAccMs = 0, bossStepDelayMs = 62;
  let bossAbilityMs = 4500, bossBugSpawnMs = 8000, blackoutCycleMs = 0;
  let bossPath = null, bossPathIdx = 0, musicStarted = false;

  let lightTintR = 1, lightTintG = 1, lightTintB = 1, blackoutFactor = 1;
  let flashAlpha = 0, flashColor = "255,255,255", dangerProximity = 0, cameraShake = 0;
  let jumpscareTimerMs = 0, crashed = false, crashElapsedMs = 0;
  let bannerSpeaker = "", bannerText = "", bannerIsGlitch = false, bannerTimerMs = 0;
  let aimedDoor = null, nearNpc = null;
  let hasCompassTarget = false, compassRelAngleRad = 0, compassDistanceM = 0, compassLabel = "";

  let inputMoveX = 0, inputMoveY = 0, inputSprint = false, inputFiring = false;
  let pendingInteract = false, pendingCycleWeapon = false, pendingYawDelta = 0;
  let elapsedMs = 0, tickAccum = 0;

  function showBanner(speaker, text, glitch, durationMs) {
    bannerSpeaker = speaker; bannerText = text; bannerIsGlitch = glitch; bannerTimerMs = durationMs;
  }

  function resetGameplayState() {
    playerHp = MAX_PLAYER_HP; playerX = spawnPX; playerY = spawnPY; playerVx = 0; playerVy = 0; cameraYawDeg = 0;
    currentWeapon = WEP_PREDME;
    weaponUnlocked[0] = true; weaponUnlocked[1] = false; weaponUnlocked[2] = false; weaponUnlocked[3] = false;
    weaponCooldownMs = 0; weaponRecoil = 0; muzzleFlashMs = 0; playerHurtIframesMs = 0;
    storyAct = 1; anchorsCollected = 0; notesFound = 0; bugsDefeated = 0; playTimeSec = 0;
    questText = "АКТ I: Поговори с Лунтиком и найди 3 Якоря";

    bossX = spawnBX; bossY = spawnBY; bossJitterX = 0; bossJitterZ = 0;
    bossHp = MAX_BOSS_HP; bossPhase = 0; bossCorrupted = false; bossStunMs = 0;
    headstartMs = 18000; pathRecalcMs = 0; bossStepAccMs = 0; bossStepDelayMs = 62;
    bossAbilityMs = 4500; bossBugSpawnMs = 8000; blackoutCycleMs = 0;
    bossPath = null; bossPathIdx = 0; musicStarted = false;

    lightTintR = 1; lightTintG = 1; lightTintB = 1; blackoutFactor = 1;
    flashAlpha = 0; dangerProximity = 0; cameraShake = 0;
    bannerText = ""; bannerTimerMs = 0; keypadInput = ""; pendingKeypadDoor = null;
    crashed = false; crashElapsedMs = 0;
    document.getElementById("crashScreen").style.display = "none";

    for (const d of doors) {
      d.open = false; d.timer = 0;
      if (Math.abs(d.x - (20 * 256 + 128)) < 20 && Math.abs(d.y - 5 * 256) < 20) d.lockCode = 4242;
    }
    for (const n of npcs) { n.x = n.homeX; n.y = n.homeY; n.yOffset = 0; n.talked = false; }
    for (const pk of pickups) { pk.collected = false; pk.respawnMs = 0; }
    mobs.length = 0; projectiles.length = 0; fxParticles.length = 0; fnfNotes.length = 0;
    fnfResultState = 0; fnfBfPose = 0; fnfSnukPose = 0; fnfHealth = 0.5;
    fnfScore = 0; fnfCombo = 0; fnfHits = 0; fnfMisses = 0; fnfJudgeText = "";
    for (let i = 0; i < 4; i++) { fnfLaneHeld[i] = false; fnfLaneSplashMs[i] = 0; }
    bossYOffset = 0; bossScale = 1; fxSpawnAccumMs = 0;
    quickPlayMode = false; campaignChapter = 1; pacifistRoute = false; storyReplyOverride = null;
    for (const sp of bugSpawns) mobs.push({ x: sp[0], y: sp[1], hp: 40, alive: true, isClone: false, hitFlashMs: 0 });
    stopMusic();
  }

  // ===================== STORY VN + FNAF WORLD + UNDERTALE ENGINES =====================
  function startStorySequence(seqId) {
    storySeqId = seqId; storyIndex = 0; storyReveal = 0; storyReplyOverride = null;
    dangerProximity = 0; cameraShake = 0; inputFiring = false; currentStory = [];
    stopMusic();
    if (seqId === 0) {
      currentStory.push(
        { ch: "ГЛАВА 1 • ШКОЛА ПОД ИВОЙ", sp: "ДЯДЯ ШНЮК", port: "shnuk_happy", photo: "photo_willow", text: "Когда-то под корнями старой Ивы у пруда стояла самая уютная школа Лунтика. Стихи, тёплый чай и пироги..." },
        { ch: "ГЛАВА 1 • ТРЕЩИНА [NULL]", sp: "ЛУНТИК", port: "luntik", photo: "photo_chalkboard", text: "Но вчера на классной доске проступила формула 2+2=NULL! Шнюк потерял лицо и закрыл все коридоры!" },
        { ch: "ГЛАВА 1 • ПРОРЫВ В МУЛЬТИВСЕЛЕННУЮ", sp: "ЛУНТИК", port: "luntik", photo: "photo_hallway", text: "Трещина разорвала реальность на FNaF World, сцену FNF и подвал Undertale! Как начнём рейд?",
          cA: "Рвануть за 1-м Якорем! (+щит)", cB: "Пирог Бабы Капы (+25 HP)",
          rA: "Отлично! Несемся к первому Якорю Памяти по золотому компасу!", rB: "Баба Капа благословила тебя! Вперёд к первому Якорю!" }
      );
    } else if (seqId === 1) {
      campaignChapter = 2;
      currentStory.push({ ch: "ГЛАВА 2 • МИР FNAF WORLD", sp: "ГЕНЕРАЛ ШЕР", port: "sher", photo: "photo_pie", text: "Первый Якорь сработал! Но глитч затянул нас во Flipside — мультяшный RPG-мир!" });
    } else if (seqId === 2) {
      campaignChapter = 3;
      currentStory.push({ ch: "ГЛАВА 3 • ВОЗВРАЩЕНИЕ В ШКОЛУ", sp: "БАБА КАПА", port: "baba_kapa", photo: "photo_hallway", text: "Мы прошли Flipside! ИМПУЛЬСНИК ШЕРА твой! Забери 2-й Якорь (код от бункера 4242)!" });
    } else if (seqId === 3) {
      currentStory.push({ ch: "ГЛАВА 3 • ВТОРЖЕНИЕ БОЙФРЕНДА", sp: "БОЙФРЕНД", port: "bf_idle", photo: "photo_stage", text: "BEEP BOOP!! Я услышал глитч-бит из Школы под Ивой! Пора перепеть NULL SNUK!" });
    } else if (seqId === 4) {
      campaignChapter = 4;
      currentStory.push({ ch: "ГЛАВА 4 • ПОСЛЕДНИЙ ЯКОРЬ", sp: "КУЗЯ", port: "kuzya", photo: "photo_chalkboard", text: "Нереальный флоу!! Вы открыли БФГ «АНТИ-NULL»! Остался 3-й Якорь в подвале!" });
    } else if (seqId === 5) {
      currentStory.push({ ch: "ГЛАВА 4 • ПОДЗЕМЕЛЬЕ UNDERTALE", sp: "NULL SNUK", port: "ut_snuk", photo: "photo_basement",
        text: "Ты провалился под корни старой Ивы... Твоя ДУША светится! Ты на пороге [MEGALO-NULL].",
        cA: "Пощадить (Пацифист)", cB: "Пробить силой (Боец)",
        rA: "Жми ACT -> потом Жёлтую Пощаду MERCY!", rB: "Время показать Шнюку силу! Жми FIGHT по центру!" });
    } else {
      campaignChapter = 5;
      currentStory.push({ ch: "ГЛАВА 5 • БИС MEGALO-SNUK", sp: "БОЙФРЕНД", port: "bf_idle", photo: "photo_stage",
        text: pacifistRoute ? "Ты достучался до души Шнюка! Финальный бис 168 BPM, чтобы стереть трещину навсегда!"
                            : "NULL SNUK на последнем издыхании! Финальный сверхбыстрый баттл 168 BPM!" });
    }
    screenState = SCREEN_STORY;
    playSfx("sfx_pickup");
  }

  function storyChoose(opt) {
    const st = currentStory[storyIndex];
    if (!st || !st.cA || storyReplyOverride) { storyAdvance(); return; }
    storyReplyOverride = opt === 0 ? st.rA : st.rB;
    storyReveal = storyReplyOverride.length;
    if (storySeqId === 0 && opt === 1) playerHp = MAX_PLAYER_HP + 25;
    if (storySeqId === 5 && opt === 0) utState.spareGauge = Math.max(utState.spareGauge, 25);
    playSfx("sfx_pickup");
  }

  function freezeAndRepositionBossForSafeResume(stunMs) {
    bossPath = null; bossPathIdx = 0; bossStepAccMs = 0; projectiles.length = 0;
    bossStunMs = Math.max(bossStunMs, stunMs);
    playerHurtIframesMs = Math.max(playerHurtIframesMs, 3000);
    let bx = spawnBX, by = spawnBY, bestD2 = -1;
    for (const fl of floors) {
      const d2 = (fl.x - playerX) ** 2 + (fl.z - playerY) ** 2;
      if (d2 >= 1400 * 1400 && !collidesEntity(fl.x, fl.z, 24, true)) { bossX = fl.x; bossY = fl.z; return; }
      if (d2 > bestD2 && !collidesEntity(fl.x, fl.z, 24, true)) { bestD2 = d2; bx = fl.x; by = fl.z; }
    }
    bossX = bx; bossY = by;
  }

  function storyAdvance() {
    if (screenState !== SCREEN_STORY) return;
    const st = currentStory[storyIndex];
    const shown = storyReplyOverride || (st ? st.text : "");
    if (storyReveal < shown.length - 1) { storyReveal = shown.length; return; }
    if (st && st.cA && !storyReplyOverride) return;
    storyReplyOverride = null; storyIndex++; storyReveal = 0;
    if (storyIndex >= currentStory.length) {
      if (storySeqId === 0) { screenState = SCREEN_PLAYING; questText = "ГЛАВА 1: Собери 1-й Якорь по компасу!"; bossPhase = 0; headstartMs = 12000; bossCorrupted = true; playMusic(); }
      else if (storySeqId === 1) enterFnafWorld();
      else if (storySeqId === 2) { screenState = SCREEN_PLAYING; weaponUnlocked[WEP_RIFLE] = true; currentWeapon = WEP_RIFLE; playerHp = Math.max(playerHp, MAX_PLAYER_HP); freezeAndRepositionBossForSafeResume(5500); questText = "ГЛАВА 3: Найди 2-й Якорь! (Код 4242)"; playMusic(); }
      else if (storySeqId === 3) startFnfBattle(0, 1);
      else if (storySeqId === 4) { screenState = SCREEN_PLAYING; weaponUnlocked[WEP_BFG] = true; currentWeapon = WEP_BFG; playerHp = Math.max(playerHp, MAX_PLAYER_HP); freezeAndRepositionBossForSafeResume(5500); questText = "ГЛАВА 4: 3-й Якорь в Подвале!"; playMusic(); }
      else if (storySeqId === 5) enterUndertale();
      else startFnfBattle(1, 2);
    } else playSfx("sfx_ut_blip");
  }

  // ---- FNaF World Tactical Action RPG ----
  const fw = {
    wave: 1, selectedHero: 0, selectedEnemy: 0, giftBoxes: 1, shieldMs: 0, atkBuffMs: 0,
    combo: 0, comboMs: 0, overdrive: 20, parryCdMs: 0, parryActive: false, byteMs: 0,
    banner: "ВОЛНА 1! Лови красную атаку ПАРИРОВАНИЕМ!", elapsedMs: 0, result: 0, resultMs: 0,
    heroes: [], enemies: [], popups: [], visuals: []
  };
  function enterFnafWorld() {
    dangerProximity = 0; cameraShake = 0; inputMoveX = 0; inputMoveY = 0; inputFiring = false;
    bossPath = null; bossPathIdx = 0; bossStepAccMs = 0; projectiles.length = 0;
    fw.wave = 1; fw.selectedHero = 0; fw.selectedEnemy = 0; fw.giftBoxes = 1; fw.shieldMs = 0; fw.atkBuffMs = 0;
    fw.combo = 0; fw.comboMs = 0; fw.overdrive = 20; fw.parryCdMs = 0; fw.parryActive = false; fw.byteMs = 0;
    fw.elapsedMs = 0; fw.result = 0; fw.resultMs = 0; fw.popups = []; fw.visuals = [];
    fw.banner = "ВОЛНА 1/3: Сбей щиты и жми ПАРИРОВАТЬ!";
    fw.heroes = [
      { name: "ЛУНТИК", sp: "luntik", hp: 180, maxHp: 180, atb: 1, spd: 0.38, lx: 0, fl: 0, sk: [
        { name: "Звёздная Метка", tag: "МЕТКА x2", col: "#bb55ff", kind: 9, pwr: 32 },
        { name: "Лунный Хил", tag: "ХИЛ+ЩИТ", col: "#ff66b2", kind: 0, pwr: 45 },
        { name: "Gift Boxes", tag: "АВТО-РЕС", col: "#ff9933", kind: 1, pwr: 1 } ] },
      { name: "БОЙФРЕНД", sp: "bf_idle", hp: 190, maxHp: 190, atb: 0.80, spd: 0.44, lx: 0, fl: 0, sk: [
        { name: "Mic Stun", tag: "ПРЕРВАТЬ", col: "#ff3b4d", kind: 8, pwr: 95 },
        { name: "Beep Volley", tag: "3x ЩИТОЛОМ", col: "#33d6ff", kind: 2, pwr: 30 },
        { name: "Rap Hype", tag: "ATB+УЛЬТА", col: "#ff9933", kind: 4, pwr: 20 } ] },
      { name: "БАБА КАПА", sp: "baba_kapa", hp: 220, maxHp: 220, atb: 0.72, spd: 0.35, lx: 0, fl: 0, sk: [
        { name: "Малин. Залп", tag: "ОЖОГ AoE", col: "#ff3b4d", kind: 2, pwr: 42 },
        { name: "Пирог Всем", tag: "ХИЛ+РЕС", col: "#ff66b2", kind: 5, pwr: 70 },
        { name: "Чайный Щит", tag: "ЩИТ 55%", col: "#44ee77", kind: 6, pwr: 7500 } ] },
      { name: "ГЕН. ШЕР", sp: "sher", hp: 250, maxHp: 250, atb: 0.65, spd: 0.34, lx: 0, fl: 0, sk: [
        { name: "Unscrew 42", tag: "КАЗНЬ <35%", col: "#ff3b4d", kind: 7, pwr: 135 },
        { name: "Pizza Wheel", tag: "4x AoE", col: "#33d6ff", kind: 2, pwr: 26 },
        { name: "Боевой Клич", tag: "УРОН+УЛЬТА", col: "#ff9933", kind: 4, pwr: 25 } ] }
    ];
    spawnFnafWave(1);
    screenState = SCREEN_FNAF_WORLD;
    playMusicTrack("audio/fnafw_battle.wav", true);
  }
  function spawnFnafWave(w) {
    fw.wave = w; fw.enemies = []; fw.selectedEnemy = 0;
    const mk = (name, sp, hp, dmg, p, role, armor) => ({ name, sp, hp, maxHp: hp, dmg, t: p * 0.72, p, role, armor, tel: 0, stun: 0, mark: 0, burn: 0, burnAcc: 0, lx: 0, fl: 0 });
    if (w === 1) { fw.enemies.push(mk("ГЛИТЧ-ПАУК", "fw_spider", 150, 24, 2300, 0, 0), mk("ЩИТ-БОТ", "fw_spider", 130, 22, 2900, 1, 2)); fw.banner = "ВОЛНА 1/3: Сбей щиты и жми ПАРИРОВАТЬ!"; }
    else if (w === 2) { fw.enemies.push(mk("ФАНТОМ NULL", "fw_phantom", 240, 32, 2400, 0, 1), mk("ХИЛ-ДРОН", "fw_byte_heal", 140, 20, 2700, 2, 0)); fw.banner = "ВОЛНА 2/3: Сбей Хил-Дрона в первую очередь!"; }
    else { fw.enemies.push(mk("FLIPSIDE NULL", "roma", 500, 42, 2200, 3, 2), mk("КРИСТАЛЛ ЗАЩИТЫ", "fw_byte_laser", 150, 18, 3000, 4, 0)); fw.banner = "ВОЛНА 3/3: Сначала Кристалл, потом Босса!"; }
  }
  function fwPickAliveEnemy() {
    if (fw.enemies[fw.selectedEnemy] && fw.enemies[fw.selectedEnemy].hp > 0) return;
    const idx = fw.enemies.findIndex((e) => e.hp > 0);
    fw.selectedEnemy = idx >= 0 ? idx : 0;
  }
  function fwBumpCombo(addOd) { fw.combo = Math.min(10, fw.combo + 1); fw.comboMs = 5500; fw.overdrive = Math.min(100, fw.overdrive + addOd); }
  function fwDamageEnemy(en, ei, rawDmg, col, hx, hy, ignoreArmor) {
    if (!en || en.hp <= 0) return;
    const ex = 0.23, ey = 0.31 + ei * 0.24;
    fw.visuals.push({ x0: hx, y0: hy, x1: ex, y1: ey, pr: 0, col });
    if (!ignoreArmor && en.armor > 0) {
      en.armor--; const chip = Math.max(8, (rawDmg / 5) | 0);
      en.hp = Math.max(0, en.hp - chip); en.fl = 180;
      fw.popups.push({ txt: `🛡 -${chip}`, col: "#33d6ff", nx: ex, ny: ey - 0.04, vy: -0.11, life: 950 });
      return;
    }
    if (!ignoreArmor && en.role === 3 && fw.enemies.some((o) => o.hp > 0 && o.role === 4)) rawDmg = Math.max(10, (rawDmg / 2) | 0);
    if (en.mark > 0) {
      en.mark = 0; rawDmg = Math.round(rawDmg * 2.2); fw.overdrive = Math.min(100, fw.overdrive + 12);
      fw.popups.push({ txt: `ДЕТОНАЦИЯ!! -${rawDmg}`, col: "#bb55ff", nx: ex, ny: ey - 0.08, vy: -0.12, life: 1050 });
    } else fw.popups.push({ txt: `-${rawDmg}`, col, nx: ex, ny: ey - 0.04, vy: -0.11, life: 950 });
    en.hp = Math.max(0, en.hp - rawDmg); en.fl = 220;
  }
  function fwTryParry() {
    if (fw.result !== 0 || fw.parryCdMs > 0) return;
    fw.parryCdMs = 900; let ok = false;
    fw.enemies.forEach((en, ei) => {
      if (en.hp > 0 && en.tel > 0 && en.tel <= 1050) {
        ok = true; en.tel = 0; en.t = en.p; en.stun = Math.max(en.stun, 2600); en.armor = Math.max(0, en.armor - 1);
        fwBumpCombo(28); fwDamageEnemy(en, ei, 55, "#44ee77", 0.72, 0.45, false);
        fw.popups.push({ txt: "ПАРИРОВАНИЕ!!", col: "#44ee77", nx: 0.25, ny: 0.22 + ei * 0.24, vy: -0.11, life: 1050 });
      }
    });
    if (ok) { fw.banner = "ИДЕАЛЬНОЕ ПАРИРОВАНИЕ!! +28% УЛЬТА И ОГЛУШЕНИЕ!"; playSfx("sfx_fnaf_skill"); }
    else { fw.banner = "Рано/Поздно для парирования!"; playSfx("sfx_bf_miss"); }
  }
  function fwUseOverdrive() {
    if (fw.result !== 0 || fw.overdrive < 100) return;
    fw.overdrive = 0; fwBumpCombo(0);
    fw.heroes.forEach((h, i) => { if (h.hp > 0) { h.lx = -1; h.hp = Math.min(h.maxHp, h.hp + 55); fw.popups.push({ txt: "+55 HP", col: "#44ee77", nx: 0.78, ny: 0.24 + i * 0.14, vy: -0.1, life: 1000 }); } });
    fw.enemies.forEach((en, ei) => { if (en.hp > 0) { en.armor = 0; en.tel = 0; en.stun = Math.max(en.stun, 3200); fwDamageEnemy(en, ei, 250, "#bb55ff", 0.72, 0.48, true); } });
    fw.banner = "⚡ МЕГА-УЛЬТА ОТРЯДА! ЩИТЫ РАЗБИТЫ И ВРАГИ ОГЛУШЕНЫ!";
    playSfx("sfx_bfg"); playSfx("sfx_victory");
  }
  function fwUseSkill(idx) {
    const hi = fw.selectedHero, hr = fw.heroes[hi];
    if (!hr || hr.hp <= 0 || hr.atb < 1 || fw.result !== 0) return;
    const sk = hr.sk[idx]; if (!sk) return;
    fwPickAliveEnemy();
    hr.atb = 0; hr.lx = -1;
    const mult = (fw.atkBuffMs > 0 ? 1.35 : 1.0) * (1 + 0.15 * Math.min(8, Math.max(0, fw.combo - 1)));
    const hx = 0.76, hy = 0.24 + hi * 0.14;
    if (hi === 1) playSfx(idx === 0 ? "bf_note_4" : "bf_note_7");
    else if (sk.kind === 0 || sk.kind === 5 || sk.kind === 6) playSfx("sfx_fnaf_heal");
    else playSfx("sfx_fnaf_skill");

    if (sk.kind === 0) {
      fw.heroes.forEach((h, i) => { if (h.hp > 0) { h.hp = Math.min(h.maxHp, h.hp + sk.pwr); fw.popups.push({ txt: `+${sk.pwr}`, col: "#44ee77", nx: 0.78, ny: 0.23 + i * 0.14, vy: -0.1, life: 1000 }); } });
      fw.shieldMs = Math.max(fw.shieldMs, 4000); fw.overdrive = Math.min(100, fw.overdrive + 12); fw.banner = `Лунный Хил: +${sk.pwr} HP и Щит 4с!`;
    } else if (sk.kind === 1) {
      fw.giftBoxes = Math.min(3, fw.giftBoxes + 1); fw.overdrive = Math.min(100, fw.overdrive + 14);
      fw.popups.push({ txt: `GIFT x${fw.giftBoxes}`, col: "#ff9933", nx: hx, ny: hy, vy: -0.1, life: 1000 }); fw.banner = "Gift Boxes: авто-воскрешение!";
    } else if (sk.kind === 2) {
      fwBumpCombo(14);
      if (hi === 1) {
        const en = fw.enemies[fw.selectedEnemy];
        for (let k = 0; k < 3 && en && en.hp > 0; k++) fwDamageEnemy(en, fw.selectedEnemy, Math.round(sk.pwr * mult), sk.col, hx, hy, false);
        fw.banner = "БОЙФРЕНД: 3x ЗАЛП! Щиты трещат!";
      } else {
        const hits = hi === 3 ? 4 : 1;
        fw.enemies.forEach((en, ei) => {
          if (en.hp <= 0) return;
          if (hi === 2) en.burn = Math.max(en.burn, 4500);
          fwDamageEnemy(en, ei, Math.round(sk.pwr * hits * mult), sk.col, hx, hy, false);
        });
        fw.banner = hi === 2 ? "Малиновый Ожог: урон + замедление врагов!" : "Pizza Wheel: 4x AoE сносит щиты!";
      }
    } else if (sk.kind === 4) {
      fw.atkBuffMs = 10000; fwBumpCombo(sk.pwr);
      fw.heroes.forEach((h, i) => { if (h.hp > 0) { h.atb = Math.min(1, h.atb + 0.35); fw.popups.push({ txt: "ATB+ УРОН+", col: "#ff9933", nx: 0.76, ny: 0.24 + i * 0.14, vy: -0.1, life: 1000 }); } });
      fw.banner = `${hr.name}: Ускорение ATB, +35% УРОН и +${sk.pwr}% УЛЬТА!`;
    } else if (sk.kind === 5) {
      let rev = false;
      fw.heroes.forEach((h, i) => {
        if (h.hp <= 0 && !rev) { h.hp = (h.maxHp / 2) | 0; h.atb = 0.65; rev = true; fw.popups.push({ txt: "REVIVE!", col: "#ff66b2", nx: 0.78, ny: 0.24 + i * 0.14, vy: -0.1, life: 1000 }); }
        else if (h.hp > 0) { h.hp = Math.min(h.maxHp, h.hp + sk.pwr); fw.popups.push({ txt: `+${sk.pwr}`, col: "#44ee77", nx: 0.78, ny: 0.24 + i * 0.14, vy: -0.1, life: 1000 }); }
      });
      fw.overdrive = Math.min(100, fw.overdrive + 12); fw.banner = "Малиновый пирог восстановил силы отряда!";
    } else if (sk.kind === 6) {
      fw.shieldMs = sk.pwr; fw.overdrive = Math.min(100, fw.overdrive + 15);
      fw.popups.push({ txt: "SHIELD 55%", col: "#44ee77", nx: 0.75, ny: 0.45, vy: -0.1, life: 1000 }); fw.banner = "Чайный щит снижает урон на 55%!";
    } else if (sk.kind === 7 || sk.kind === 8) {
      const en = fw.enemies[fw.selectedEnemy];
      if (en && en.hp > 0) {
        const broke = en.tel > 0;
        if (broke) { en.tel = 0; en.t = en.p; en.stun = Math.max(en.stun, 3500); en.armor = 0; fwBumpCombo(22); fw.popups.push({ txt: "BREAK! x2", col: "#ff9933", nx: 0.24, ny: 0.20 + fw.selectedEnemy * 0.24, vy: -0.1, life: 1000 }); }
        else fwBumpCombo(14);
        if (sk.kind === 7 && en.role !== 3 && en.hp <= en.maxHp * 0.35) { fwDamageEnemy(en, fw.selectedEnemy, en.hp + 99, "#ff3b4d", hx, hy, true); fw.popups.push({ txt: "КАЗНЬ!!", col: "#ff3b4d", nx: 0.26, ny: 0.22 + fw.selectedEnemy * 0.24, vy: -0.1, life: 1000 }); }
        else fwDamageEnemy(en, fw.selectedEnemy, Math.round(sk.pwr * mult * (broke ? 2 : 1)), sk.col, hx, hy, false);
        fw.banner = broke ? "ПРЕРЫВАНИЕ!! Двойной урон и стан!" : `${hr.name}: сокрушительный удар!`;
      }
    } else if (sk.kind === 9) {
      fwBumpCombo(14);
      fw.enemies.forEach((en, ei) => { if (en.hp > 0) { en.mark = 7000; fwDamageEnemy(en, ei, Math.round(sk.pwr * mult), "#bb55ff", hx, hy, false); fw.popups.push({ txt: "★ МЕТКА x2", col: "#bb55ff", nx: 0.24, ny: 0.20 + ei * 0.24, vy: -0.1, life: 1000 }); } });
      fw.banner = "ЗВЁЗДНАЯ МЕТКА! Следующая атака взорвёт цель (2.2x)!";
    }
    for (let i = 0; i < 4; i++) if (fw.heroes[i].hp > 0 && fw.heroes[i].atb >= 1) { fw.selectedHero = i; break; }
  }
  function updateFnafWorld(dtMs) {
    fw.elapsedMs += dtMs;
    if (fw.shieldMs > 0) fw.shieldMs = Math.max(0, fw.shieldMs - dtMs);
    if (fw.atkBuffMs > 0) fw.atkBuffMs = Math.max(0, fw.atkBuffMs - dtMs);
    if (fw.parryCdMs > 0) fw.parryCdMs = Math.max(0, fw.parryCdMs - dtMs);
    if (fw.comboMs > 0) { fw.comboMs -= dtMs; if (fw.comboMs <= 0) { fw.comboMs = 0; fw.combo = 0; } }
    for (const p of fw.popups) { p.ny += p.vy * dtMs * 0.001; p.life -= dtMs; }
    fw.popups = fw.popups.filter((p) => p.life > 0);
    for (const v of fw.visuals) v.pr += dtMs * 0.0038;
    fw.visuals = fw.visuals.filter((v) => v.pr < 1);
    if (fw.result !== 0) {
      fw.resultMs -= dtMs;
      if (fw.resultMs <= 0) {
        if (fw.result === 1) { if (quickPlayMode) { stopMusic(); screenState = SCREEN_VICTORY; } else startStorySequence(2); }
        else { stopMusic(); screenState = SCREEN_GAMEOVER; }
      }
      return;
    }
    let aliveH = 0;
    for (let i = 0; i < 4; i++) {
      const h = fw.heroes[i];
      if (h.lx !== 0) h.lx *= 0.85;
      if (h.fl > 0) h.fl = Math.max(0, h.fl - dtMs);
      if (h.hp > 0) { aliveH++; h.atb = Math.min(1, h.atb + h.spd * dtMs * 0.001); }
    }
    if (aliveH === 0) { fw.result = 2; fw.resultMs = 1500; return; }
    if (fw.heroes[fw.selectedHero].hp <= 0 || fw.heroes[fw.selectedHero].atb < 1) {
      for (let i = 0; i < 4; i++) if (fw.heroes[i].hp > 0 && fw.heroes[i].atb >= 1) { fw.selectedHero = i; break; }
    }
    fwPickAliveEnemy();
    fw.byteMs += dtMs;
    if (fw.byteMs >= 2000) {
      fw.byteMs = 0;
      const tgt = fw.enemies[fw.selectedEnemy];
      if (tgt && tgt.hp > 0) fwDamageEnemy(tgt, fw.selectedEnemy, 22, "#33d6ff", 0.54, 0.22, true);
      const low = fw.heroes.filter((h) => h.hp > 0 && h.hp < h.maxHp).sort((a, b) => a.hp - b.hp)[0];
      if (low) { low.hp = Math.min(low.maxHp, low.hp + 16); fw.popups.push({ txt: "+16", col: "#44ee77", nx: 0.78, ny: 0.35, vy: -0.1, life: 900 }); }
      fw.overdrive = Math.min(100, fw.overdrive + 4);
    }
    let anyParry = false;
    fw.enemies.forEach((en, ei) => {
      if (en.fl > 0) en.fl = Math.max(0, en.fl - dtMs);
      if (en.mark > 0) en.mark = Math.max(0, en.mark - dtMs);
      if (en.lx !== 0) en.lx *= 0.85;
      if (en.hp <= 0) return;
      if (en.burn > 0) { en.burn -= dtMs; en.burnAcc += dtMs; if (en.burnAcc >= 900) { en.burnAcc = 0; fwDamageEnemy(en, ei, 16, "#ff9933", 0.22, 0.3 + ei * 0.24, true); } }
      if (en.hp <= 0) return;
      if (en.stun > 0) { en.stun = Math.max(0, en.stun - dtMs); return; }
      if (en.tel > 0) {
        en.tel -= dtMs;
        if (en.tel <= 1050 && en.tel > 0) anyParry = true;
        if (en.tel <= 0) {
          en.tel = 0; en.t = en.p; en.lx = 1;
          const targets = fw.heroes.filter((h) => h.hp > 0);
          if (targets.length > 0) {
            const t = targets[(Math.random() * targets.length) | 0], dmg = Math.max(4, Math.round(en.dmg * (fw.shieldMs > 0 ? 0.45 : 1)));
            t.hp = Math.max(0, t.hp - dmg); fw.overdrive = Math.min(100, fw.overdrive + 6);
            if (t.hp === 0 && fw.giftBoxes > 0) { fw.giftBoxes--; t.hp = Math.round(t.maxHp * 0.55); }
            playSfx("sfx_hurt"); fw.popups.push({ txt: `-${dmg}`, col: "#ff4455", nx: 0.74, ny: 0.46, vy: -0.1, life: 900 });
          }
        }
      } else {
        en.t -= dtMs * (en.burn > 0 ? 0.65 : 1);
        if (en.t <= 0) {
          if (en.role === 2) { en.t = en.p; fw.enemies.forEach((a, ai) => { if (a.hp > 0 && a.hp < a.maxHp) { a.hp = Math.min(a.maxHp, a.hp + 40); fw.popups.push({ txt: "+40", col: "#44ee77", nx: 0.23, ny: 0.28 + ai * 0.24, vy: -0.1, life: 900 }); } }); }
          else en.tel = 1650;
        }
      }
    });
    fw.parryActive = anyParry && fw.parryCdMs <= 0;
    if (fw.enemies.every((e) => e.hp <= 0)) {
      if (fw.wave < 3) { spawnFnafWave(fw.wave + 1); playSfx("sfx_pickup"); }
      else { fw.result = 1; fw.resultMs = 1700; fw.banner = "FLIPSIDE СПАСЁН!!"; stopMusic(); playSfx("sfx_victory"); }
    }
  }

  // ---- Undertale Engine ----
  const UT_ACTS = ["Проверить", "Спеть стих", "Напомнить Иву", "Обнять Шнюка"];
  const utState = {
    phase: 0, bossHp: 600, bossMaxHp: 600, spareGauge: 0, playerHp: 92, playerMaxHp: 92, turn: 0,
    sx: 0, sy: 0.2, svx: 0, svy: 0, blue: false, grounded: false, ix: 0, iy: 0, jmp: false, ifr: 0,
    fightPos: -1, fightDir: 1, hurtMs: 0, flavor: "* NULL SNUK перекрыл выход из подвала.", speech: "", spRev: 0,
    waveMs: 0, spT: 0, waveP: 0, bullets: [], blasters: [], items: ["Пирог Капы (+60)", "Малин. чай (+40)", "Ирис. пирог (FULL)"],
    itemHeals: [60, 40, 99], itemUsed: [false, false, false], result: 0, resultMs: 0
  };
  function enterUndertale() {
    dangerProximity = 0; cameraShake = 0; inputFiring = false;
    Object.assign(utState, {
      phase: 0, bossHp: 600, bossMaxHp: 600, spareGauge: 0, playerHp: 92, playerMaxHp: 92, turn: 0,
      sx: 0, sy: 0.2, svx: 0, svy: 0, blue: false, grounded: false, ix: 0, iy: 0, jmp: false, ifr: 0,
      fightPos: -1, fightDir: 1, hurtMs: 0, flavor: "* NULL SNUK стоит перед тобой. Пощада ACT -> MERCY!", speech: "", spRev: 0,
      bullets: [], blasters: [], itemUsed: [false, false, false], result: 0, resultMs: 0
    });
    screenState = SCREEN_UNDERTALE;
    playMusicTrack("audio/ut_battle.wav", true);
  }
  function utMainOption(idx) {
    if (utState.phase !== 0 || utState.result !== 0) return;
    playSfx("sfx_ut_blip");
    if (idx === 0) { utState.phase = 1; utState.fightPos = -0.95; utState.fightDir = 1; }
    else if (idx === 1) utState.phase = 2;
    else if (idx === 2) utState.phase = 3;
    else {
      if (utState.spareGauge >= 100) { utState.result = 2; utState.resultMs = 1800; utState.flavor = "* ТЫ ПОЩАДИЛ ДЯДЮ ШНЮКА!! Истинная Пацифист-концовка!"; playSfx("sfx_victory"); }
      else { utState.flavor = `* Пока рано (${utState.spareGauge}%/100%). Жми ACT!`; utStartDialogue("НЕ ТРОГАЙ МОЮ ТИШИНУ!"); }
    }
  }
  function utSubOption(idx) {
    playSfx("sfx_ut_blip");
    if (utState.phase === 2) {
      if (idx === 0) { utState.spareGauge = Math.min(100, utState.spareGauge + 25); utStartDialogue("Запомнил... я ведь правда писал стихи под Ивой..."); }
      else if (idx === 1) { utState.spareGauge = Math.min(100, utState.spareGauge + 35); utStartDialogue("Х-хватит читать... мне нравится этот ритм..."); }
      else if (idx === 2) { utState.spareGauge = Math.min(100, utState.spareGauge + 40); utStartDialogue("Чай? Пироги? ..Почему мои глаза светятся голубым?!"); }
      else { utState.spareGauge = Math.min(100, utState.spareGauge + 45); utStartDialogue(utState.spareGauge >= 100 ? "* ТЫ ДОСТУЧАЛСЯ! Жёлтая кнопка [MERCY]!" : "Т-тёплые объятия разрушают код..."); }
    } else if (utState.phase === 3) {
      if (utState.itemUsed[idx]) return;
      utState.itemUsed[idx] = true;
      utState.playerHp = Math.min(utState.playerMaxHp, utState.playerHp + utState.itemHeals[idx]);
      playSfx("sfx_fnaf_heal");
      utStartDialogue("Ммм... прямо как в столовой у Бабы Капы...");
    }
  }
  function utConfirm() {
    if (utState.phase === 1) {
      const dmg = Math.max(45, Math.round(190 * Math.max(0.25, 1 - Math.abs(utState.fightPos) * 0.9)));
      utState.bossHp = Math.max(0, utState.bossHp - dmg); utState.hurtMs = 420;
      playSfx("sfx_ut_slash");
      if (utState.bossHp <= 0) { utState.result = 1; utState.resultMs = 1700; utState.flavor = "* NULL SNUK ПОВЕРЖЕН СИЛОЙ!"; playSfx("sfx_victory"); }
      else utStartDialogue(utState.bossHp < 250 ? "ARGH!! ТЕПЕРЬ ТЫ ПОЧУВСТВУЕШЬ СИНЮЮ ГРАВИТАЦИЮ!" : "Неплохо... но попробуй увернуться от костей!");
    } else if (utState.phase === 4) {
      utStartDodge();
    }
  }
  function utStartDialogue(msg) { utState.bossHp > 0 && (utState.speech = msg, utState.spRev = 0, utState.phase = 4); }
  function utStartDodge() {
    utState.turn++; utState.waveP = (utState.turn - 1) % 4;
    utState.blue = (utState.waveP === 1 || utState.waveP === 3);
    utState.sx = 0; utState.sy = utState.blue ? 0.85 : 0; utState.svx = 0; utState.svy = 0;
    utState.grounded = utState.blue; utState.waveMs = 5200; utState.spT = 0;
    utState.bullets = []; utState.blasters = []; utState.phase = 5;
  }
  function updateUndertale(dtMs) {
    if (utState.hurtMs > 0) utState.hurtMs = Math.max(0, utState.hurtMs - dtMs);
    if (utState.ifr > 0) utState.ifr = Math.max(0, utState.ifr - dtMs);
    if (utState.result !== 0) {
      utState.resultMs -= dtMs;
      if (utState.resultMs <= 0) {
        if (utState.result === 1 || utState.result === 2) {
          pacifistRoute = (utState.result === 2);
          if (quickPlayMode) { stopMusic(); screenState = SCREEN_VICTORY; } else startStorySequence(6);
        } else { stopMusic(); screenState = SCREEN_GAMEOVER; }
      }
      return;
    }
    if (utState.phase === 1) {
      utState.fightPos += utState.fightDir * dtMs * 0.0024;
      if (utState.fightPos >= 1) { utState.fightPos = 1; utState.fightDir = -1; }
      if (utState.fightPos <= -1) { utState.fightPos = -1; utState.fightDir = 1; }
    } else if (utState.phase === 4) {
      if (utState.spRev < utState.speech.length) utState.spRev += 1.4;
    } else if (utState.phase === 5) {
      const dt = dtMs * 0.001, prevX = utState.sx, prevY = utState.sy;
      if (utState.blue) {
        utState.svx = utState.ix * 1.95;
        if ((utState.jmp || utState.iy < -0.35) && utState.grounded) { utState.svy = -2.35; utState.grounded = false; }
        utState.svy += 5.4 * dt; utState.sx += utState.svx * dt; utState.sy += utState.svy * dt;
        if (utState.sy >= 0.88) { utState.sy = 0.88; utState.svy = 0; utState.grounded = true; }
      } else {
        utState.svx = utState.ix * 1.95; utState.svy = utState.iy * 1.95;
        utState.sx += utState.svx * dt; utState.sy += utState.svy * dt;
      }
      utState.sx = Math.max(-0.90, Math.min(0.90, utState.sx));
      utState.sy = Math.max(-0.88, Math.min(0.88, utState.sy));

      utState.spT -= dtMs;
      if (utState.spT <= 0) {
        if (utState.waveP === 0) {
          utState.spT = 480; const fromL = Math.random() < 0.5;
          utState.bullets.push({ kind: 0, x: fromL ? -1.15 : 1.15, y: (Math.random() - 0.5) * 1.6, vx: fromL ? 0.95 : -0.95, vy: 0, hw: 0.04, hh: 0.25, life: 2800 });
        } else if (utState.waveP === 1) {
          utState.spT = 760; const isBlue = Math.random() < 0.45;
          utState.bullets.push({ kind: isBlue ? 1 : 0, x: 1.15, y: isBlue ? 0.2 : 0.72, vx: -1.1, vy: 0, hw: isBlue ? 0.05 : 0.045, hh: isBlue ? 0.85 : 0.22, life: 2600 });
        } else if (utState.waveP === 2) {
          utState.spT = 950;
          utState.blasters.push({ horiz: Math.random() < 0.5, pos: (Math.random() - 0.5) * 1.3, ht: 0.14, warn: 680, blast: 360 });
          playSfx("sfx_ut_blaster");
        } else {
          utState.spT = 560;
          utState.bullets.push({ kind: 2, x: (Math.random() - 0.5) * 1.7, y: -1.15, vx: 0, vy: 1.05, hw: 0.05, hh: 0.05, life: 2400 });
          if (Math.random() < 0.38) utState.blasters.push({ horiz: true, pos: 0.65, ht: 0.14, warn: 700, blast: 320 });
        }
      }
      const moving = !!utState.dragMoved || Math.hypot(utState.sx - prevX, utState.sy - prevY) > 0.008;
      utState.dragMoved = false;
      for (const b of utState.bullets) {
        b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dtMs;
        if (utState.ifr <= 0 && Math.abs(b.x - utState.sx) < b.hw + 0.05 && Math.abs(b.y - utState.sy) < b.hh + 0.05) {
          if (b.kind !== 1 || moving) utHitPlayer(11);
        }
      }
      utState.bullets = utState.bullets.filter((b) => b.life > 0);
      for (const bl of utState.blasters) {
        if (bl.warn > 0) bl.warn -= dtMs;
        else {
          bl.blast -= dtMs;
          const hit = bl.horiz ? (Math.abs(utState.sy - bl.pos) < bl.ht + 0.04) : (Math.abs(utState.sx - bl.pos) < bl.ht + 0.04);
          if (utState.ifr <= 0 && hit) utHitPlayer(14);
        }
      }
      utState.blasters = utState.blasters.filter((bl) => bl.warn > 0 || bl.blast > 0);
      utState.waveMs -= dtMs;
      if (utState.waveMs <= 0 && utState.result === 0) {
        utState.phase = 0;
        utState.flavor = utState.spareGauge >= 100 ? "* Дядя Шнюк не хочет драться. Жми [MERCY]!" : `* Ход ${utState.turn + 1}. Сила воли переполняет ДУШУ.`;
      }
    }
  }
  function utHitPlayer(dmg) {
    utState.ifr = 650; utState.playerHp = Math.max(0, utState.playerHp - dmg);
    playSfx("sfx_hurt"); flashColor = "255,34,34"; flashAlpha = 0.35;
    if (utState.playerHp <= 0) { utState.result = 3; utState.resultMs = 1500; }
  }

  function findSafeCamOrbit(tx, tz, dist) {
    const angles = [0, 35, -35, 90, -90, 180];
    for (const sc of [1, 0.65, 0.4]) {
      const d = dist * sc;
      for (const deg of angles) {
        const a = deg * Math.PI / 180;
        const cx = tx + Math.sin(a) * d, cz = tz + Math.cos(a) * d;
        const mx = (tx + cx) * 0.5, mz = (tz + cz) * 0.5;
        if (!collidesEntity(cx, cz, 24, true) && !collidesEntity(mx, mz, 14, true)) {
          return [cx, cz, Math.atan2(tx - cx, -(tz - cz)) * 180 / Math.PI];
        }
      }
    }
    return [tx, tz + 80, 0];
  }

  function npcFinaleStart(id) {
    if (id === "luntik") return [4470, 3980];
    if (id === "kapa" || id === "baba_kapa") return [4540, 4120];
    if (id === "kuzya") return [5188, 4120];
    return [5258, 3980];
  }
  function npcFinaleEnd(id) {
    if (id === "luntik") return [4674, 3795];
    if (id === "kapa" || id === "baba_kapa") return [4769, 3835];
    if (id === "kuzya") return [4959, 3835];
    return [5054, 3795];
  }
  function placeFinaleNpcs(withJump) {
    for (let i = 0; i < npcs.length; i++) {
      const n = npcs[i], dst = npcFinaleEnd(n.id);
      n.x = dst[0]; n.y = dst[1];
      n.yOffset = withJump ? Math.abs(Math.sin(elapsedMs * 0.008 + i * 1.1)) * 28 : 0;
    }
  }
  function setCutCameraOrbit(tx, tz, angleDeg, dist, camY) {
    const a = angleDeg * Math.PI / 180;
    cutCamX = tx + Math.sin(a) * dist; cutCamZ = tz + Math.cos(a) * dist; cutCamY = camY;
    cutCamYaw = Math.atan2(tx - cutCamX, -(tz - cutCamZ)) * 180 / Math.PI;
  }
  function spawnFireworkBurst(cx, cy, cz, count) {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2, horiz = 2 + Math.random() * 5.2, vy = 2.2 + Math.random() * 4.8;
      const kind = (Math.random() * 3) | 0;
      const r = kind === 0 ? 0.55 : 1, g = kind === 0 ? 0.95 : (kind === 1 ? 0.82 : 0.92), b = kind === 0 ? 1 : (kind === 1 ? 0.55 : 0.35);
      fxParticles.push({ kind, x: cx, y: cy, z: cz, vx: Math.cos(ang) * horiz, vy, vz: Math.sin(ang) * horiz,
        size: kind === 1 ? 44 : 36, r, g, b, lifeMs: 1100 + Math.random() * 750, maxLifeMs: 1850 });
    }
  }
  function updateFxParticles(dtMs, pullInward) {
    for (let i = fxParticles.length - 1; i >= 0; i--) {
      const p = fxParticles[i];
      p.lifeMs -= dtMs;
      if (p.lifeMs <= 0) { fxParticles.splice(i, 1); continue; }
      if (pullInward) {
        p.x += (FINALE_STAGE_X - p.x) * 0.09 + p.vx;
        p.y += (135 + bossYOffset - p.y) * 0.09 + p.vy;
        p.z += (FINALE_STAGE_Z - p.z) * 0.09 + p.vz;
      } else {
        p.x += p.vx; p.y += p.vy; p.z += p.vz; p.vy -= 0.14;
        if (p.y < 18) { p.y = 18; p.vy = -p.vy * 0.35; }
      }
    }
  }
  function updateCutsceneChoreography(dtMs) {
    const st = currentCutscene[cutsceneIndex];
    if (!st) return;
    const p = cutsceneStepDurationMs > 0 ? Math.max(0, Math.min(1, cutsceneStepTimeMs / cutsceneStepDurationMs)) : 1;
    if (cutsceneId !== 2) {
      blackoutFactor = 1; bossYOffset = 0; bossScale = 1; bossJitterX = 0; bossJitterZ = 0;
      const sway = Math.sin(elapsedMs * 0.0014) * 28;
      cutCamX = st.camX + sway; cutCamY = st.camY + Math.sin(elapsedMs * 0.002) * 4;
      cutCamZ = st.camZ; cutCamYaw = st.camYaw + sway * 0.06;
      updateFxParticles(dtMs, false);
      return;
    }
    if (cutsceneIndex === 0) {
      blackoutFactor = 0.75; bossCorrupted = true;
      bossYOffset = 20 + 25 * p + Math.sin(elapsedMs * 0.015) * 12; bossScale = 1 + 0.14 * p;
      bossJitterX = Math.sin(elapsedMs * 0.09) * (10 + 16 * p); bossJitterZ = Math.cos(elapsedMs * 0.11) * (10 + 16 * p);
      setCutCameraOrbit(FINALE_STAGE_X, FINALE_STAGE_Z, -28 + 42 * p, 340 - 125 * p, 158 - 20 * p);
      fxSpawnAccumMs += dtMs;
      while (fxSpawnAccumMs >= 85) {
        fxSpawnAccumMs -= 85;
        const ang = Math.random() * Math.PI * 2, rDist = 170 + Math.random() * 110, red = Math.random() < 0.5;
        fxParticles.push({ kind: red ? 3 : 0, x: FINALE_STAGE_X + Math.cos(ang) * rDist, y: 90 + Math.random() * 140,
          z: FINALE_STAGE_Z + Math.sin(ang) * rDist, vx: -Math.sin(ang) * 4, vy: 0.5, vz: Math.cos(ang) * 4,
          size: 42, r: red ? 1 : 0.4, g: red ? 0.3 : 0.95, b: red ? 0.45 : 1, lifeMs: 650, maxLifeMs: 650 });
      }
      updateFxParticles(dtMs, true);
    } else if (cutsceneIndex === 1) {
      blackoutFactor = 1.8; bossCorrupted = false; bossJitterX = 0; bossJitterZ = 0; bossScale = 1;
      const settle = 1 - (1 - p) * (1 - p);
      bossYOffset = 45 * (1 - settle) + Math.abs(Math.sin(elapsedMs * 0.006)) * 10 * settle;
      setCutCameraOrbit(FINALE_STAGE_X, FINALE_STAGE_Z, 14 - 32 * settle, 215 + 120 * settle, 138 + 24 * settle);
      updateFxParticles(dtMs, false);
    } else if (cutsceneIndex === 2) {
      blackoutFactor = 1.8; bossCorrupted = false; bossJitterX = 0; bossJitterZ = 0; bossScale = 1;
      bossYOffset = Math.abs(Math.sin(elapsedMs * 0.006)) * 12;
      const ease = 1 - (1 - p) ** 3;
      for (let i = 0; i < npcs.length; i++) {
        const n = npcs[i], src = npcFinaleStart(n.id), dst = npcFinaleEnd(n.id);
        n.x = src[0] + (dst[0] - src[0]) * ease; n.y = src[1] + (dst[1] - src[1]) * ease;
        n.yOffset = Math.abs(Math.sin(p * Math.PI * 6 + i * 0.7)) * 22 * (1 - 0.5 * ease);
      }
      setCutCameraOrbit(FINALE_STAGE_X, FINALE_STAGE_Z, -38 + 74 * ease, 365, 148);
      updateFxParticles(dtMs, false);
    } else if (cutsceneIndex === 3) {
      blackoutFactor = 1.8; bossCorrupted = false; placeFinaleNpcs(true);
      bossYOffset = Math.abs(Math.sin(elapsedMs * 0.007)) * 24;
      setCutCameraOrbit(FINALE_STAGE_X, FINALE_STAGE_Z, 36 - 60 * p, 345 + 50 * p, 132 + 36 * p);
      fxSpawnAccumMs += dtMs;
      if (fxSpawnAccumMs >= 650) {
        fxSpawnAccumMs = 0;
        spawnFireworkBurst(FINALE_STAGE_X + (Math.random() - 0.5) * 320, 160 + Math.random() * 45, FINALE_STAGE_Z + (Math.random() - 0.5) * 140, 14);
      }
      updateFxParticles(dtMs, false);
    } else {
      blackoutFactor = 1.8; bossCorrupted = false; placeFinaleNpcs(true);
      bossYOffset = Math.abs(Math.sin(elapsedMs * 0.007)) * 24;
      setCutCameraOrbit(FINALE_STAGE_X, FINALE_STAGE_Z, -24 + 50 * p, 390 + 40 * p, 155 + 20 * p);
      fxSpawnAccumMs += dtMs;
      if (fxSpawnAccumMs >= 700) {
        fxSpawnAccumMs = 0;
        spawnFireworkBurst(FINALE_STAGE_X + (Math.random() - 0.5) * 340, 170 + Math.random() * 45, FINALE_STAGE_Z + (Math.random() - 0.5) * 140, 14);
      }
      updateFxParticles(dtMs, false);
    }
  }
  function updateFinaleVictoryBackdrop(dtMs) {
    blackoutFactor = 1.8; lightTintR = 1; lightTintG = 0.98; lightTintB = 0.86;
    bossCorrupted = false; bossJitterX = 0; bossJitterZ = 0; bossScale = 1;
    bossYOffset = Math.abs(Math.sin(elapsedMs * 0.007)) * 22;
    placeFinaleNpcs(true);
    setCutCameraOrbit(FINALE_STAGE_X, FINALE_STAGE_Z, Math.sin(elapsedMs * 0.0005) * 32, 415, 168);
    fxSpawnAccumMs += dtMs;
    if (fxSpawnAccumMs >= 950) {
      fxSpawnAccumMs = 0;
      spawnFireworkBurst(FINALE_STAGE_X + (Math.random() - 0.5) * 300, 165 + Math.random() * 40, FINALE_STAGE_Z + (Math.random() - 0.5) * 120, 10);
    }
    updateFxParticles(dtMs, false);
  }

  function startCutscene(id) {
    cutsceneId = id; cutsceneIndex = 0; cutsceneStepTimeMs = 0; dialogueReveal = 0;
    bossYOffset = 0; bossScale = 1; bossJitterX = 0; bossJitterZ = 0; dangerProximity = 0; cameraShake = 0; fxSpawnAccumMs = 0; fxParticles.length = 0;
    for (const n of npcs) n.yOffset = 0;
    currentCutscene = [];
    if (id === 0) {
      currentCutscene.push(
        { speaker: "ДЯДЯ ШНЮК", portraitKey: "shnuk_happy",
          text: "Добро пожаловать в нашу Школу под Ивой! Сегодня мы с Лунтиком научим тебя писать стихи и печь пироги!",
          camX: spawnBX, camY: 150, camZ: spawnBY + 340, camYaw: 0, corrupted: false, glitchSfx: false, tint: [1, 0.96, 0.85] },
        { speaker: "РАССКАЗЧИК", portraitKey: "luntik",
          text: "Всё было прекрасно... пока под корнями старой Ивы не открылась белая трещина [ERR_NULL]!",
          camX: spawnBX - 90, camY: 150, camZ: spawnBY + 280, camYaw: 12, corrupted: false, glitchSfx: true, tint: [0.7, 0.7, 0.9] },
        { speaker: "NULL SNUK", portraitKey: "roma",
          text: "АААГХ!! МОЁ ЛИЦО!.. БЕГИТЕ ИЗ ШКОЛЫ!! ПУСТОТА ЗАХВАТИЛА КОРИДОРЫ... ОНА ИДЁТ ЗА ТОБОЙ!!",
          camX: spawnBX, camY: 150, camZ: spawnBY + 230, camYaw: 0, corrupted: true, glitchSfx: true, tint: [1, 0.5, 0.5] }
      );
    } else if (id === 1) {
      const c0 = findSafeCamOrbit(playerX, playerY, 170), c1 = findSafeCamOrbit(bossX, bossY, 260);
      currentCutscene.push(
        { speaker: "КУЗЯ", portraitKey: "kuzya",
          text: "КРУТО! Все 3 Якоря Памяти собраны! Я взломал для тебя пушку «АНТИ-NULL БФГ»!",
          camX: c0[0], camY: 150, camZ: c0[1], camYaw: c0[2], corrupted: true, glitchSfx: false, tint: [0.9, 0.95, 1] },
        { speaker: "NULL SNUK", portraitKey: "roma",
          text: "НЕТ!! ТЫ НЕ ОЧИСТИШЬ МОЙ РАЗУМ! СФЕРЫ ПУСТОТЫ, К БОЮ!!",
          camX: c1[0], camY: 150, camZ: c1[1], camYaw: c1[2], corrupted: true, glitchSfx: true, tint: [1, 0.35, 0.35] }
      );
    } else {
      bossX = FINALE_STAGE_X; bossY = FINALE_STAGE_Z;
      for (const n of npcs) { const st = npcFinaleStart(n.id); n.x = st[0]; n.y = st[1]; n.yOffset = 0; }
      currentCutscene.push(
        { speaker: "NULL SNUK", portraitKey: "roma",
          text: "НЕТ!! ЯКОРЯ ПАМЯТИ... БЕЛЫЙ ШУМ РАССЫПАЕТСЯ!! ААААГХ—!!",
          camX: FINALE_STAGE_X, camY: 158, camZ: FINALE_STAGE_Z + 340, camYaw: 0, corrupted: true, glitchSfx: true, tint: [0.95, 0.55, 0.75] },
        { speaker: "ДЯДЯ ШНЮК", portraitKey: "shnuk_happy",
          text: "Фух... пустота исчезла! Мои очки, улыбка и стихи вернулись! Спасибо, что спас нашу школу!",
          camX: FINALE_STAGE_X, camY: 150, camZ: FINALE_STAGE_Z + 280, camYaw: 0, corrupted: false, glitchSfx: false, tint: [1, 0.96, 0.82] },
        { speaker: "ЛУНТИК", portraitKey: "luntik",
          text: "ДЯДЯ ШНЮК!! Ты вернулся! Мы все прибежали — знали, что ты не злой!",
          camX: FINALE_STAGE_X, camY: 148, camZ: FINALE_STAGE_Z + 365, camYaw: 0, corrupted: false, glitchSfx: false, tint: [1, 0.96, 0.85] },
        { speaker: "БАБА КАПА И ШЕР", portraitKey: "baba_kapa",
          text: "УРА! Генерал Шер отменяет тревогу — всем праздничный малиновый пирог и салют!",
          camX: FINALE_STAGE_X, camY: 150, camZ: FINALE_STAGE_Z + 370, camYaw: 0, corrupted: false, glitchSfx: false, tint: [1, 0.95, 0.80] },
        { speaker: "ДЯДЯ ШНЮК", portraitKey: "shnuk_happy",
          text: "Ты настоящий герой Школы под Ивой! Пустота побеждена навсегда!",
          camX: FINALE_STAGE_X, camY: 165, camZ: FINALE_STAGE_Z + 410, camYaw: 0, corrupted: false, glitchSfx: false, tint: [1, 0.98, 0.86] }
      );
    }
    cutsceneTotalSteps = Math.max(1, currentCutscene.length);
    applyCutsceneStep();
    screenState = SCREEN_CUTSCENE;
  }

  function applyCutsceneStep() {
    const st = currentCutscene[cutsceneIndex];
    if (!st) return;
    cutsceneStepTimeMs = 0;
    cutsceneStepDurationMs = cutsceneId === 2 ? FINALE_DURATIONS_MS[Math.min(cutsceneIndex, FINALE_DURATIONS_MS.length - 1)] : 5000;
    bossCorrupted = st.corrupted;
    if (st.glitchSfx) {
      playSfx("sfx_glitch");
      flashColor = "255,255,255"; flashAlpha = 0.7; cameraShake = 0.8;
    }
    if (cutsceneId === 2) {
      if (cutsceneIndex === 1) {
        flashColor = "255,244,194"; flashAlpha = 1.0; cameraShake = 0.85;
        playSfx("sfx_bfg"); playSfx("sfx_pickup");
        spawnFireworkBurst(FINALE_STAGE_X, 145, FINALE_STAGE_Z, 28);
      } else if (cutsceneIndex === 4) {
        playSfx("sfx_victory");
        spawnFireworkBurst(FINALE_STAGE_X, 185, FINALE_STAGE_Z, 24);
      }
    }
    updateCutsceneChoreography(0);
  }

  function finishCutscene() {
    if (cutsceneId === 0) {
      bossCorrupted = true; screenState = SCREEN_PLAYING;
      showBanner("ЗАДАНИЕ", "Поговори с Лунтиком и собери 3 Якоря Памяти! Беги от NULL SNUK!", false, 6000);
    } else if (cutsceneId === 1) {
      screenState = SCREEN_PLAYING;
      if (!weaponUnlocked[WEP_BFG]) { weaponUnlocked[WEP_BFG] = true; currentWeapon = WEP_BFG; }
      bossPhase = Math.max(bossPhase, 2); bossStepDelayMs = 46;
      showBanner("АКТ II", "БФГ «АНТИ-NULL» активирован! Добей NULL SNUK!", false, 5500);
    } else {
      bossX = FINALE_STAGE_X; bossY = FINALE_STAGE_Z; bossCorrupted = false;
      bossYOffset = 0; bossScale = 1; bossJitterX = 0; bossJitterZ = 0;
      blackoutFactor = 1.8; lightTintR = 1; lightTintG = 0.98; lightTintB = 0.86;
      placeFinaleNpcs(false);
      if (fxParticles.length < 8) spawnFireworkBurst(FINALE_STAGE_X, 175, FINALE_STAGE_Z, 24);
      setCutCameraOrbit(FINALE_STAGE_X, FINALE_STAGE_Z, 0, 415, 168);
      playSfx("sfx_victory");
      screenState = SCREEN_VICTORY;
    }
  }

  function advanceCutscene() {
    const st = currentCutscene[cutsceneIndex];
    if (st && dialogueReveal < st.text.length - 1) dialogueReveal = st.text.length;
    else {
      cutsceneIndex++; dialogueReveal = 0;
      if (cutsceneIndex >= currentCutscene.length) finishCutscene();
      else applyCutsceneStep();
    }
  }

  function keypadPress(key) {
    if (key === "HACK") { unlockKeypadDoor("ВЗЛОМ СРАБОТАЛ (привет из Scary Uncle 3D)!"); return; }
    if (key === "C") { keypadInput = ""; return; }
    if (key === "CLOSE") { screenState = SCREEN_PLAYING; pendingKeypadDoor = null; return; }
    if (key === "OK") {
      if (keypadInput === "4242") unlockKeypadDoor("КОД 4242 ПРИНЯТ! Бункер открыт!");
      else { keypadInput = ""; playSfx("sfx_hurt"); showBanner("ЗАМОК", "Неверный код! Ищи подсказку в Офисе Шера или жми ВЗЛОМ.", true, 3000); }
      return;
    }
    if (keypadInput.length < 4) { keypadInput += key; playSfx("sfx_pickup"); }
  }

  function unlockKeypadDoor(msg) {
    if (pendingKeypadDoor) { pendingKeypadDoor.lockCode = 0; pendingKeypadDoor.open = true; pendingKeypadDoor.timer = 900; }
    pendingKeypadDoor = null; keypadInput = ""; screenState = SCREEN_PLAYING;
    playSfx("sfx_door");
    showBanner("БУНКЕР", msg, false, 4500);
  }

  function rectOverlap(l1, t1, r1, b1, l2, t2, r2, b2) {
    return l1 < r2 && r1 > l2 && t1 < b2 && b1 > t2;
  }

  function collidesEntity(px, py, halfSize, checkDoors) {
    const l = px - halfSize, t = py - halfSize, r = px + halfSize, b = py + halfSize;
    for (let i = 0; i < solidWalls.length; i++) {
      const w = solidWalls[i];
      if (l < w.maxX && r > w.minX && t < w.maxY && b > w.minY) return true;
    }
    if (checkDoors) {
      for (let i = 0; i < doors.length; i++) {
        const d = doors[i];
        if (!d.open && l < d.maxX && r > d.minX && t < d.maxY && b > d.minY) return true;
      }
    }
    return false;
  }

  function findAimedDoor(px, py, fwdX, fwdY) {
    for (let i = 0; i < doors.length; i++) {
      const d = doors[i];
      for (let dist = 16; dist <= 185; dist += 12) {
        const sx = px + fwdX * dist, sy = py + fwdY * dist;
        if (sx + 6 > d.minX && sx - 6 < d.maxX && sy + 6 > d.minY && sy - 6 < d.maxY) return d;
      }
    }
    return null;
  }

  function findNearNpc(px, py) {
    let best = null, bestD2 = 210 * 210;
    for (const n of npcs) {
      const d2 = (n.x - px) ** 2 + (n.y - py) ** 2;
      if (d2 < bestD2) { bestD2 = d2; best = n; }
    }
    return best;
  }

  function activateBossHunt() {
    if (bossPhase >= 1) return;
    bossPhase = 1; bossCorrupted = true;
    if (!musicStarted) { musicStarted = true; playMusic(); }
    showBanner("NULL SNUK", "ОХОТА НАЧАЛАСЬ!! Я НАЙДУ ТЕБЯ В ЛЮБОМ КЛАССЕ!", true, 4500);
  }

  function fireCurrentWeapon(fwdX, fwdY, rightX, rightY) {
    weaponRecoil = 1.0; muzzleFlashMs = 70;
    if (currentWeapon === WEP_PREDME) {
      weaponCooldownMs = 450;
      projectiles.push({ fromEnemy: false, weaponType: WEP_PREDME, x: playerX, y: playerY, vx: fwdX * 26, vy: fwdY * 26, lifeMs: 2200, dmg: 20, alive: true });
      playSfx("sfx_predme");
    } else if (currentWeapon === WEP_SHOTGUN) {
      weaponCooldownMs = 750; cameraShake = Math.max(cameraShake, 0.35);
      for (let i = -2; i <= 2; i++) {
        const sp = i * 0.08;
        projectiles.push({
          fromEnemy: false, weaponType: WEP_SHOTGUN, x: playerX, y: playerY,
          vx: (fwdX * Math.cos(sp) - fwdY * Math.sin(sp)) * 30,
          vy: (fwdX * Math.sin(sp) + fwdY * Math.cos(sp)) * 30,
          lifeMs: 1300, dmg: 14, alive: true
        });
      }
      playSfx("sfx_shotgun");
    } else if (currentWeapon === WEP_RIFLE) {
      weaponCooldownMs = 150;
      projectiles.push({ fromEnemy: false, weaponType: WEP_RIFLE, x: playerX + rightX * 8, y: playerY + rightY * 8, vx: fwdX * 38, vy: fwdY * 38, lifeMs: 1700, dmg: 16, alive: true });
      playSfx("sfx_rifle");
    } else {
      weaponCooldownMs = 1100; cameraShake = Math.max(cameraShake, 0.65);
      projectiles.push({ fromEnemy: false, weaponType: WEP_BFG, x: playerX, y: playerY, vx: fwdX * 24, vy: fwdY * 24, lifeMs: 2600, dmg: 90, alive: true });
      playSfx("sfx_bfg");
    }
  }

  function triggerBfgExplosion(ex, ey) {
    playSfx("sfx_bfg"); flashColor = "102,255,255"; flashAlpha = 0.45; cameraShake = Math.max(cameraShake, 0.8);
    for (const mob of mobs) {
      if (mob.alive && Math.hypot(mob.x - ex, mob.y - ey) < 320) { mob.alive = false; bugsDefeated++; }
    }
    if (Math.hypot(bossX - ex, bossY - ey) < 320) damageBoss(35, 1600);
  }

  function damageBoss(dmg, stunMs) {
    if (bossPhase === 4) return;
    activateBossHunt();
    bossHp = Math.max(0, bossHp - dmg);
    bossStunMs = Math.max(bossStunMs, stunMs);
    if (bossHp <= 200 && bossPhase < 2) {
      bossPhase = 2; bossStepDelayMs = 46;
      showBanner("NULL SNUK", "ФАЗА 2! СФЕРЫ ПУСТОТЫ И МОИ ТЕНИ РАЗОРВУТ ТЕБЯ!", true, 5000);
    }
    if (bossHp <= 100 && bossPhase < 3) {
      bossPhase = 3; bossStepDelayMs = 36; storyAct = 3;
      questText = "ФИНАЛ: Добей NULL SNUK во тьме!";
      showBanner("NULL SNUK", "ФАЗА 3: ГАСНЕТ СВЕТ!! ТЫ НЕ ВЫБЕРЕШЬСЯ ИЗ ПОДВАЛА!!", true, 5500);
    }
    if (bossHp <= 0) {
      bossPhase = 4; bossCorrupted = false; bossStunMs = 0; inputFiring = false;
      mobs.length = 0; projectiles.length = 0;
      stopMusic(); startCutscene(2);
    }
  }

  function performBossAbility() {
    const dx = playerX - bossX, dy = playerY - bossY, dist = Math.max(1, Math.hypot(dx, dy));
    const count = bossPhase === 3 ? 3 : 1;
    for (let i = 0; i < count; i++) {
      const ang = count === 1 ? 0 : (i - 1) * 0.22;
      projectiles.push({
        fromEnemy: true, weaponType: 4, x: bossX, y: bossY,
        vx: ((dx / dist) * Math.cos(ang) - (dy / dist) * Math.sin(ang)) * 15,
        vy: ((dx / dist) * Math.sin(ang) + (dy / dist) * Math.cos(ang)) * 15,
        lifeMs: 3500, dmg: 18, alive: true
      });
    }
    if (mobs.length < 9 && Math.random() < 0.45) {
      mobs.push({ x: bossX + (Math.random() - 0.5) * 160, y: bossY + (Math.random() - 0.5) * 160, hp: 1, alive: true, isClone: true, hitFlashMs: 0 });
    }
  }

  function damagePlayer(dmg) {
    if (playerHurtIframesMs > 0) return;
    playerHurtIframesMs = 650; playerHp = Math.max(0, playerHp - dmg);
    flashColor = "255,34,34"; flashAlpha = 0.5; cameraShake = 0.55;
    playSfx("sfx_hurt");
    if (playerHp <= 0) { stopMusic(); screenState = SCREEN_GAMEOVER; }
  }

  function interactWithNpc(npc) {
    const msg = npc.talked ? npc.d2 : npc.d1;
    if (!npc.talked) {
      npc.talked = true;
      if (npc.id === "kapa") { playerHp = MAX_PLAYER_HP; weaponUnlocked[WEP_SHOTGUN] = true; currentWeapon = WEP_SHOTGUN; }
      else if (npc.id === "sher") { weaponUnlocked[WEP_RIFLE] = true; currentWeapon = WEP_RIFLE; }
      else if (npc.id === "kuzya" && anchorsCollected >= 3) { weaponUnlocked[WEP_BFG] = true; currentWeapon = WEP_BFG; }
    }
    dialogueFreezeMs = Math.max(dialogueFreezeMs, 4500);
    playSfx("sfx_pickup");
    showBanner(npc.name, msg, false, 6500);
  }

  function collectPickup(pk) {
    pk.collected = true;
    if (pk.kind === 0) {
      anchorsCollected++; activateBossHunt(); playSfx("sfx_pickup");
      flashColor = "136,238,255"; flashAlpha = 0.45;
      if (anchorsCollected === 1) startStorySequence(1);
      else if (anchorsCollected === 2) startStorySequence(3);
      else if (anchorsCollected >= 3) {
        storyAct = 2; questText = `ГЛАВА 4: Подвал Undertale!`; startStorySequence(5);
      }
    } else if (pk.kind === 1) {
      weaponUnlocked[WEP_SHOTGUN] = true; currentWeapon = WEP_SHOTGUN; playSfx("sfx_pickup");
      showBanner("НОВОЕ ОРУЖИЕ", "Подобран Малиновый Дробовик Варенья!", false, 4000);
    } else if (pk.kind === 2) {
      weaponUnlocked[WEP_RIFLE] = true; currentWeapon = WEP_RIFLE; playSfx("sfx_pickup");
      showBanner("НОВОЕ ОРУЖИЕ", "Подобран скорострельный Импульсник Шера!", false, 4000);
    } else if (pk.kind === 3) {
      weaponUnlocked[WEP_BFG] = true; currentWeapon = WEP_BFG; playSfx("sfx_pickup");
      showBanner("СУПЕРОРУЖИЕ!", "Найден АНТИ-NULL БФГ в Секретном Бункере!!", false, 5000);
    } else if (pk.kind === 4) {
      pk.respawnMs = 25000; playerHp = Math.min(MAX_PLAYER_HP, playerHp + 40); playSfx("sfx_pickup");
      showBanner("ПИРОГ", "Вкусный малиновый пирог Бабы Капы! +40 HP", false, 2500);
    } else if (pk.kind === 5) {
      notesFound++; dialogueFreezeMs = Math.max(dialogueFreezeMs, 4500); playSfx("sfx_pickup");
      const txt = NOTE_TEXTS[Math.max(0, Math.min(NOTE_TEXTS.length - 1, pk.id - 1))];
      showBanner(`ЗАПИСКА (${notesFound}/6)`, txt, false, 7000);
    }
  }

  function checkBossCatchPlayer() {
    if (bossPhase >= 1 && bossPhase <= 3 && bossStunMs <= 0 && dialogueFreezeMs <= 0 && screenState === SCREEN_PLAYING) {
      if (rectOverlap(playerX - 16, playerY - 16, playerX + 16, playerY + 16,
                      bossX - 24, bossY - 24, bossX + 24, bossY + 24)) {
        if (Math.random() < fnfTriggerChance) {
          startFnfBattle(0, 0);
          return true;
        }
        screenState = SCREEN_JUMPSCARE; jumpscareTimerMs = 650;
        stopMusic(); playSfx("sfx_jumpscare");
        return true;
      }
    }
    return false;
  }

  function startFnfBattle(songIdx, returnMode) {
    fnfSongIndex = songIdx || 0; fnfReturnMode = returnMode || 0;
    fnfBpm = fnfSongIndex === 1 ? 168 : 150;
    fnfTrackLabel = fnfSongIndex === 1 ? "MEGALO-SNUK (ENCORE) • 168 BPM" : "NULL RAP BATTLE • 150 BPM";
    preFnfPX = playerX; preFnfPY = playerY; preFnfBlackout = blackoutFactor;
    preFnfNpcs.length = 0;
    for (const n of npcs) preFnfNpcs.push([n.x, n.y]);

    bossX = FINALE_STAGE_X - 135; bossY = FINALE_STAGE_Z - 20;
    bossCorrupted = true; bossStunMs = 0; bossJitterX = 0; bossJitterZ = 0; bossYOffset = 0; bossScale = 1;
    bfX = FINALE_STAGE_X + 135; bfY = FINALE_STAGE_Z + 30; bfYOffset = 0;
    speakerX = FINALE_STAGE_X; speakerY = FINALE_STAGE_Z - 95;
    for (let i = 0; i < npcs.length; i++) {
      const dst = npcFinaleEnd(npcs[i].id);
      npcs[i].x = dst[0] + (i < 2 ? -65 : 65);
      npcs[i].y = FINALE_STAGE_Z - 140;
      npcs[i].yOffset = 0;
    }

    projectiles.length = 0; fxParticles.length = 0;
    inputMoveX = 0; inputMoveY = 0; inputFiring = false; inputSprint = false;
    fnfNotes.length = 0;
    const srcChart = fnfSongIndex === 1 ? fnfChart2 : fnfChart1;
    fnfSongDurationMs = fnfSongIndex === 1 ? fnfSong2Dur : fnfSong1Dur;
    if (srcChart.length > 0) {
      for (const t of srcChart) fnfNotes.push({ timeMs: t.timeMs, lane: t.lane, isPlayer: t.isPlayer, pitchIdx: t.pitchIdx, holdMs: t.holdMs, hit: false, missed: false });
    } else {
      for (let b = 0; b < 20; b++) {
        const t0 = 1600 + b * 1600, pl = (b % 2 === 1);
        for (let s = 0; s < 4; s++) fnfNotes.push({ timeMs: t0 + s * 400, lane: (b + s) & 3, isPlayer: pl, pitchIdx: (b + s * 2) & 7, holdMs: 0, hit: false, missed: false });
      }
      fnfSongDurationMs = 34000;
    }
    fnfSongTimeMs = 0; fnfHealth = 0.5; fnfScore = 0; fnfCombo = 0; fnfHits = 0; fnfMisses = 0;
    fnfJudgeText = fnfSongIndex === 1 ? "MEGALO-SNUK!" : "РЭП-БАТЛ!"; fnfJudgeColor = "#55ffff"; fnfJudgeTimerMs = 1300;
    fnfBeatPulse = 1; fnfLastBeatIdx = -1; fnfFocusTarget = 2;
    fnfBfPose = 0; fnfBfPoseTimerMs = 0; fnfSnukPose = 0; fnfSnukPoseTimerMs = 0;
    fnfResultState = 0; fnfResultTimerMs = 0;
    for (let i = 0; i < 4; i++) { fnfLaneHeld[i] = false; fnfLaneSplashMs[i] = 0; }
    blackoutFactor = 1.6; lightTintR = 0.85; lightTintG = 0.78; lightTintB = 1;
    flashColor = "102,255,255"; flashAlpha = 0.75; dangerProximity = 0; cameraShake = 0; fnfLookX = FINALE_STAGE_X;
    setCutCameraOrbit(FINALE_STAGE_X, FINALE_STAGE_Z - 10, 0, 395, 148);
    stopMusic(); playSfx("sfx_glitch"); playSfx("sfx_bf_hey");
    playMusicTrack(fnfSongIndex === 1 ? "audio/fnf_song2.wav" : "audio/fnf_inst.wav", false);
    screenState = SCREEN_FNF;
  }

  function fnfPressLane(lane) {
    if (lane < 0 || lane > 3 || screenState !== SCREEN_FNF || fnfResultState !== 0) return;
    fnfLaneHeld[lane] = true;
    let best = null, bestAbs = 168;
    for (const n of fnfNotes) {
      if (!n.isPlayer || n.hit || n.missed || n.lane !== lane) continue;
      const d = Math.abs(n.timeMs - fnfSongTimeMs);
      if (d <= bestAbs) { bestAbs = d; best = n; }
    }
    if (best) {
      best.hit = true; fnfHits++; fnfCombo++; fnfFocusTarget = 1; fnfBfPose = lane + 1; fnfBfPoseTimerMs = 280;
      playSfx(`bf_note_${best.pitchIdx}`);
      if (bestAbs <= 58) {
        fnfScore += 350 + Math.min(250, fnfCombo * 10); fnfHealth = Math.min(1, fnfHealth + 0.048);
        fnfJudgeText = "SICK!!"; fnfJudgeColor = "#44ffee"; fnfLaneSplashMs[lane] = 220;
        spawnFireworkBurst(bfX, 130, bfY, 5);
      } else if (bestAbs <= 112) {
        fnfScore += 200 + Math.min(150, fnfCombo * 5); fnfHealth = Math.min(1, fnfHealth + 0.026);
        fnfJudgeText = "GOOD!"; fnfJudgeColor = "#66ff66"; fnfLaneSplashMs[lane] = 150;
      } else {
        fnfScore += 75; fnfHealth = Math.min(1, fnfHealth + 0.010);
        fnfJudgeText = "BAD"; fnfJudgeColor = "#ffcc44";
      }
      fnfJudgeTimerMs = 550;
    } else {
      fnfCombo = 0; fnfScore = Math.max(0, fnfScore - 25); fnfHealth = Math.max(0, fnfHealth - 0.032);
      fnfBfPose = 5; fnfBfPoseTimerMs = 240; fnfJudgeText = "МИМО!"; fnfJudgeColor = "#ff5566"; fnfJudgeTimerMs = 450;
      playSfx("sfx_bf_miss");
    }
  }
  function fnfReleaseLane(lane) { if (lane >= 0 && lane <= 3) fnfLaneHeld[lane] = false; }

  function updateFnfBattle(dtMs) {
    updateFxParticles(dtMs, false);
    if (fnfJudgeTimerMs > 0) fnfJudgeTimerMs = Math.max(0, fnfJudgeTimerMs - dtMs);
    if (fnfBfPoseTimerMs > 0) { fnfBfPoseTimerMs -= dtMs; if (fnfBfPoseTimerMs <= 0) fnfBfPose = 0; }
    if (fnfSnukPoseTimerMs > 0) { fnfSnukPoseTimerMs -= dtMs; if (fnfSnukPoseTimerMs <= 0) fnfSnukPose = 0; }
    for (let i = 0; i < 4; i++) if (fnfLaneSplashMs[i] > 0) fnfLaneSplashMs[i] = Math.max(0, fnfLaneSplashMs[i] - dtMs);
    fnfBeatPulse = Math.max(0, fnfBeatPulse - dtMs * 0.0038);

    if (fnfResultState === 1) {
      fnfResultTimerMs -= dtMs; bfYOffset = Math.abs(Math.sin(elapsedMs * 0.01)) * 28;
      setCutCameraOrbit(FINALE_STAGE_X + 40, FINALE_STAGE_Z, 18, 325, 146);
      if (fnfResultTimerMs <= 0) finishFnfWin();
      return;
    }
    if (fnfResultState === 2) {
      fnfResultTimerMs -= dtMs; fnfBfPose = 5;
      setCutCameraOrbit(bfX, bfY, 22, 260, 138);
      if (fnfResultTimerMs <= 0) { stopMusic(); screenState = SCREEN_GAMEOVER; }
      return;
    }

    fnfSongTimeMs += dtMs;
    const mpos = getFnfPosMs();
    if (mpos > 0) {
      const diff = mpos - fnfSongTimeMs;
      if (diff > 35 && diff < 1500) fnfSongTimeMs += diff * 0.3;
      else if (diff < -45 && diff > -500) fnfSongTimeMs += diff * 0.15;
    }

    const beatIdx = Math.floor(fnfSongTimeMs / (60000 / Math.max(60, fnfBpm)));
    if (beatIdx !== fnfLastBeatIdx) { fnfLastBeatIdx = beatIdx; fnfBeatPulse = 1; }
    bfYOffset = fnfBeatPulse * 12; bossYOffset = fnfBeatPulse * 8;
    for (const n of npcs) n.yOffset = fnfBeatPulse * 18;

    lightTintR = (fnfFocusTarget === 0 ? 1 : 0.78) + 0.12 * fnfBeatPulse;
    lightTintG = 0.72 + 0.14 * Math.sin(fnfSongTimeMs * 0.004) + 0.10 * fnfBeatPulse;
    lightTintB = (fnfFocusTarget === 1 ? 1 : 0.88) + 0.12 * fnfBeatPulse;
    blackoutFactor = 1.6;

    for (const n of fnfNotes) {
      if (!n.isPlayer) {
        if (!n.hit && fnfSongTimeMs >= n.timeMs) {
          n.hit = true; fnfSnukPose = n.lane + 1; fnfSnukPoseTimerMs = 240; fnfFocusTarget = 0;
          bossJitterX = n.lane === 0 ? -12 : (n.lane === 3 ? 12 : 0);
          bossJitterZ = n.lane === 1 ? 10 : (n.lane === 2 ? -10 : 0);
          fnfHealth = Math.max(0.08, fnfHealth - 0.011);
        }
      } else if (!n.hit && !n.missed && fnfSongTimeMs > n.timeMs + 175) {
        n.missed = true; fnfMisses++; fnfCombo = 0; fnfFocusTarget = 1; fnfBfPose = 5; fnfBfPoseTimerMs = 300;
        fnfHealth = Math.max(0, fnfHealth - 0.085); fnfJudgeText = "MISS"; fnfJudgeColor = "#ff3344"; fnfJudgeTimerMs = 500;
        playSfx("sfx_bf_miss");
      }
    }
    if (fnfSnukPose === 0) { bossJitterX *= 0.8; bossJitterZ *= 0.8; }

    dangerProximity = 0; cameraShake = 0;
    const tx = fnfFocusTarget === 0 ? (bossX + 35) : (fnfFocusTarget === 1 ? (bfX - 35) : FINALE_STAGE_X);
    fnfLookX += (tx - fnfLookX) * 0.08;
    const ang = (fnfFocusTarget === 0 ? -24 : (fnfFocusTarget === 1 ? 24 : 0)) * Math.PI / 180;
    const dist = (fnfFocusTarget === 2 ? 395 : 350) - fnfBeatPulse * 3;
    cutCamX += (fnfLookX + Math.sin(ang) * dist - cutCamX) * 0.08;
    cutCamZ += (FINALE_STAGE_Z + Math.cos(ang) * dist - cutCamZ) * 0.08;
    cutCamY += (148 - cutCamY) * 0.08;
    cutCamYaw = Math.atan2(fnfLookX - cutCamX, -(FINALE_STAGE_Z - cutCamZ)) * 180 / Math.PI;

    if (fnfHealth <= 0) {
      fnfHealth = 0; fnfResultState = 2; fnfResultTimerMs = 1400; fnfJudgeText = "ПОРАЖЕНИЕ..."; fnfJudgeColor = "#ff3344"; fnfJudgeTimerMs = 2000;
      stopMusic(); playSfx("sfx_bf_miss"); return;
    }
    if (fnfSongTimeMs >= fnfSongDurationMs) {
      fnfResultState = 1; fnfResultTimerMs = 1600; fnfJudgeText = "ШНЮК ПЕРЕПЕТ!!"; fnfJudgeColor = "#44ff88"; fnfJudgeTimerMs = 2200;
      spawnFireworkBurst(FINALE_STAGE_X, 175, FINALE_STAGE_Z, 26);
      stopMusic(); playSfx("sfx_bf_hey"); playSfx("sfx_victory");
    }
  }

  function finishFnfWin() {
    playerX = preFnfPX; playerY = preFnfPY; playerVx = 0; playerVy = 0; playerHp = MAX_PLAYER_HP; playerHurtIframesMs = 2200;
    for (let i = 0; i < npcs.length && i < preFnfNpcs.length; i++) {
      npcs[i].x = preFnfNpcs[i][0]; npcs[i].y = preFnfNpcs[i][1]; npcs[i].yOffset = 0;
    }
    blackoutFactor = preFnfBlackout > 0.1 ? preFnfBlackout : 1;
    lightTintR = 1; lightTintG = 1; lightTintB = 1; bossYOffset = 0; bossScale = 1; bossJitterX = 0; bossJitterZ = 0;
    fxParticles.length = 0; bossPath = null; bossPathIdx = 0;

    if (quickPlayMode || fnfReturnMode === 3) {
      stopMusic(); screenState = SCREEN_VICTORY;
    } else if (fnfReturnMode === 1) {
      startStorySequence(4);
    } else if (fnfReturnMode === 2) {
      campaignChapter = 6; bossPhase = 4; bossCorrupted = false; mobs.length = 0; projectiles.length = 0;
      stopMusic(); startCutscene(2);
    } else {
      let bestD2 = -1, kx = spawnBX, ky = spawnBY;
      for (const fl of floors) {
        const d2 = (fl.x - playerX) ** 2 + (fl.z - playerY) ** 2;
        if (d2 > bestD2 && !collidesEntity(fl.x, fl.z, 24, true)) { bestD2 = d2; kx = fl.x; ky = fl.z; }
      }
      bossX = kx; bossY = ky;
      damageBoss(100, 8000);
      if (bossPhase < 4 && screenState !== SCREEN_CUTSCENE) {
        screenState = SCREEN_PLAYING;
        playMusic();
        showBanner("ФНФ ПОБЕДА!", `Шнюк оглушён рэпом (-100 HP)! Счёт: ${fnfScore}`, false, 5000);
      }
    }
  }

  function stepFixed60Hz() {
    const dtMs = 1000 / 60;
    elapsedMs += dtMs;
    if (flashAlpha > 0) flashAlpha = Math.max(0, flashAlpha - (1 / 60) * 2.1);
    if (cameraShake > 0) cameraShake = Math.max(0, cameraShake - (1 / 60) * 3.0);
    if (weaponRecoil > 0) weaponRecoil = Math.max(0, weaponRecoil - (1 / 60) * 5.0);
    if (muzzleFlashMs > 0) muzzleFlashMs = Math.max(0, muzzleFlashMs - dtMs);
    if (weaponCooldownMs > 0) weaponCooldownMs = Math.max(0, weaponCooldownMs - dtMs);
    if (playerHurtIframesMs > 0) playerHurtIframesMs = Math.max(0, playerHurtIframesMs - dtMs);
    if (bannerTimerMs > 0) { bannerTimerMs -= dtMs; if (bannerTimerMs <= 0) { bannerTimerMs = 0; bannerText = ""; } }

    if (screenState === SCREEN_MENU) { bossCorrupted = true; cameraYawDeg = (elapsedMs * 0.012) % 360; return; }
    if (screenState === SCREEN_STORY) {
      const st = currentStory[storyIndex], tgt = storyReplyOverride || (st ? st.text : "");
      if (storyReveal < tgt.length) storyReveal = Math.min(tgt.length, storyReveal + 1.8);
      return;
    }
    if (screenState === SCREEN_FNAF_WORLD) { updateFnafWorld(dtMs); return; }
    if (screenState === SCREEN_UNDERTALE) { updateUndertale(dtMs); return; }
    if (screenState === SCREEN_CUTSCENE) {
      cutsceneStepTimeMs += dtMs;
      const st = currentCutscene[cutsceneIndex];
      if (st) { dialogueReveal = Math.min(st.text.length, dialogueReveal + 1.6); [lightTintR, lightTintG, lightTintB] = st.tint; }
      updateCutsceneChoreography(dtMs);
      if (cutsceneId === 2 && cutsceneStepTimeMs >= cutsceneStepDurationMs) {
        cutsceneIndex++; dialogueReveal = 0;
        if (cutsceneIndex >= currentCutscene.length) finishCutscene(); else applyCutsceneStep();
      }
      return;
    }
    if (screenState === SCREEN_VICTORY) { updateFinaleVictoryBackdrop(dtMs); return; }
    if (screenState === SCREEN_FNF) { updateFnfBattle(dtMs); return; }
    if (screenState === SCREEN_KEYPAD || screenState === SCREEN_GAMEOVER) return;

    if (screenState === SCREEN_JUMPSCARE) {
      if (!crashed) {
        jumpscareTimerMs -= dtMs; cameraShake = 1.0;
        if (jumpscareTimerMs <= 0) {
          if (hardcoreCrash) {
            crashed = true; crashElapsedMs = 0;
            document.getElementById("crashScreen").style.display = "block";
            try { window.close(); } catch (_) {}
          } else {
            screenState = SCREEN_GAMEOVER;
          }
        }
      } else {
        crashElapsedMs += dtMs;
      }
      return;
    }

    playTimeSec += 1 / 60;
    const rad = cameraYawDeg * Math.PI / 180;
    const fwdX = Math.sin(rad), fwdY = -Math.cos(rad), rightX = Math.cos(rad), rightY = Math.sin(rad);

    let mx = inputMoveX, my = inputMoveY;
    const mag = Math.hypot(mx, my);
    if (mag > 1) { mx /= mag; my /= mag; }
    if (mag > 0.1) walkBobPhase += (1 / 60) * (inputSprint ? 15 : 9);

    const accel = inputSprint ? 4.8 : 1.15;
    playerVx = (playerVx + (fwdX * my + rightX * mx) * accel) * 0.84;
    playerVy = (playerVy + (fwdY * my + rightY * mx) * accel) * 0.84;
    if (Math.abs(playerVx) < 0.01) playerVx = 0;
    if (Math.abs(playerVy) < 0.01) playerVy = 0;

    const maxStep = Math.max(Math.abs(playerVx), Math.abs(playerVy));
    const subSteps = Math.max(1, Math.ceil(maxStep / 10));
    let stepX = playerVx / subSteps, stepY = playerVy / subSteps;
    for (let s = 0; s < subSteps; s++) {
      if (stepX !== 0) { if (!collidesEntity(playerX + stepX, playerY, 16, true)) playerX += stepX; else { playerVx = 0; stepX = 0; } }
      if (stepY !== 0) { if (!collidesEntity(playerX, playerY + stepY, 16, true)) playerY += stepY; else { playerVy = 0; stepY = 0; } }
    }
    playerX = Math.max(16, Math.min(FRAME_W - 16, playerX));
    playerY = Math.max(16, Math.min(FRAME_H - 16, playerY));

    if (pendingCycleWeapon) {
      pendingCycleWeapon = false;
      for (let k = 1; k <= 4; k++) {
        const cand = (currentWeapon + k) % 4;
        if (weaponUnlocked[cand]) {
          currentWeapon = cand; playSfx("sfx_pickup");
          showBanner("ОРУЖИЕ", "Выбрано: " + WEP_NAMES[currentWeapon], false, 2000);
          break;
        }
      }
    }
    if (inputFiring && weaponCooldownMs <= 0) fireCurrentWeapon(fwdX, fwdY, rightX, rightY);

    aimedDoor = findAimedDoor(playerX, playerY, fwdX, fwdY);
    nearNpc = findNearNpc(playerX, playerY);
    if (pendingInteract) {
      pendingInteract = false;
      if (nearNpc) interactWithNpc(nearNpc);
      else if (aimedDoor) {
        if (aimedDoor.lockCode > 0) { pendingKeypadDoor = aimedDoor; keypadInput = ""; screenState = SCREEN_KEYPAD; return; }
        aimedDoor.open = true; aimedDoor.timer = 500; playSfx("sfx_door");
      }
    }

    for (const d of doors) {
      if (d.lockCode === 0 && rectOverlap(bossX - 20, bossY - 24, bossX + 20, bossY + 24, d.minX, d.minY, d.maxX, d.maxY)) {
        d.open = true; d.timer = 500;
      }
      if (d.open) { d.timer -= 1.5; if (d.timer <= 0) { d.timer = 0; d.open = false; } }
    }

    for (const pk of pickups) {
      if (pk.collected) {
        if (pk.kind === 4 && pk.respawnMs > 0) { pk.respawnMs -= dtMs; if (pk.respawnMs <= 0) pk.collected = false; }
        continue;
      }
      if ((playerX - pk.x) ** 2 + (playerY - pk.y) ** 2 < 95 * 95) {
        collectPickup(pk);
        if (screenState !== SCREEN_PLAYING) return;
      }
    }

    for (let i = projectiles.length - 1; i >= 0; i--) {
      if (i >= projectiles.length) continue;
      const pr = projectiles[i];
      if (!pr || !pr.alive || (pr.lifeMs -= dtMs) <= 0) { projectiles.splice(i, 1); continue; }
      pr.x += pr.vx; pr.y += pr.vy;
      if (collidesEntity(pr.x, pr.y, 10, true)) {
        if (pr.weaponType === WEP_BFG) triggerBfgExplosion(pr.x, pr.y);
        if (screenState !== SCREEN_PLAYING || bossPhase === 4) return;
        if (i < projectiles.length) projectiles.splice(i, 1);
        continue;
      }
      if (pr.fromEnemy) {
        if (Math.hypot(pr.x - playerX, pr.y - playerY) < 42) {
          damagePlayer(pr.dmg);
          if (screenState !== SCREEN_PLAYING) return;
          if (i < projectiles.length) projectiles.splice(i, 1);
        }
      } else {
        let hit = false;
        for (const other of projectiles) {
          if (other.fromEnemy && other.alive && Math.hypot(pr.x - other.x, pr.y - other.y) < 46) { other.alive = false; hit = true; }
        }
        for (const mob of mobs) {
          if (mob.alive && Math.hypot(pr.x - mob.x, pr.y - mob.y) < 62) {
            mob.hp -= pr.dmg; mob.hitFlashMs = 150;
            if (mob.hp <= 0) { mob.alive = false; bugsDefeated++; }
            hit = true; break;
          }
        }
        if (!hit && Math.hypot(pr.x - bossX, pr.y - bossY) < 88) {
          damageBoss(pr.dmg, pr.weaponType === WEP_PREDME ? 1200 : (pr.weaponType === WEP_BFG ? 1800 : 250));
          if (screenState !== SCREEN_PLAYING || bossPhase === 4) return;
          hit = true;
        }
        if (hit) {
          if (pr.weaponType === WEP_BFG) {
            triggerBfgExplosion(pr.x, pr.y);
            if (screenState !== SCREEN_PLAYING || bossPhase === 4) return;
          } else {
            playSfx("sfx_hit");
          }
          if (i < projectiles.length) projectiles.splice(i, 1);
        }
      }
    }

    if (dialogueFreezeMs > 0) dialogueFreezeMs = Math.max(0, dialogueFreezeMs - dtMs);
    if (screenState === SCREEN_PLAYING && dialogueFreezeMs <= 0) {
      for (let i = mobs.length - 1; i >= 0; i--) {
        const mob = mobs[i];
        if (!mob.alive) { mobs.splice(i, 1); continue; }
        if (mob.hitFlashMs > 0) mob.hitFlashMs = Math.max(0, mob.hitFlashMs - dtMs);
        const dx = playerX - mob.x, dy = playerY - mob.y, dist = Math.hypot(dx, dy);
        if (dist < 1400 && dist > 1) {
          const spd = mob.isClone ? 6.2 : 4.2;
          const nx = mob.x + (dx / dist) * spd, ny = mob.y + (dy / dist) * spd;
          if (!collidesEntity(nx, mob.y, 18, false)) mob.x = nx;
          if (!collidesEntity(mob.x, ny, 18, false)) mob.y = ny;
        }
        if (dist < 48) {
          if (mob.isClone) {
            mob.alive = false; damagePlayer(10);
            if (screenState !== SCREEN_PLAYING) return;
            playSfx("sfx_glitch"); showBanner("ГАЛЛЮЦИНАЦИЯ", "Это был фейковый клон Шнюка!", true, 2200);
          } else {
            damagePlayer(12);
            if (screenState !== SCREEN_PLAYING) return;
          }
        }
      }

      if (bossPhase === 0) { headstartMs -= dtMs; if (headstartMs <= 0) activateBossHunt(); }
      if (bossStunMs > 0) {
        bossStunMs = Math.max(0, bossStunMs - dtMs);
        bossJitterX = Math.sin(elapsedMs * 0.09) * 16; bossJitterZ = Math.cos(elapsedMs * 0.11) * 16;
      } else { bossJitterX = 0; bossJitterZ = 0; }

      if (bossPhase >= 1 && bossPhase <= 3 && bossStunMs <= 0) {
        pathRecalcMs += dtMs;
        if (pathRecalcMs >= 550) {
          pathRecalcMs -= 550;
          bossPath = findPath((bossX / CELL) | 0, (bossY / CELL) | 0, (playerX / CELL) | 0, (playerY / CELL) | 0);
          bossPathIdx = 0;
        }
        if (bossPath && bossPathIdx < bossPath.length) {
          bossStepAccMs += dtMs;
          while (bossStepAccMs >= bossStepDelayMs && bossPathIdx < bossPath.length) {
            bossStepAccMs -= bossStepDelayMs;
            const cell = bossPath[bossPathIdx++];
            bossX = (cell % GRID_W) * CELL + CELL * 0.5;
            bossY = ((cell / GRID_W) | 0) * CELL + CELL * 0.5;
            if (checkBossCatchPlayer()) return;
          }
        }
        if ((bossBugSpawnMs -= dtMs) <= 0) {
          bossBugSpawnMs = bossPhase === 3 ? 7500 : 11000;
          if (mobs.length < 10) mobs.push({ x: bossX, y: bossY, hp: 40, alive: true, isClone: false, hitFlashMs: 0 });
        }
        if (bossPhase >= 2 && (bossAbilityMs -= dtMs) <= 0) {
          bossAbilityMs = bossPhase === 3 ? 3000 : 4400;
          performBossAbility();
        }
      }
      if (checkBossCatchPlayer()) return;
    }

    const distBoss = Math.hypot(playerX - bossX, playerY - bossY);
    dangerProximity = (bossPhase >= 1 && bossPhase <= 3 && bossStunMs <= 0) ? Math.max(0, Math.min(1, (800 - distBoss) / 700)) : 0;

    if (fullbright) { lightTintR = 1; lightTintG = 1; lightTintB = 1; blackoutFactor = 1.8; }
    else if (bossPhase === 3) {
      blackoutCycleMs += dtMs;
      const p = 0.5 + 0.5 * Math.sin(blackoutCycleMs * 0.0025);
      blackoutFactor = 0.25 + 0.55 * p; lightTintR = 1; lightTintG = 0.45 + 0.2 * p; lightTintB = 0.45 + 0.2 * p;
    } else if (bossPhase >= 1) {
      blackoutFactor = 1;
      const p = 0.5 + 0.5 * Math.sin(elapsedMs * 0.006);
      lightTintR = 1; lightTintG = 0.78 + 0.14 * p - dangerProximity * 0.25; lightTintB = 0.78 + 0.14 * p - dangerProximity * 0.28;
    } else { blackoutFactor = 1; lightTintR = 1; lightTintG = 1; lightTintB = 1; }

    // Compass
    let tx = 0, ty = 0, found = false;
    if (anchorsCollected < 3) {
      let best = Infinity;
      for (const pk of pickups) {
        if (!pk.collected && pk.kind === 0) {
          const d2 = (pk.x - playerX) ** 2 + (pk.y - playerY) ** 2;
          if (d2 < best) { best = d2; tx = pk.x; ty = pk.y; found = true; }
        }
      }
      compassLabel = "ЯКОРЬ";
    } else { tx = bossX; ty = bossY; compassLabel = "NULL SNUK"; found = true; }
    hasCompassTarget = found;
    if (found) {
      compassDistanceM = Math.hypot(tx - playerX, ty - playerY) / 64;
      let rel = Math.atan2(tx - playerX, -(ty - playerY)) - rad;
      while (rel > Math.PI) rel -= Math.PI * 2;
      while (rel < -Math.PI) rel += Math.PI * 2;
      compassRelAngleRad = rel;
    }
  }

  // ===================== WEBGL RENDERER =====================
  const glCanvas = document.getElementById("glCanvas");
  const uiCanvas = document.getElementById("uiCanvas");
  const crashScreen = document.getElementById("crashScreen");
  const gl = glCanvas.getContext("webgl", { antialias: true, alpha: false, depth: true });
  const ctx = uiCanvas.getContext("2d");

  const VERT = `
    uniform mat4 uMVP;
    uniform mat4 uModel;
    attribute vec3 aPos;
    attribute vec3 aNorm;
    attribute vec2 aUv;
    varying vec2 vUv;
    varying vec3 vWorldPos;
    varying vec3 vWorldNorm;
    void main() {
      vec4 wp = uModel * vec4(aPos, 1.0);
      vWorldPos = wp.xyz; vWorldNorm = aNorm; vUv = aUv;
      gl_Position = uMVP * vec4(aPos, 1.0);
    }
  `;
  const FRAG = `
    precision highp float;
    uniform sampler2D uTex;
    uniform vec3 uLightPos;
    uniform vec3 uLightTint;
    uniform float uBlackout;
    uniform float uUnlit;
    varying vec2 vUv;
    varying vec3 vWorldPos;
    varying vec3 vWorldNorm;
    void main() {
      vec4 tex = texture2D(uTex, vUv);
      if (tex.a < 0.1) discard;
      if (uUnlit > 0.5) { gl_FragColor = vec4(tex.rgb * uLightTint, tex.a); return; }
      if (uBlackout > 1.5) { gl_FragColor = vec4(tex.rgb, tex.a); return; }
      vec3 diff = uLightPos - vWorldPos;
      vec3 diffK = diff * 0.001;
      float atten = 1.0 / max(dot(diffK, diffK) / max(0.2, uBlackout), 0.001);
      vec3 L = normalize(diff);
      vec3 N = normalize(vWorldNorm);
      float ndl = abs(dot(N, L));
      float ambient = 0.22 * min(1.0, uBlackout);
      float lit = clamp(ambient + atten * (0.2 + 0.8 * ndl), ambient, 1.0);
      gl_FragColor = vec4(tex.rgb * lit * uLightTint, tex.a);
    }
  `;

  function compile(t, s) { const sh = gl.createShader(t); gl.shaderSource(sh, s); gl.compileShader(sh); return sh; }
  const prog = gl.createProgram();
  gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERT));
  gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FRAG));
  gl.linkProgram(prog); gl.useProgram(prog);

  const aPos = gl.getAttribLocation(prog, "aPos"), aNorm = gl.getAttribLocation(prog, "aNorm"), aUv = gl.getAttribLocation(prog, "aUv");
  const uMVP = gl.getUniformLocation(prog, "uMVP"), uModel = gl.getUniformLocation(prog, "uModel");
  const uLightPos = gl.getUniformLocation(prog, "uLightPos"), uLightTint = gl.getUniformLocation(prog, "uLightTint");
  const uBlackout = gl.getUniformLocation(prog, "uBlackout"), uTex = gl.getUniformLocation(prog, "uTex"), uUnlit = gl.getUniformLocation(prog, "uUnlit");

  function matMul(a, b) {
    const o = new Float32Array(16);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++)
      o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
    return o;
  }
  function perspective(fovy, aspect, near, far) {
    const f = 1 / Math.tan(fovy * 0.5), nf = 1 / (near - far);
    return new Float32Array([f / aspect,0,0,0, 0,f,0,0, 0,0,(far+near)*nf,-1, 0,0,2*far*near*nf,0]);
  }
  function translation(x, y, z) { return new Float32Array([1,0,0,0, 0,1,0,0, 0,0,1,0, x,y,z,1]); }
  function rotationY(r) { const c = Math.cos(r), s = Math.sin(r); return new Float32Array([c,0,-s,0, 0,1,0,0, s,0,c,0, 0,0,0,1]); }

  async function loadMesh(name) {
    const buf = await (await fetch(`assets/meshes/${name}.mesh`)).arrayBuffer();
    const dv = new DataView(buf), vCount = dv.getInt32(0, false);
    const arr = new Float32Array(vCount * 8);
    for (let i = 0; i < arr.length; i++) arr[i] = dv.getFloat32(4 + i * 4, false);
    const vbo = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.bufferData(gl.ARRAY_BUFFER, arr, gl.STATIC_DRAW);
    return { vbo, vCount };
  }

  const loadedImgs = {};
  function loadTexture(name, repeat) {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        loadedImgs[name] = img;
        const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        const pow2 = (v) => (v & (v - 1)) === 0;
        const wrap = (repeat && pow2(img.width) && pow2(img.height)) ? gl.REPEAT : gl.CLAMP_TO_EDGE;
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
        resolve(tex);
      };
      img.src = `assets/textures/${name}.png`;
    });
  }

  const bbVbo = gl.createBuffer(), bbArr = new Float32Array(48), ID_MAT = translation(0, 0, 0);
  const CULL_SQ = 3400 * 3400;

  function bindAttrs(vbo) {
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.enableVertexAttribArray(aPos); gl.vertexAttribPointer(aPos, 3, gl.FLOAT, false, 32, 0);
    gl.enableVertexAttribArray(aNorm); gl.vertexAttribPointer(aNorm, 3, gl.FLOAT, false, 32, 12);
    gl.enableVertexAttribArray(aUv); gl.vertexAttribPointer(aUv, 2, gl.FLOAT, false, 32, 24);
  }

  function drawTilesStyle(mesh, tex, list, style, vp, cx, cz) {
    let bound = false;
    for (let i = 0; i < list.length; i++) {
      const it = list[i];
      if (it.style !== style || (it.x - cx) ** 2 + (it.z - cz) ** 2 > CULL_SQ) continue;
      if (!bound) { gl.bindTexture(gl.TEXTURE_2D, tex); bindAttrs(mesh.vbo); bound = true; }
      const m = translation(it.x, 0, it.z);
      gl.uniformMatrix4fv(uModel, false, m); gl.uniformMatrix4fv(uMVP, false, matMul(vp, m));
      gl.drawArrays(gl.TRIANGLES, 0, mesh.vCount);
    }
  }

  function drawTilesAll(mesh, tex, list, vp, cx, cz) {
    gl.bindTexture(gl.TEXTURE_2D, tex); bindAttrs(mesh.vbo);
    for (let i = 0; i < list.length; i++) {
      const it = list[i];
      if ((it.x - cx) ** 2 + (it.z - cz) ** 2 > CULL_SQ) continue;
      const m = translation(it.x, 0, it.z);
      gl.uniformMatrix4fv(uModel, false, m); gl.uniformMatrix4fv(uMVP, false, matMul(vp, m));
      gl.drawArrays(gl.TRIANGLES, 0, mesh.vCount);
    }
  }

  function drawBillboard(tex, cx, cy, cz, w, h, rx, rz, vp) {
    const hw = w * 0.5, hh = h * 0.5;
    const x0 = cx - rx * hw, z0 = cz - rz * hw, x1 = cx + rx * hw, z1 = cz + rz * hw;
    bbArr.set([
      x0, cy + hh, z0, 0, 0, 1, 0, 0,  x0, cy - hh, z0, 0, 0, 1, 0, 1,  x1, cy + hh, z1, 0, 0, 1, 1, 0,
      x0, cy - hh, z0, 0, 0, 1, 0, 1,  x1, cy - hh, z1, 0, 0, 1, 1, 1,  x1, cy + hh, z1, 0, 0, 1, 1, 0
    ]);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.bindBuffer(gl.ARRAY_BUFFER, bbVbo); gl.bufferData(gl.ARRAY_BUFFER, bbArr, gl.DYNAMIC_DRAW);
    bindAttrs(bbVbo);
    gl.uniformMatrix4fv(uModel, false, ID_MAT); gl.uniformMatrix4fv(uMVP, false, vp);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
  }

  // ===================== UI & CONTROLS =====================
  let joyCx = 0, joyCy = 0, joyR = 0, knobR = 0, knobX = 0, knobY = 0;
  let fireCx = 0, fireCy = 0, fireR = 0, useCx = 0, useCy = 0, useR = 0, wepCx = 0, wepCy = 0, wepR = 0;
  let sprCx = 0, sprCy = 0, sprR = 0, rstCx = 0, rstCy = 0, rstR = 0;
  let playRect = {}, hcRect = {}, fbRect = {}, fnfRect = {}, skipRect = {}, replayRect = {}, mmRect = {};
  let qFnf1Rect = {}, qFnf2Rect = {}, qFnafRect = {}, qUtRect = {};
  let choiceARect = {}, choiceBRect = {}, storyNextRect = {};
  const fwHeroRects = [{}, {}, {}, {}], fwSkillRects = [{}, {}, {}], fwEnemyRects = [{}, {}, {}];
  let fwParryRect = {}, fwOverdriveRect = {};
  let utBoxRect = {}, utBackRect = {}, utJumpRect = {};
  const utBtnRects = [{}, {}, {}, {}], utSubRects = [{}, {}, {}, {}];
  let utSoulId = null, utJoyId = null, utJumpId = null, utLastX = 0, utLastY = 0;
  let utJoyCx = 0, utJoyCy = 0, utJoyR = 0, utKnobX = 0, utKnobY = 0;
  const keypadRects = [];
  const KEYPAD_LABELS = ["1","2","3","4","5","6","7","8","9","C","0","OK","ВЗЛОМ","✕"];
  const FNF_COLS = ["#ff44cc", "#33eeff", "#44ff55", "#ff4444"];
  const FNF_RGB = ["255,68,204", "51,238,255", "68,255,85", "255,68,68"];
  const FNF_ARROWS = ["←", "↓", "↑", "→"];
  const fnfTouchLanes = new Map();
  let joyId = null, lookId = null, fireId = null, lastLookX = 0, sprintToggled = false;

  function resize() {
    const w = window.innerWidth, h = window.innerHeight;
    glCanvas.width = Math.min(1280, Math.round(w * (window.devicePixelRatio || 1)));
    glCanvas.height = Math.min(720, Math.round(h * (window.devicePixelRatio || 1)));
    uiCanvas.width = w; uiCanvas.height = h;
    const unit = Math.min(w, h);
    joyR = unit * 0.145; knobR = joyR * 0.42; joyCx = unit * 0.21; joyCy = h - unit * 0.23;
    if (joyId === null) { knobX = joyCx; knobY = joyCy; }
    fireR = unit * 0.115; fireCx = w - unit * 0.18; fireCy = h - unit * 0.21;
    useR = unit * 0.085; useCx = fireCx - fireR - useR - unit * 0.045; useCy = h - unit * 0.17;
    wepR = unit * 0.075; wepCx = fireCx; wepCy = fireCy - fireR - wepR - unit * 0.04;
    sprR = unit * 0.068; sprCx = useCx; sprCy = useCy - useR - sprR - unit * 0.04;
    const mmW = unit * 0.28, mmH = mmW * (FRAME_H / FRAME_W);
    mmRect = { x: w - mmW - unit * 0.025, y: unit * 0.025, w: mmW, h: mmH };
    rstR = unit * 0.042; rstCx = mmRect.x - rstR - unit * 0.025; rstCy = unit * 0.068;

    playRect = { x: w * 0.5 - unit * 0.44, y: h * 0.38, w: unit * 0.88, h: unit * 0.13 };
    const qw = unit * 0.255, qg = unit * 0.018, qx0 = w * 0.5 - (4 * qw + 3 * qg) * 0.5, qy = h * 0.545;
    qFnf1Rect = { x: qx0, y: qy, w: qw, h: unit * 0.095 };
    qFnf2Rect = { x: qx0 + qw + qg, y: qy, w: qw, h: unit * 0.095 };
    qFnafRect = { x: qx0 + 2 * (qw + qg), y: qy, w: qw, h: unit * 0.095 };
    qUtRect = { x: qx0 + 3 * (qw + qg), y: qy, w: qw, h: unit * 0.095 };
    const tw = unit * 0.34, th = unit * 0.09, ty = h * 0.72, tx0 = w * 0.5 - (3 * tw + 2 * qg) * 0.5;
    hcRect = { x: tx0, y: ty, w: tw, h: th };
    fbRect = { x: tx0 + tw + qg, y: ty, w: tw, h: th };
    fnfRect = { x: tx0 + 2 * (tw + qg), y: ty, w: tw, h: th };
    const cw = Math.min(w * 0.42, unit * 0.62);
    choiceARect = { x: w * 0.5 - cw - unit * 0.02, y: h * 0.52, w: cw, h: unit * 0.10 };
    choiceBRect = { x: w * 0.5 + unit * 0.02, y: h * 0.52, w: cw, h: unit * 0.10 };
    storyNextRect = { x: w - unit * 0.31, y: h - unit * 0.12, w: unit * 0.28, h: unit * 0.09 };
    const hw = w * 0.25, hh = h * 0.132, hx = w * 0.72, hy0 = h * 0.14, hGap = h * 0.148;
    for (let i = 0; i < 4; i++) fwHeroRects[i] = { x: hx, y: hy0 + i * hGap, w: hw, h: hh };
    const sw2 = w * 0.28, sg2 = w * 0.02, sy2 = h * 0.83, sx0 = w * 0.5 - (3 * sw2 + 2 * sg2) * 0.5;
    for (let i = 0; i < 3; i++) fwSkillRects[i] = { x: sx0 + i * (sw2 + sg2), y: sy2, w: sw2, h: h * 0.135 };
    fwParryRect = { x: w * 0.39, y: h * 0.67, w: w * 0.29, h: h * 0.12 };
    fwOverdriveRect = { x: w * 0.39, y: h * 0.54, w: w * 0.29, h: h * 0.11 };
    const bw2 = Math.min(w * 0.56, unit * 0.68), bh2 = Math.min(h * 0.34, unit * 0.45);
    utBoxRect = { x: w * 0.5 - bw2 * 0.5, y: h * 0.42, w: bw2, h: bh2 };
    utJoyCx = w * 0.13; utJoyCy = h * 0.60; utJoyR = unit * 0.135;
    if (utJoyId === null) { utKnobX = utJoyCx; utKnobY = utJoyCy; }
    const uw = w * 0.19, ug = w * 0.025, uy = h * 0.84, ux0 = w * 0.5 - (4 * uw + 3 * ug) * 0.5;
    for (let i = 0; i < 4; i++) utBtnRects[i] = { x: ux0 + i * (uw + ug), y: uy, w: uw, h: h * 0.12 };
    const subW = (bw2 - unit * 0.06) * 0.5, subH = unit * 0.095;
    for (let i = 0; i < 4; i++) utSubRects[i] = { x: utBoxRect.x + unit * 0.02 + (i % 2) * (subW + unit * 0.02), y: utBoxRect.y + unit * 0.03 + ((i / 2) | 0) * (subH + unit * 0.025), w: subW, h: subH };
    utBackRect = { x: utBoxRect.x + bw2 - unit * 0.22, y: utBoxRect.y + bh2 - unit * 0.08, w: unit * 0.20, h: unit * 0.065 };
    utJumpRect = { x: w * 0.80, y: h * 0.52, w: w * 0.17, h: h * 0.24 };
    skipRect = { x: w - unit * 0.3, y: unit * 0.05, w: unit * 0.25, h: unit * 0.09 };
    replayRect = { x: w * 0.5 - unit * 0.28, y: h * 0.68, w: unit * 0.56, h: unit * 0.13 };

    keypadRects.length = 0;
    const kw = unit * 0.14, kh = unit * 0.105, kg = unit * 0.018;
    const gx = w * 0.5 - (3 * kw + 2 * kg) * 0.5, gy = h * 0.31;
    for (let i = 0; i < 12; i++) keypadRects.push({ x: gx + (i % 3) * (kw + kg), y: gy + ((i / 3) | 0) * (kh + kg), w: kw, h: kh });
    keypadRects.push({ x: gx, y: gy + 4 * (kh + kg) + unit * 0.01, w: 2 * kw + kg, h: kh });
    keypadRects.push({ x: gx + 2 * (kw + kg), y: gy + 4 * (kh + kg) + unit * 0.01, w: kw, h: kh });
  }
  window.addEventListener("resize", resize);
  resize();

  function inR(x, y, r) { return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h; }
  function rRect(r, rad) {
    ctx.beginPath(); ctx.moveTo(r.x + rad, r.y);
    ctx.arcTo(r.x + r.w, r.y, r.x + r.w, r.y + r.h, rad);
    ctx.arcTo(r.x + r.w, r.y + r.h, r.x, r.y + r.h, rad);
    ctx.arcTo(r.x, r.y + r.h, r.x, r.y, rad);
    ctx.arcTo(r.x, r.y, r.x + r.w, r.y, rad); ctx.closePath();
  }
  function wrapLines(t, maxW) {
    const out = []; let cur = "";
    for (const wd of t.split(" ")) {
      const c = cur ? cur + " " + wd : wd;
      if (ctx.measureText(c).width <= maxW || !cur) cur = c; else { out.push(cur); cur = wd; }
    }
    if (cur) out.push(cur); return out;
  }

  function drawUI() {
    const w = uiCanvas.width, h = uiCanvas.height, unit = Math.min(w, h), sw = Math.max(2, unit * 0.005);
    ctx.clearRect(0, 0, w, h);

    if (screenState === SCREEN_MENU) {
      ctx.fillStyle = "rgba(8,10,20,0.72)"; ctx.fillRect(0, 0, w, h);
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillStyle = "#ff3868"; ctx.font = `bold ${Math.round(unit * 0.072)}px -apple-system, sans-serif`;
      ctx.fillText("NULL SNUK: MULTIVERSE EDITION", w * 0.5, h * 0.14);
      ctx.fillStyle = "#ffdd66"; ctx.font = `bold ${Math.round(unit * 0.032)}px -apple-system, sans-serif`;
      ctx.fillText("6 Глав • Scary Uncle 3D • FNF (2 песни) • FNaF World • UNDERTALE", w * 0.5, h * 0.22);
      ctx.fillStyle = "#99ffee"; ctx.font = `${Math.round(unit * 0.025)}px -apple-system, sans-serif`;
      ctx.fillText("Пощади Дядю Шнюка (ACT -> MERCY) для Истинной Пацифист-концовки!", w * 0.5, h * 0.28);

      const drawBtn = (r, bg, fg, lbl, fs) => {
        rRect(r, unit * 0.02); ctx.fillStyle = bg; ctx.fill();
        ctx.strokeStyle = fg; ctx.lineWidth = sw; ctx.stroke();
        ctx.fillStyle = "#fff"; ctx.font = `bold ${Math.round(fs)}px -apple-system, sans-serif`;
        ctx.fillText(lbl, r.x + r.w * 0.5, r.y + r.h * 0.5);
      };
      drawBtn(playRect, "#288cff", "#fff", "▶  НАЧАТЬ СЮЖЕТ (6 ГЛАВ)", unit * 0.042);
      drawBtn(qFnf1Rect, "#cc2890", "#ffaaff", "ФНФ 1 (150)", unit * 0.026);
      drawBtn(qFnf2Rect, "#8822ee", "#eeaaff", "ФНФ 2 (168)", unit * 0.026);
      drawBtn(qFnafRect, "#2299aa", "#88ffff", "FNaF World", unit * 0.026);
      drawBtn(qUtRect, "#222222", "#ffdd44", "UNDERTALE", unit * 0.026);
      drawBtn(hcRect, hardcoreCrash ? "#b82038" : "#2c344a", "#fff", hardcoreCrash ? "ХАРДКОР: ВКЛ" : "ХАРДКОР: ВЫКЛ", unit * 0.024);
      drawBtn(fbRect, fullbright ? "#24a058" : "#2c344a", "#fff", fullbright ? "ФУЛБРАЙТ: ВКЛ" : "ФУЛБРАЙТ: ВЫКЛ", unit * 0.024);
      drawBtn(fnfRect, fnfTriggerChance >= 0.5 ? "#cc2890" : "#2c344a", "#fff", `ШАНС ФНФ: ${Math.round(fnfTriggerChance * 100)}%`, unit * 0.024);
      return;
    }

    if (screenState === SCREEN_STORY) { drawStoryVN(w, h, unit, sw); return; }
    if (screenState === SCREEN_FNAF_WORLD) { drawFnafWorld(w, h, unit, sw); return; }
    if (screenState === SCREEN_UNDERTALE) { drawUndertale(w, h, unit, sw); return; }

    if (screenState === SCREEN_PLAYING && dangerProximity > 0.02) {
      ctx.strokeStyle = `rgba(235,20,20,${(dangerProximity * 0.68).toFixed(3)})`;
      ctx.lineWidth = unit * (0.04 + dangerProximity * 0.08);
      ctx.strokeRect(0, 0, w, h);
    }
    if (flashAlpha > 0.01) {
      ctx.fillStyle = `rgba(${flashColor},${Math.min(1, flashAlpha).toFixed(3)})`;
      ctx.fillRect(0, 0, w, h);
    }

    if (screenState === SCREEN_CUTSCENE) {
      const barH = unit * 0.065;
      ctx.fillStyle = "rgba(6,8,12,0.9)"; ctx.fillRect(0, 0, w, barH); ctx.fillRect(0, h - barH, w, barH);

      const badge = cutsceneId === 2
        ? `ФИНАЛЬНАЯ КАТСЦЕНА  ${cutsceneIndex + 1}/${Math.max(1, cutsceneTotalSteps)}`
        : (cutsceneId === 1 ? "АКТ II • ПРОБУЖДЕНИЕ" : "ПРОЛОГ • ШКОЛА ПОД ИВОЙ");
      const bRect = { x: unit * 0.04, y: barH + unit * 0.015, w: unit * 0.44, h: unit * 0.065 };
      rRect(bRect, unit * 0.018); ctx.fillStyle = "rgba(14,16,26,0.68)"; ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,0.6)"; ctx.lineWidth = sw; ctx.stroke();
      ctx.fillStyle = cutsceneId === 2 ? "#ffe16e" : "#b9dcff"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.font = `bold ${Math.round(unit * 0.025)}px -apple-system, sans-serif`;
      ctx.fillText(badge, bRect.x + bRect.w * 0.5, bRect.y + bRect.h * 0.5);

      rRect(skipRect, unit * 0.02); ctx.fillStyle = "rgba(30,30,40,0.65)"; ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,0.6)"; ctx.lineWidth = sw; ctx.stroke();
      ctx.fillStyle = "#fff"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.font = `bold ${Math.round(unit * 0.028)}px -apple-system, sans-serif`;
      ctx.fillText("ПРОПУСТИТЬ ⏭", skipRect.x + skipRect.w * 0.5, skipRect.y + skipRect.h * 0.5);

      const st = currentCutscene[cutsceneIndex];
      if (!st) return;
      const shown = st.text.slice(0, Math.min(st.text.length, Math.floor(dialogueReveal)));
      const boxW = w - unit * 0.14, boxH = unit * 0.23, bx = unit * 0.07, by = h - boxH - barH - unit * 0.015;
      rRect({ x: bx, y: by, w: boxW, h: boxH }, unit * 0.024);
      ctx.fillStyle = "rgba(14,14,22,0.82)"; ctx.fill(); ctx.stroke();

      let tLeft = bx + unit * 0.035;
      const pImg = loadedImgs[st.portraitKey];
      if (pImg) {
        const ps = boxH - unit * 0.045;
        ctx.drawImage(pImg, bx + unit * 0.022, by + unit * 0.022, ps, ps);
        tLeft = bx + unit * 0.05 + ps;
      }
      ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";
      ctx.font = `bold ${Math.round(unit * 0.029)}px -apple-system, sans-serif`;
      ctx.fillStyle = st.speaker.includes("NULL") ? "#ff4b4b" : "#ffdc69";
      ctx.fillText(st.speaker, tLeft, by + unit * 0.052);

      ctx.font = `${Math.round(unit * 0.026)}px -apple-system, sans-serif`; ctx.fillStyle = "#fff";
      let ty = by + unit * 0.095;
      for (const ln of wrapLines(shown, bx + boxW - tLeft - unit * 0.03)) { ctx.fillText(ln, tLeft, ty); ty += unit * 0.036; }
      ctx.textAlign = "right"; ctx.fillStyle = "#becdeb"; ctx.font = `${Math.round(unit * 0.021)}px -apple-system, sans-serif`;
      ctx.fillText(cutsceneId === 2 ? "Авто-показ • Тап для ускорения ▶" : "Нажми на экран ▶", bx + boxW - unit * 0.026, by + boxH - unit * 0.024);

      if (cutsceneId === 2 && cutsceneStepDurationMs > 0) {
        const prog = Math.max(0, Math.min(1, cutsceneStepTimeMs / cutsceneStepDurationMs));
        const bp = unit * 0.024, pw = boxW - bp * 2;
        ctx.fillStyle = "rgba(255,255,255,0.22)"; ctx.fillRect(bx + bp, by + boxH - unit * 0.011, pw, unit * 0.006);
        ctx.fillStyle = "#ffd746"; ctx.fillRect(bx + bp, by + boxH - unit * 0.011, pw * prog, unit * 0.006);
      }
      return;
    }

    if (screenState === SCREEN_KEYPAD) {
      ctx.fillStyle = "rgba(10,12,18,0.82)"; ctx.fillRect(0, 0, w, h);
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillStyle = "#ffdc5a"; ctx.font = `bold ${Math.round(unit * 0.048)}px -apple-system, sans-serif`;
      ctx.fillText("КОДОВЫЙ ЗАМОК (KEYPADLOCK)", w * 0.5, h * 0.11);
      ctx.fillStyle = "#6eff8c"; ctx.font = `bold ${Math.round(unit * 0.068)}px monospace`;
      ctx.fillText(keypadInput || "_ _ _ _", w * 0.5, h * 0.22);
      for (let i = 0; i < 14; i++) {
        const r = keypadRects[i]; rRect(r, 12);
        ctx.fillStyle = i === 12 ? "#b93737" : (i === 11 ? "#379b4b" : "#2a303e"); ctx.fill();
        ctx.strokeStyle = "rgba(255,255,255,0.6)"; ctx.lineWidth = sw; ctx.stroke();
        ctx.fillStyle = "#fff"; ctx.font = `bold ${Math.round(unit * 0.034)}px -apple-system, sans-serif`;
        ctx.fillText(KEYPAD_LABELS[i], r.x + r.w * 0.5, r.y + r.h * 0.5);
      }
      return;
    }

    if (screenState === SCREEN_JUMPSCARE) {
      ctx.fillStyle = "#190000"; ctx.fillRect(0, 0, w, h);
      const roma = loadedImgs["roma"];
      if (roma) {
        const sz = Math.max(w, h) * 0.85;
        ctx.drawImage(roma, w * 0.5 - sz * 0.5 + (Math.random() - 0.5) * 40, h * 0.5 - sz * 0.5 + (Math.random() - 0.5) * 40, sz, sz);
      }
      ctx.fillStyle = "#ff2828"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.font = `bold ${Math.round(unit * 0.095)}px monospace`; ctx.fillText("ERR_NULL_SNUK", w * 0.5, h * 0.5);
      return;
    }

    if (screenState === SCREEN_FNF) {
      drawFnfHud(w, h, unit, sw);
      return;
    }

    if (screenState === SCREEN_GAMEOVER || screenState === SCREEN_VICTORY) {
      const vic = screenState === SCREEN_VICTORY;
      ctx.fillStyle = vic ? "rgba(14,18,28,0.47)" : "rgba(14,16,24,0.82)"; ctx.fillRect(0, 0, w, h);
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillStyle = vic ? "#ffe164" : "#ff4646";
      ctx.font = `bold ${Math.round(unit * 0.075)}px -apple-system, sans-serif`;
      ctx.fillText(vic ? (pacifistRoute ? "✨ ИСТИННАЯ ПАЦИФИСТ-КОНЦОВКА ✨" : "★ ПОБЕДА В МУЛЬТИВСЕЛЕННОЙ ★") : "ВЫ ПОГИБЛИ...", w * 0.5, h * 0.22);
      const sec = Math.round(playTimeSec);
      const tStr = `${String((sec / 60) | 0).padStart(2, "0")}:${String(sec % 60).padStart(2, "0")}`;
      const rank = (sec < 180 && notesFound >= 4) ? "S" : (sec < 300 ? "A" : "B");
      ctx.fillStyle = "#fff"; ctx.font = `bold ${Math.round(unit * 0.036)}px -apple-system, sans-serif`;
      ctx.fillText(vic ? `Ранг: ${rank}  •  Время: ${tStr}  •  Записки: ${notesFound}/6  •  Паучков: ${bugsDefeated}`
                       : `Дядя Шнюк остался во власти NULL... Якоря: ${anchorsCollected}/3`, w * 0.5, h * 0.42);
      rRect(replayRect, unit * 0.025); ctx.fillStyle = "#f0af28"; ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,0.6)"; ctx.lineWidth = sw; ctx.stroke();
      ctx.fillStyle = "#121216"; ctx.font = `bold ${Math.round(unit * 0.042)}px -apple-system, sans-serif`;
      ctx.fillText("ИГРАТЬ СНОВА", replayRect.x + replayRect.w * 0.5, replayRect.y + replayRect.h * 0.5);
      return;
    }

    // === SCREEN_PLAYING: FIRST-PERSON WEAPON VIEWMODEL ===
    const wepKey = ["wep_predme", "wep_shotgun", "wep_rifle", "wep_bfg"][currentWeapon];
    const wImg = loadedImgs[wepKey];
    if (wImg) {
      const bx = Math.cos(walkBobPhase * 0.5) * unit * 0.015;
      const by = Math.abs(Math.sin(walkBobPhase)) * unit * 0.022 + weaponRecoil * unit * 0.075;
      const sz = unit * 0.44, wl = w * 0.56 + bx, wt = h - sz * 0.92 + by;
      if (muzzleFlashMs > 0) {
        ctx.fillStyle = "rgba(255,240,120,0.75)";
        ctx.beginPath(); ctx.arc(wl + sz * 0.45, wt + sz * 0.25, unit * 0.09, 0, Math.PI * 2); ctx.fill();
      }
      ctx.drawImage(wImg, wl, wt, sz, sz);
    }

    // === TOP HUD ===
    const pad = unit * 0.025, boxW = unit * 0.5, boxH = unit * 0.135;
    rRect({ x: pad, y: pad, w: boxW, h: boxH }, unit * 0.02);
    ctx.fillStyle = "rgba(12,14,22,0.65)"; ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.6)"; ctx.lineWidth = sw; ctx.stroke();

    const barX = pad + unit * 0.018, barW = boxW - unit * 0.036;
    ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";
    ctx.font = `bold ${Math.round(unit * 0.023)}px -apple-system, sans-serif`;
    ctx.fillStyle = "#78ff8c"; ctx.fillText(`HP ${playerHp}/100`, barX, pad + unit * 0.028);
    ctx.fillStyle = "#ffdc64"; ctx.fillText(WEP_NAMES[currentWeapon], pad + unit * 0.16, pad + unit * 0.028);

    rRect({ x: barX, y: pad + unit * 0.036, w: barW, h: unit * 0.016 }, 4);
    ctx.fillStyle = "rgba(255,255,255,0.28)"; ctx.fill();
    rRect({ x: barX, y: pad + unit * 0.036, w: barW * (playerHp / 100), h: unit * 0.016 }, 4);
    ctx.fillStyle = playerHp > 35 ? "#41d75f" : "#eb3737"; ctx.fill();

    ctx.fillStyle = bossStunMs > 0 ? "#ffe150" : "#ff5f5f";
    ctx.fillText(`NULL SNUK (ФАЗА ${Math.max(1, bossPhase)}) ${bossHp}/${MAX_BOSS_HP}`, barX, pad + unit * 0.078);
    rRect({ x: barX, y: pad + unit * 0.086, w: barW, h: unit * 0.016 }, 4);
    ctx.fillStyle = "rgba(255,255,255,0.28)"; ctx.fill();
    rRect({ x: barX, y: pad + unit * 0.086, w: barW * (bossHp / MAX_BOSS_HP), h: unit * 0.016 }, 4);
    ctx.fillStyle = "#eb2d37"; ctx.fill();

    ctx.font = `${Math.round(unit * 0.021)}px -apple-system, sans-serif`; ctx.fillStyle = "#c8e1ff";
    ctx.fillText(`${questText}  •  Записки ${notesFound}/6`, barX, pad + unit * 0.125);

    if (hasCompassTarget) {
      const cw = unit * 0.34, ch = unit * 0.068;
      let cx = Math.min(w * 0.5 + unit * 0.06, rstCx - rstR - cw - unit * 0.02);
      rRect({ x: cx, y: pad, w: cw, h: ch }, unit * 0.018);
      ctx.fillStyle = "rgba(12,14,22,0.62)"; ctx.fill(); ctx.stroke();
      const acx = cx + unit * 0.042, acy = pad + ch * 0.5, ar = unit * 0.02;
      ctx.save(); ctx.translate(acx, acy); ctx.rotate(compassRelAngleRad);
      ctx.beginPath(); ctx.moveTo(0, -ar); ctx.lineTo(ar * 0.72, ar * 0.8); ctx.lineTo(0, ar * 0.35); ctx.lineTo(-ar * 0.72, ar * 0.8); ctx.closePath();
      ctx.fillStyle = anchorsCollected >= 3 ? "#ff4646" : "#ffdc3c"; ctx.fill(); ctx.restore();
      ctx.font = `bold ${Math.round(unit * 0.024)}px -apple-system, sans-serif`; ctx.fillStyle = "#ffe678";
      ctx.fillText(`${compassLabel} • ${Math.max(1, Math.round(compassDistanceM))}м`, cx + unit * 0.08, pad + unit * 0.042);
    }

    // === MINIMAP ===
    rRect(mmRect, 8); ctx.fillStyle = "rgba(10,12,18,0.7)"; ctx.fill(); ctx.stroke();
    const sx = mmRect.w / FRAME_W, sy = mmRect.h / FRAME_H;
    for (const fl of floors) {
      ctx.fillStyle = fl.style === 3 ? "#3c161c" : "#414856";
      ctx.fillRect(mmRect.x + (fl.x - 128) * sx, mmRect.y + (fl.z - 128) * sy, 256 * sx + 0.5, 256 * sy + 0.5);
    }
    for (const pk of pickups) {
      if (pk.collected || pk.kind === 4 || pk.kind === 5) continue;
      ctx.fillStyle = pk.kind === 0 ? "#50ebff" : "#ffd23c";
      ctx.beginPath(); ctx.arc(mmRect.x + pk.x * sx, mmRect.y + pk.y * sy, 3.5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = "#5af578";
    for (const n of npcs) { ctx.beginPath(); ctx.arc(mmRect.x + n.x * sx, mmRect.y + n.y * sy, 3.2, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = "#ff9128";
    for (const m of mobs) if (m.alive) { ctx.beginPath(); ctx.arc(mmRect.x + m.x * sx, mmRect.y + m.y * sy, 2.5, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = "#ff2828"; ctx.beginPath(); ctx.arc(mmRect.x + bossX * sx, mmRect.y + bossY * sy, 4.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(mmRect.x + playerX * sx, mmRect.y + playerY * sy, 4.0, 0, Math.PI * 2); ctx.fill();

    // === LIVE BANNER ===
    if (bannerText) {
      const bw = Math.min(w * 0.55, unit * 0.96), bx = w * 0.5 - bw * 0.5, bp = unit * 0.02;
      ctx.font = `${Math.round(unit * 0.025)}px -apple-system, sans-serif`;
      const lines = wrapLines(bannerText, bw - bp * 2), lh = unit * 0.032, bh = bp * 2 + unit * 0.03 + lines.length * lh, by = h - bh - unit * 0.03;
      rRect({ x: bx, y: by, w: bw, h: bh }, unit * 0.02);
      ctx.fillStyle = bannerIsGlitch ? "rgba(65,12,18,0.85)" : "rgba(12,14,22,0.8)"; ctx.fill(); ctx.stroke();
      ctx.font = `bold ${Math.round(unit * 0.024)}px -apple-system, sans-serif`;
      ctx.fillStyle = bannerIsGlitch ? "#ff5f5f" : "#ffdc69";
      ctx.fillText(bannerSpeaker, bx + bp, by + bp + unit * 0.02);
      ctx.font = `${Math.round(unit * 0.025)}px -apple-system, sans-serif`; ctx.fillStyle = "#fff";
      let ty = by + bp + unit * 0.052;
      for (const ln of lines) { ctx.fillText(ln, bx + bp, ty); ty += lh; }
    }

    // === CROSSHAIR & CONTROLS ===
    ctx.fillStyle = "rgba(255,255,255,0.85)";
    ctx.beginPath(); ctx.arc(w * 0.5, h * 0.5, Math.max(3, unit * 0.005), 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.6)"; ctx.lineWidth = sw;
    ctx.beginPath(); ctx.arc(w * 0.5, h * 0.5, Math.max(9, unit * 0.016), 0, Math.PI * 2); ctx.stroke();

    const drawBtn = (cx, cy, r, bg, lbl, fs, sub, subCol) => {
      ctx.fillStyle = bg; ctx.strokeStyle = "rgba(255,255,255,0.62)"; ctx.lineWidth = sw;
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      if (lbl) {
        ctx.fillStyle = "#fff"; ctx.font = `bold ${Math.round(fs)}px -apple-system, sans-serif`;
        ctx.fillText(lbl, cx, sub ? cy - unit * 0.016 : cy);
      }
      if (sub) {
        ctx.fillStyle = subCol || "#ffdc5a"; ctx.font = `bold ${Math.round(fs)}px -apple-system, sans-serif`;
        ctx.fillText(sub, cx, cy + unit * 0.02);
      }
    };

    drawBtn(joyCx, joyCy, joyR, "rgba(16,18,24,0.38)", null, 0);
    ctx.fillStyle = joyId !== null ? "rgba(255,195,45,0.75)" : "rgba(255,255,255,0.6)";
    ctx.beginPath(); ctx.arc(knobX, knobY, knobR, 0, Math.PI * 2); ctx.fill();

    drawBtn(fireCx, fireCy, fireR, fireId !== null ? "rgba(255,195,45,0.7)" : "rgba(225,45,45,0.66)", "ОГОНЬ", unit * 0.038);
    drawBtn(wepCx, wepCy, wepR, "rgba(16,18,24,0.38)", "ОРУЖИЕ", unit * 0.025, `${currentWeapon + 1}/4`, "#ffdc5a");
    const useLbl = nearNpc ? "ГОВОРИТЬ" : (aimedDoor ? (aimedDoor.lockCode > 0 ? "КОД" : "ДВЕРЬ") : "USE");
    drawBtn(useCx, useCy, useR, (nearNpc || aimedDoor) ? "rgba(255,195,45,0.7)" : "rgba(16,18,24,0.38)", useLbl, unit * 0.026);
    drawBtn(sprCx, sprCy, sprR, sprintToggled ? "rgba(255,195,45,0.7)" : "rgba(16,18,24,0.38)", "БЕГ", unit * 0.028);
    drawBtn(rstCx, rstCy, rstR, "rgba(16,18,24,0.38)", "↻", unit * 0.038);
  }

  function drawFnfArrow(cx, cy, lane, r, receptor, held) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate((lane === 0 ? -90 : (lane === 1 ? 180 : (lane === 2 ? 0 : 90))) * Math.PI / 180);
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.lineTo(r * 0.92, -r * 0.06);
    ctx.lineTo(r * 0.40, -r * 0.06);
    ctx.lineTo(r * 0.40, r * 0.88);
    ctx.lineTo(-r * 0.40, r * 0.88);
    ctx.lineTo(-r * 0.40, -r * 0.06);
    ctx.lineTo(-r * 0.92, -r * 0.06);
    ctx.closePath();
    if (receptor) {
      ctx.fillStyle = held ? FNF_COLS[lane] : "rgba(28,28,42,0.42)";
      ctx.fill();
      ctx.strokeStyle = held ? "#fff" : FNF_COLS[lane];
      ctx.lineWidth = Math.max(2.5, r * 0.11);
      ctx.stroke();
    } else {
      ctx.fillStyle = FNF_COLS[lane]; ctx.fill();
      ctx.strokeStyle = "#12121a"; ctx.lineWidth = Math.max(2.5, r * 0.12); ctx.stroke();
      ctx.scale(0.55, 0.55); ctx.fillStyle = "rgba(255,255,255,0.56)"; ctx.fill();
    }
    ctx.restore();
  }

  function drawFnfHud(w, h, unit, sw) {
    const colW = w * 0.25;
    for (let l = 0; l < 4; l++) {
      const x0 = l * colW;
      if (fnfLaneHeld[l]) { ctx.fillStyle = `rgba(${FNF_RGB[l]},0.25)`; ctx.fillRect(x0, 0, colW, h); }
      if (l > 0) { ctx.fillStyle = "rgba(255,255,255,0.16)"; ctx.fillRect(x0 - 1, 0, 2, h); }
      const capR = unit * 0.045, capCx = x0 + colW * 0.5, capCy = h * 0.78;
      ctx.fillStyle = `rgba(${FNF_RGB[l]},${fnfLaneHeld[l] ? 0.62 : 0.25})`;
      ctx.beginPath(); ctx.arc(capCx, capCy, capR, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = FNF_COLS[l]; ctx.lineWidth = 2.5; ctx.stroke();
      ctx.fillStyle = "rgba(255,255,255,0.85)"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.font = `bold ${Math.round(unit * 0.042)}px -apple-system, sans-serif`;
      ctx.fillText(FNF_ARROWS[l], capCx, capCy);
    }

    const laneGap = unit * 0.145, strumY = h * 0.19, arrowR = unit * 0.052, barPad = unit * 0.085;
    const sBg = { x: w * 0.5 - 1.5 * laneGap - barPad, y: strumY - arrowR * 1.45, w: 3 * laneGap + barPad * 2, h: arrowR * 2.9 };
    rRect(sBg, unit * 0.024); ctx.fillStyle = "rgba(10,8,22,0.52)"; ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.55)"; ctx.lineWidth = sw; ctx.stroke();

    for (let l = 0; l < 4; l++) {
      const sx = w * 0.5 + (l - 1.5) * laneGap, held = fnfLaneHeld[l];
      const sc = held ? 0.88 : (1 + fnfBeatPulse * 0.06);
      drawFnfArrow(sx, strumY, l, arrowR * sc, true, held);
      if (fnfLaneSplashMs[l] > 0) {
        const k = fnfLaneSplashMs[l] / 220;
        ctx.strokeStyle = `rgba(${FNF_RGB[l]},${(0.85 * k).toFixed(2)})`;
        ctx.lineWidth = unit * 0.014 * k;
        ctx.beginPath(); ctx.arc(sx, strumY, arrowR * (1.1 + (1 - k) * 0.9), 0, Math.PI * 2); ctx.stroke();
      }
    }

    const scrollPxPerMs = unit * 0.00058;
    for (const n of fnfNotes) {
      if (!n.isPlayer || n.hit || n.missed) continue;
      const dt = n.timeMs - fnfSongTimeMs;
      if (dt < -190 || dt > 1550) continue;
      const sx = w * 0.5 + (n.lane - 1.5) * laneGap, ny = strumY + dt * scrollPxPerMs;
      if (n.holdMs > 0) {
        ctx.fillStyle = `rgba(${FNF_RGB[n.lane]},0.72)`;
        rRect({ x: sx - arrowR * 0.24, y: ny, w: arrowR * 0.48, h: n.holdMs * scrollPxPerMs }, 6); ctx.fill();
      }
      drawFnfArrow(sx, ny, n.lane, arrowR * 0.96, false, false);
    }

    if (fnfSongTimeMs < 1650) {
      const step = (fnfSongTimeMs / 400) | 0;
      const cd = step === 0 ? "3" : (step === 1 ? "2" : (step === 2 ? "1" : "GO!!"));
      const pulse = 1 + Math.max(0, 1 - ((fnfSongTimeMs % 400) / 300)) * 0.35;
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.font = `bold ${Math.round(unit * 0.145 * pulse)}px -apple-system, sans-serif`;
      ctx.fillStyle = "#000"; ctx.fillText(cd, w * 0.5 + 4, h * 0.45 + 4);
      ctx.fillStyle = step === 3 ? "#46ff82" : "#ffe150"; ctx.fillText(cd, w * 0.5, h * 0.45);
    }

    if (fnfJudgeTimerMs > 0 && fnfJudgeText) {
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.font = `bold ${Math.round(unit * 0.056)}px -apple-system, sans-serif`;
      ctx.fillStyle = "#000"; ctx.fillText(fnfJudgeText, w * 0.5 + 2, h * 0.36 + 2);
      ctx.fillStyle = fnfJudgeColor; ctx.fillText(fnfJudgeText, w * 0.5, h * 0.36);
      if (fnfCombo > 1) {
        ctx.fillStyle = "#ffeb78"; ctx.font = `bold ${Math.round(unit * 0.036)}px -apple-system, sans-serif`;
        ctx.fillText(`COMBO x${fnfCombo}`, w * 0.5, h * 0.42);
      }
    }

    const pad = unit * 0.022;
    rRect({ x: pad, y: pad, w: unit * 0.44, h: unit * 0.088 }, 12);
    ctx.fillStyle = "rgba(12,10,24,0.7)"; ctx.fill(); ctx.strokeStyle = "rgba(255,255,255,0.55)"; ctx.lineWidth = sw; ctx.stroke();
    ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";
    ctx.font = `bold ${Math.round(unit * 0.024)}px -apple-system, sans-serif`;
    ctx.fillStyle = "#ff82e6"; ctx.fillText(fnfTrackLabel, pad + unit * 0.018, pad + unit * 0.032);
    const sp = Math.max(0, Math.min(1, fnfSongTimeMs / Math.max(1, fnfSongDurationMs)));
    ctx.fillStyle = "rgba(255,255,255,0.25)"; ctx.fillRect(pad + unit * 0.018, pad + unit * 0.048, unit * 0.404, unit * 0.02);
    ctx.fillStyle = "#41e6ff"; ctx.fillRect(pad + unit * 0.018, pad + unit * 0.048, unit * 0.404 * sp, unit * 0.02);

    const trX = w - pad - unit * 0.36;
    rRect({ x: trX, y: pad, w: unit * 0.36, h: unit * 0.088 }, 12);
    ctx.fillStyle = "rgba(12,10,24,0.7)"; ctx.fill(); ctx.stroke();
    const tot = fnfHits + fnfMisses, acc = tot > 0 ? Math.round((fnfHits * 100) / tot) : 100;
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillStyle = "#ffeb78"; ctx.font = `bold ${Math.round(unit * 0.025)}px -apple-system, sans-serif`;
    ctx.fillText(`СЧЁТ: ${fnfScore}`, trX + unit * 0.18, pad + unit * 0.028);
    ctx.fillStyle = "#a5f5c3"; ctx.font = `bold ${Math.round(unit * 0.022)}px -apple-system, sans-serif`;
    ctx.fillText(`ТОЧНОСТЬ: ${acc}% • MISS: ${fnfMisses}`, trX + unit * 0.18, pad + unit * 0.062);

    const hbW = unit * 0.72, hbH = unit * 0.026, hbX = w * 0.5 - hbW * 0.5, hbY = h * 0.90;
    const hp = Math.max(0, Math.min(1, fnfHealth)), splitX = hbX + hbW * (1 - hp);
    ctx.fillStyle = "#000"; ctx.fillRect(hbX - 4, hbY - 4, hbW + 8, hbH + 8);
    ctx.fillStyle = "#eb2634"; ctx.fillRect(hbX, hbY, splitX - hbX, hbH);
    ctx.fillStyle = "#34eb5c"; ctx.fillRect(splitX, hbY, hbX + hbW - splitX, hbH);
    const ico = unit * (0.075 + fnfBeatPulse * 0.01);
    if (loadedImgs["roma"]) ctx.drawImage(loadedImgs["roma"], splitX - ico * 0.95, hbY + hbH * 0.5 - ico * 0.55, ico * 0.9, ico);
    if (loadedImgs["bf_idle"]) ctx.drawImage(loadedImgs["bf_idle"], splitX + ico * 0.05, hbY + hbH * 0.5 - ico * 0.55, ico * 0.9, ico);
  }

  function updateJoy(x, y) {
    let dx = x - joyCx, dy = y - joyCy;
    const d = Math.hypot(dx, dy);
    if (d > joyR) { dx = dx / d * joyR; dy = dy / d * joyR; }
    knobX = joyCx + dx; knobY = joyCy + dy;
    inputMoveX = Math.abs(dx / joyR) < 0.08 ? 0 : dx / joyR;
    inputMoveY = Math.abs(-dy / joyR) < 0.08 ? 0 : -dy / joyR;
  }

  function drawStoryVN(w, h, unit, sw) {
    ctx.fillStyle = "#0a0d18"; ctx.fillRect(0, 0, w, h);
    const st = currentStory[storyIndex]; if (!st) return;
    ctx.fillStyle = "#141828"; ctx.fillRect(0, 0, w, unit * 0.095);
    ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillStyle = "#ffdd66";
    ctx.font = `bold ${Math.round(unit * 0.034)}px -apple-system, sans-serif`;
    ctx.fillText(st.ch, w * 0.5, unit * 0.048);

    const fR = { x: w * 0.16, y: unit * 0.115, w: w * 0.68, h: h * 0.50 };
    rRect(fR, unit * 0.025); ctx.fillStyle = "#1a2236"; ctx.fill();
    const ph = loadedImgs[st.photo];
    if (ph && ph.width > 0) ctx.drawImage(ph, fR.x + 8, fR.y + 8, fR.w - 16, fR.h - 16);
    ctx.strokeStyle = "#66ccff"; ctx.lineWidth = sw; ctx.stroke();

    const drawCh = (r, bg, brd, txt) => {
      rRect(r, unit * 0.02); ctx.fillStyle = bg; ctx.fill(); ctx.strokeStyle = brd; ctx.stroke();
      ctx.fillStyle = "#fff"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.font = `bold ${Math.round(unit * 0.025)}px -apple-system, sans-serif`;
      ctx.fillText(txt, r.x + r.w * 0.5, r.y + r.h * 0.5);
    };
    if (st.cA && !storyReplyOverride) {
      drawCh(choiceARect, "#1f66cc", "#66eeff", st.cA);
      drawCh(choiceBRect, "#993388", "#ff88ee", st.cB);
    }

    const by = h * 0.65, bx = w * 0.05, bw = w * 0.90, bh = h * 0.31;
    rRect({ x: bx, y: by, w: bw, h: bh }, unit * 0.02);
    ctx.fillStyle = "rgba(14,18,32,0.94)"; ctx.fill(); ctx.strokeStyle = "#fff"; ctx.stroke();
    const port = loadedImgs[st.port];
    if (port) { const ps = h * 0.23; ctx.drawImage(port, bx + unit * 0.02, by + unit * 0.025, ps, ps); }
    const tx = w * 0.24, shown = (storyReplyOverride || st.text).slice(0, Math.floor(storyReveal));
    ctx.textAlign = "left"; ctx.textBaseline = "alphabetic"; ctx.fillStyle = "#ffee77";
    ctx.font = `bold ${Math.round(unit * 0.032)}px -apple-system, sans-serif`;
    ctx.fillText(st.sp, tx, by + unit * 0.055);
    ctx.fillStyle = "#fff"; ctx.font = `${Math.round(unit * 0.027)}px -apple-system, sans-serif`;
    let ty = by + unit * 0.10;
    for (const ln of wrapLines(shown, w * 0.66)) { ctx.fillText(ln, tx, ty); ty += unit * 0.038; }
    if (!st.cA || storyReplyOverride) drawCh(storyNextRect, "#288cff", "#fff", "ДАЛЕЕ ▶");
  }

  function drawFnafWorld(w, h, unit, sw) {
    ctx.fillStyle = "#100c24"; ctx.fillRect(0, 0, w, h);
    const bg = loadedImgs["photo_stage"];
    if (bg) { ctx.save(); ctx.globalAlpha = 0.28; ctx.drawImage(bg, 0, 0, w, h); ctx.restore(); }
    ctx.fillStyle = "rgba(12,16,34,0.75)"; ctx.fillRect(0, 0, w, h * 0.115);
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillStyle = "#44ffee"; ctx.font = `bold ${Math.round(unit * 0.030)}px -apple-system, sans-serif`;
    ctx.fillText(`FNAF WORLD • ВОЛНА ${fw.wave} / 3`, w * 0.18, h * 0.055);
    ctx.fillStyle = "#ffee88"; ctx.font = `bold ${Math.round(unit * 0.023)}px -apple-system, sans-serif`;
    ctx.fillText(fw.banner, w * 0.64, h * 0.055);

    const cStr = fw.combo > 1 ? `COMBO x${fw.combo} (+${Math.min(8, fw.combo - 1) * 15}%)` : "УЛЬТА ОТРЯДА";
    ctx.fillStyle = fw.overdrive >= 100 ? "#ffee44" : "#bb88ff";
    ctx.fillText(`${cStr} [${Math.round(fw.overdrive)}%]`, w * 0.52, h * 0.135);
    ctx.fillStyle = "#1a1430"; ctx.fillRect(w * 0.38, h * 0.15, w * 0.28, unit * 0.018);
    ctx.fillStyle = fw.overdrive >= 100 ? "#ffdd33" : "#aa55ff"; ctx.fillRect(w * 0.38, h * 0.15, w * 0.28 * Math.min(1, fw.overdrive / 100), unit * 0.018);

    const eStep = (h * 0.54) / Math.max(2, fw.enemies.length);
    for (let i = 0; i < 3; i++) fwEnemyRects[i] = null;
    for (let i = 0; i < fw.enemies.length; i++) {
      const en = fw.enemies[i]; if (en.hp <= 0) continue;
      const cx = w * 0.19 + (i % 2) * (w * 0.08) + en.lx * unit * 0.14, cy = h * 0.30 + i * eStep;
      const sz = unit * (fw.enemies.length === 1 ? 0.23 : 0.17);
      fwEnemyRects[i] = { x: cx - sz * 0.7, y: cy - sz * 0.7, w: sz * 1.4, h: sz * 1.4 };
      if (en.tel > 0) {
        ctx.strokeStyle = en.tel <= 1050 ? "#ff2244" : "#ffaa33"; ctx.lineWidth = Math.max(4, unit * 0.008);
        ctx.beginPath(); ctx.arc(cx, cy, sz * 0.62, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = "#ff4455"; ctx.font = `bold ${Math.round(unit * 0.022)}px -apple-system, sans-serif`;
        ctx.fillText(en.tel <= 1050 ? "⚠ ПАРИРУЙ / ПРЕРВИ!" : "⚠ ГОТОВИТСЯ...", cx, cy - sz * 0.74);
      }
      if (fw.selectedEnemy === i) { ctx.strokeStyle = "#ffee44"; ctx.lineWidth = 3; ctx.strokeRect(cx - sz * 0.56, cy - sz * 0.56, sz * 1.12, sz * 1.12); }
      const im = loadedImgs[en.sp];
      if (im) ctx.drawImage(im, cx - sz * 0.5, cy - sz * 0.5, sz, sz);
      ctx.fillStyle = "#281018"; ctx.fillRect(cx - sz * 0.5, cy + sz * 0.52, sz, unit * 0.022);
      ctx.fillStyle = en.stun > 0 ? "#66bbff" : "#ff3855"; ctx.fillRect(cx - sz * 0.5, cy + sz * 0.52, sz * (en.hp / en.maxHp), unit * 0.022);
      const tags = (en.armor > 0 ? `🛡${en.armor} ` : "") + (en.mark > 0 ? "★ " : "") + (en.burn > 0 ? "🔥 " : "") + (en.stun > 0 ? "[СТАН] " : "");
      ctx.fillStyle = fw.selectedEnemy === i ? "#ffee55" : "#fff"; ctx.font = `bold ${Math.round(unit * 0.021)}px -apple-system, sans-serif`;
      ctx.fillText(`${tags}${en.name} ${en.hp}`, cx, cy - sz * 0.56);
    }

    const ang = fw.elapsedMs * 0.0028, bl = loadedImgs["fw_byte_laser"], bh = loadedImgs["fw_byte_heal"];
    if (bl) ctx.drawImage(bl, w * 0.52 + Math.cos(ang) * unit * 0.06 - unit * 0.045, h * 0.36 + Math.sin(ang) * unit * 0.05 - unit * 0.045, unit * 0.09, unit * 0.09);
    if (bh) ctx.drawImage(bh, w * 0.52 + Math.cos(ang + 3.14) * unit * 0.06 - unit * 0.045, h * 0.54 + Math.sin(ang + 3.14) * unit * 0.05 - unit * 0.045, unit * 0.09, unit * 0.09);

    for (let i = 0; i < 4; i++) {
      const hr = fw.heroes[i], r = fwHeroRects[i], sel = fw.selectedHero === i, ready = hr.hp > 0 && hr.atb >= 1;
      rRect(r, unit * 0.018);
      ctx.fillStyle = hr.hp <= 0 ? "rgba(34,24,36,0.75)" : (sel ? "rgba(30,58,104,0.88)" : "rgba(20,24,40,0.82)"); ctx.fill();
      ctx.strokeStyle = sel ? "#ffee55" : (ready ? "#44ff88" : "#556688"); ctx.lineWidth = sel ? 4 : 2; ctx.stroke();
      const hb = loadedImgs[hr.sp], ps = r.h * 0.80;
      if (hb) ctx.drawImage(hb, r.x + 8 + hr.lx * unit * 0.04, r.y + 8, ps, ps);
      const tx = r.x + ps + 16, bw = r.w - ps - 26;
      ctx.textAlign = "left"; ctx.fillStyle = "#fff"; ctx.font = `bold ${Math.round(unit * 0.024)}px -apple-system, sans-serif`;
      ctx.fillText(`${hr.name} ${hr.hp}/${hr.maxHp}`, tx, r.y + r.h * 0.30);
      ctx.fillStyle = "#281822"; ctx.fillRect(tx, r.y + r.h * 0.45, bw, r.h * 0.14);
      ctx.fillStyle = "#44ee77"; ctx.fillRect(tx, r.y + r.h * 0.45, bw * (hr.hp / hr.maxHp), r.h * 0.14);
      ctx.fillStyle = "#182238"; ctx.fillRect(tx, r.y + r.h * 0.67, bw, r.h * 0.15);
      ctx.fillStyle = ready ? "#ffee44" : "#33bbff"; ctx.fillRect(tx, r.y + r.h * 0.67, bw * Math.min(1, hr.atb), r.h * 0.15);
    }

    for (const v of fw.visuals) {
      ctx.fillStyle = v.col; ctx.beginPath();
      ctx.arc((v.x0 + (v.x1 - v.x0) * v.pr) * w, (v.y0 + (v.y1 - v.y0) * v.pr) * h, unit * 0.025, 0, Math.PI * 2); ctx.fill();
    }
    ctx.textAlign = "center";
    for (const p of fw.popups) {
      ctx.fillStyle = p.col; ctx.font = `bold ${Math.round(unit * 0.036)}px -apple-system, sans-serif`;
      ctx.fillText(p.txt, p.nx * w, p.ny * h);
    }
    if (fw.result === 0) {
      if (fw.overdrive >= 100) {
        rRect(fwOverdriveRect, unit * 0.02); ctx.fillStyle = "#aa33ff"; ctx.fill(); ctx.strokeStyle = "#ffee55"; ctx.lineWidth = sw; ctx.stroke();
        ctx.fillStyle = "#fff"; ctx.font = `bold ${Math.round(unit * 0.026)}px -apple-system, sans-serif`;
        ctx.fillText("⚡ МЕГА-УЛЬТА (100%)", fwOverdriveRect.x + fwOverdriveRect.w * 0.5, fwOverdriveRect.y + fwOverdriveRect.h * 0.5);
      }
      rRect(fwParryRect, unit * 0.02); ctx.fillStyle = fw.parryActive ? "#ee2244" : "rgba(34,51,68,0.45)"; ctx.fill();
      ctx.strokeStyle = fw.parryActive ? "#ffee55" : "rgba(136,170,204,0.45)"; ctx.lineWidth = sw; ctx.stroke();
      ctx.fillStyle = "#fff"; ctx.font = `bold ${Math.round(unit * (fw.parryActive ? 0.030 : 0.022))}px -apple-system, sans-serif`;
      ctx.fillText(fw.parryActive ? "🛡 ПАРИРОВАТЬ!" : "🛡 ПАРИРОВАТЬ (ЖДИ !)", fwParryRect.x + fwParryRect.w * 0.5, fwParryRect.y + fwParryRect.h * 0.5);
    }
    const act = fw.heroes[fw.selectedHero];
    if (act && act.hp > 0 && act.atb >= 1 && fw.result === 0) {
      for (let i = 0; i < 3; i++) {
        const sk = act.sk[i], r = fwSkillRects[i];
        rRect(r, unit * 0.02); ctx.fillStyle = sk.col; ctx.fill(); ctx.strokeStyle = "#fff"; ctx.lineWidth = sw; ctx.stroke();
        ctx.fillStyle = "#fff"; ctx.font = `bold ${Math.round(unit * 0.026)}px -apple-system, sans-serif`;
        ctx.fillText(sk.name, r.x + r.w * 0.5, r.y + r.h * 0.36);
        ctx.fillStyle = "#ffee88"; ctx.font = `bold ${Math.round(unit * 0.020)}px -apple-system, sans-serif`;
        ctx.fillText(`[${sk.tag}]`, r.x + r.w * 0.5, r.y + r.h * 0.70);
      }
    } else {
      ctx.fillStyle = "#aaccff"; ctx.font = `bold ${Math.round(unit * 0.026)}px -apple-system, sans-serif`;
      ctx.fillText(fw.result === 1 ? "ПОБЕДА ВО FLIPSIDE!" : "Ждём ATB... Тапай врага • Парируй красную атаку!", w * 0.5, h * 0.90);
    }
  }

  function drawUndertale(w, h, unit, sw) {
    ctx.fillStyle = "#000"; ctx.fillRect(0, 0, w, h);
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillStyle = utState.spareGauge >= 100 ? "#ffee44" : "#fff";
    ctx.font = `bold ${Math.round(unit * 0.028)}px monospace`;
    ctx.fillText(`NULL SNUK   HP ${utState.bossHp}/${utState.bossMaxHp}   |   ПОЩАДА: ${utState.spareGauge}%`, w * 0.5, unit * 0.042);
    const bw = w * 0.56, bx0 = w * 0.5 - bw * 0.5;
    ctx.fillStyle = "#311"; ctx.fillRect(bx0, unit * 0.06, bw, unit * 0.022);
    ctx.fillStyle = "#3f4"; ctx.fillRect(bx0, unit * 0.06, bw * (utState.bossHp / utState.bossMaxHp), unit * 0.022);
    ctx.fillStyle = "#540"; ctx.fillRect(bx0, unit * 0.086, bw, unit * 0.016);
    ctx.fillStyle = "#fd3"; ctx.fillRect(bx0, unit * 0.086, bw * Math.min(1, utState.spareGauge / 100), unit * 0.016);

    const ub = loadedImgs["ut_snuk"], us = h * 0.27, shk = utState.hurtMs > 0 ? Math.sin(utState.hurtMs * 0.09) * unit * 0.02 : 0;
    if (ub) ctx.drawImage(ub, w * 0.5 - us * 0.5 + shk, h * 0.125, us, us);
    if (utState.phase === 4 && utState.speech) {
      rRect({ x: w * 0.61, y: h * 0.14, w: w * 0.33, h: h * 0.20 }, unit * 0.02);
      ctx.fillStyle = "#fff"; ctx.fill(); ctx.fillStyle = "#000"; ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";
      ctx.font = `bold ${Math.round(unit * 0.025)}px -apple-system, sans-serif`;
      let sy = h * 0.19;
      for (const ln of wrapLines(utState.speech.slice(0, Math.floor(utState.spRev)), w * 0.30)) { ctx.fillText(ln, w * 0.63, sy); sy += unit * 0.034; }
    }

    ctx.fillStyle = "#000"; ctx.fillRect(utBoxRect.x, utBoxRect.y, utBoxRect.w, utBoxRect.h);
    ctx.strokeStyle = "#fff"; ctx.lineWidth = Math.max(4, unit * 0.008);
    ctx.strokeRect(utBoxRect.x, utBoxRect.y, utBoxRect.w, utBoxRect.h);
    const bCx = utBoxRect.x + utBoxRect.w * 0.5, bCy = utBoxRect.y + utBoxRect.h * 0.5, bw2 = utBoxRect.w * 0.5, bh2 = utBoxRect.h * 0.5;

    if (utState.phase === 0 || utState.phase === 4) {
      ctx.textAlign = "left"; ctx.textBaseline = "alphabetic"; ctx.fillStyle = "#fff";
      ctx.font = `bold ${Math.round(unit * 0.028)}px -apple-system, sans-serif`;
      let fy = utBoxRect.y + unit * 0.06;
      for (const ln of wrapLines(utState.flavor, utBoxRect.w - unit * 0.06)) { ctx.fillText(ln, utBoxRect.x + unit * 0.03, fy); fy += unit * 0.04; }
      if (utState.phase === 4) {
        ctx.textAlign = "center"; ctx.fillStyle = "#ffee55";
        ctx.fillText("[ НАЖМИ ДЛЯ ПРОДОЛЖЕНИЯ ]", bCx, utBoxRect.y + utBoxRect.h - unit * 0.03);
      }
    } else if (utState.phase === 1) {
      ctx.fillStyle = "#334"; ctx.fillRect(utBoxRect.x + 18, bCy - 24, utBoxRect.w - 36, 48);
      ctx.fillStyle = "#4f6"; ctx.fillRect(bCx - 12, utBoxRect.y + 12, 24, utBoxRect.h - 24);
      ctx.fillStyle = "#fff"; ctx.fillRect(bCx + utState.fightPos * utBoxRect.w * 0.46 - 6, utBoxRect.y + 6, 12, utBoxRect.h - 12);
      ctx.textAlign = "center"; ctx.fillStyle = "#f86"; ctx.font = `bold ${Math.round(unit * 0.025)}px -apple-system, sans-serif`;
      ctx.fillText("НАЖМИ ДЛЯ УДАРА!", bCx, utBoxRect.y + utBoxRect.h - unit * 0.025);
    } else if (utState.phase === 2 || utState.phase === 3) {
      const cnt = utState.phase === 2 ? 4 : 3;
      for (let i = 0; i < cnt; i++) {
        const r = utSubRects[i]; rRect(r, 8); ctx.fillStyle = "#14182c"; ctx.fill(); ctx.strokeStyle = "#ff8"; ctx.lineWidth = 2; ctx.stroke();
        ctx.fillStyle = "#fff"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.font = `bold ${Math.round(unit * 0.023)}px -apple-system, sans-serif`;
        ctx.fillText("* " + (utState.phase === 2 ? UT_ACTS[i] : (utState.itemUsed[i] ? "(Съедено)" : utState.items[i])), r.x + r.w * 0.5, r.y + r.h * 0.5);
      }
      rRect(utBackRect, 8); ctx.fillStyle = "#322"; ctx.fill(); ctx.strokeStyle = "#f88"; ctx.stroke();
      ctx.fillStyle = "#fff"; ctx.fillText("НАЗАД", utBackRect.x + utBackRect.w * 0.5, utBackRect.y + utBackRect.h * 0.5);
    } else if (utState.phase === 5) {
      for (const bl of utState.blasters) {
        ctx.fillStyle = bl.warn <= 0 ? "#fff" : "rgba(255,50,68,0.5)";
        if (bl.horiz) ctx.fillRect(utBoxRect.x, bCy + (bl.pos - bl.ht) * bh2, utBoxRect.w, bl.ht * 2 * bh2);
        else ctx.fillRect(bCx + (bl.pos - bl.ht) * bw2, utBoxRect.y, bl.ht * 2 * bw2, utBoxRect.h);
      }
      for (const bu of utState.bullets) {
        ctx.fillStyle = bu.kind === 1 ? "#33d8ff" : "#fff";
        ctx.fillRect(bCx + (bu.x - bu.hw) * bw2, bCy + (bu.y - bu.hh) * bh2, bu.hw * 2 * bw2, bu.hh * 2 * bh2);
      }
      if (((utState.ifr / 80) | 0) % 2 === 0) {
        ctx.fillStyle = utState.blue ? "#2288ff" : "#ff1e2d";
        ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.font = `bold ${Math.round(unit * 0.045)}px sans-serif`;
        ctx.fillText("♥", bCx + utState.sx * bw2, bCy + utState.sy * bh2);
      }
      ctx.fillStyle = "rgba(255,255,255,0.22)"; ctx.beginPath(); ctx.arc(utJoyCx, utJoyCy, utJoyR, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = utState.blue ? "#4cf" : "#f45"; ctx.lineWidth = 3; ctx.stroke();
      ctx.fillStyle = utState.blue ? "#29f" : "#f24"; ctx.beginPath(); ctx.arc(utKnobX, utKnobY, utJoyR * 0.42, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#acf"; ctx.font = `bold ${Math.round(unit * 0.020)}px sans-serif`;
      ctx.fillText("СТИК / ВОДИ ПО ПОЛЮ", utJoyCx, utJoyCy + utJoyR + unit * 0.03);
      if (utState.blue) {
        rRect(utJumpRect, 14); ctx.fillStyle = "#1844aa"; ctx.fill(); ctx.strokeStyle = "#6cf"; ctx.lineWidth = 3; ctx.stroke();
        ctx.fillStyle = "#fff"; ctx.textAlign = "center"; ctx.font = `bold ${Math.round(unit * 0.03)}px sans-serif`;
        ctx.fillText("ПРЫЖОК ▲", utJumpRect.x + utJumpRect.w * 0.5, utJumpRect.y + utJumpRect.h * 0.5);
      }
    }

    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillStyle = utState.blue ? "#4cf" : "#fe5"; ctx.font = `bold ${Math.round(unit * 0.027)}px monospace`;
    ctx.fillText(`ДУША   HP ${utState.playerHp}/${utState.playerMaxHp}${utState.blue ? "   [СИНЯЯ ГРАВИТАЦИЯ]" : ""}`, w * 0.5, h * 0.805);
    const lbls = ["⚔ FIGHT", "★ ACT", "🥧 ITEM", "💛 MERCY"];
    for (let i = 0; i < 4; i++) {
      const r = utBtnRects[i], glow = i === 3 && utState.spareGauge >= 100;
      rRect(r, 10); ctx.fillStyle = glow ? "#860" : "#141010"; ctx.fill();
      ctx.strokeStyle = glow ? "#fe3" : "#f82"; ctx.lineWidth = 3; ctx.stroke();
      ctx.fillStyle = "#fff"; ctx.font = `bold ${Math.round(unit * 0.026)}px -apple-system, sans-serif`;
      ctx.fillText(lbls[i], r.x + r.w * 0.5, r.y + r.h * 0.5);
    }
  }

  function handleModalTap(x, y) {
    unlockAudio();
    if (screenState === SCREEN_MENU) {
      if (inR(x, y, playRect)) { resetGameplayState(); startStorySequence(0); }
      else if (inR(x, y, qFnf1Rect)) { resetGameplayState(); quickPlayMode = true; startFnfBattle(0, 3); }
      else if (inR(x, y, qFnf2Rect)) { resetGameplayState(); quickPlayMode = true; startFnfBattle(1, 3); }
      else if (inR(x, y, qFnafRect)) { resetGameplayState(); quickPlayMode = true; enterFnafWorld(); }
      else if (inR(x, y, qUtRect)) { resetGameplayState(); quickPlayMode = true; enterUndertale(); }
      else if (inR(x, y, hcRect)) hardcoreCrash = !hardcoreCrash;
      else if (inR(x, y, fbRect)) fullbright = !fullbright;
      else if (inR(x, y, fnfRect)) fnfTriggerChance = fnfTriggerChance < 0.5 ? 1.0 : 0.10;
      return true;
    }
    if (screenState === SCREEN_STORY) {
      const st = currentStory[storyIndex];
      if (st && st.cA && !storyReplyOverride) {
        if (inR(x, y, choiceARect)) storyChoose(0);
        else if (inR(x, y, choiceBRect)) storyChoose(1);
        return true;
      }
      storyAdvance();
      return true;
    }
    if (screenState === SCREEN_FNAF_WORLD) {
      if (fw.overdrive >= 100 && inR(x, y, fwOverdriveRect)) { fwUseOverdrive(); return true; }
      if (inR(x, y, fwParryRect)) { fwTryParry(); return true; }
      for (let i = 0; i < 3; i++) if (fwEnemyRects[i] && inR(x, y, fwEnemyRects[i]) && fw.enemies[i] && fw.enemies[i].hp > 0) { fw.selectedEnemy = i; return true; }
      for (let i = 0; i < 4; i++) if (inR(x, y, fwHeroRects[i]) && fw.heroes[i].hp > 0) { fw.selectedHero = i; return true; }
      for (let i = 0; i < 3; i++) if (inR(x, y, fwSkillRects[i])) { fwUseSkill(i); return true; }
      return true;
    }
    if (screenState === SCREEN_UNDERTALE) {
      if (utState.phase === 0) { for (let i = 0; i < 4; i++) if (inR(x, y, utBtnRects[i])) { utMainOption(i); return true; } }
      else if (utState.phase === 1 || utState.phase === 4) { utConfirm(); return true; }
      else if (utState.phase === 2 || utState.phase === 3) {
        if (inR(x, y, utBackRect)) { utState.phase = 0; return true; }
        for (let i = 0; i < (utState.phase === 2 ? 4 : 3); i++) if (inR(x, y, utSubRects[i])) { utSubOption(i); return true; }
      }
      return true;
    }
    if (screenState === SCREEN_CUTSCENE) {
      if (inR(x, y, skipRect)) finishCutscene(); else advanceCutscene();
      return true;
    }
    if (screenState === SCREEN_KEYPAD) {
      for (let i = 0; i < 14; i++) {
        if (inR(x, y, keypadRects[i])) {
          const l = KEYPAD_LABELS[i];
          keypadPress(l === "ВЗЛОМ" ? "HACK" : (l === "✕" ? "CLOSE" : l));
          break;
        }
      }
      return true;
    }
    if (screenState === SCREEN_GAMEOVER || screenState === SCREEN_VICTORY) {
      if (inR(x, y, replayRect)) { sprintToggled = false; inputSprint = false; inputFiring = false; resetGameplayState(); startStorySequence(0); }
      return true;
    }
    return false;
  }

  uiCanvas.addEventListener("touchstart", (e) => {
    e.preventDefault(); unlockAudio();
    for (const t of e.changedTouches) {
      const x = t.clientX, y = t.clientY;
      if (screenState === SCREEN_FNF) {
        const lane = Math.max(0, Math.min(3, Math.floor(x * 4 / Math.max(1, uiCanvas.width))));
        fnfTouchLanes.set(t.identifier, lane);
        fnfPressLane(lane);
        continue;
      }
      if (screenState === SCREEN_UNDERTALE && utState.phase === 5) {
        if (utState.blue && inR(x, y, utJumpRect)) { utJumpId = t.identifier; utState.jmp = true; }
        else if (utJoyId === null && (Math.hypot(x - utJoyCx, y - utJoyCy) <= utJoyR * 1.75 || x < utBoxRect.x)) {
          utJoyId = t.identifier;
          const dx = x - utJoyCx, dy = y - utJoyCy, d = Math.hypot(dx, dy);
          const sc = d > utJoyR ? (utJoyR / d) : 1;
          utKnobX = utJoyCx + dx * sc; utKnobY = utJoyCy + dy * sc;
          utState.ix = (dx * sc) / Math.max(1, utJoyR); utState.iy = (dy * sc) / Math.max(1, utJoyR);
        } else if (utSoulId === null) { utSoulId = t.identifier; utLastX = x; utLastY = y; }
        continue;
      }
      if (handleModalTap(x, y) || screenState !== SCREEN_PLAYING) continue;
      if (Math.hypot(x - rstCx, y - rstCy) <= rstR * 1.4) { sprintToggled = false; inputSprint = false; inputFiring = false; resetGameplayState(); startStorySequence(0); continue; }
      if (Math.hypot(x - fireCx, y - fireCy) <= fireR * 1.25) { fireId = t.identifier; inputFiring = true; continue; }
      if (Math.hypot(x - wepCx, y - wepCy) <= wepR * 1.3) { pendingCycleWeapon = true; continue; }
      if (Math.hypot(x - useCx, y - useCy) <= useR * 1.3) { pendingInteract = true; continue; }
      if (Math.hypot(x - sprCx, y - sprCy) <= sprR * 1.35) { sprintToggled = !sprintToggled; inputSprint = sprintToggled; continue; }
      if (joyId === null && (Math.hypot(x - joyCx, y - joyCy) <= joyR * 1.75 || x < uiCanvas.width * 0.36)) { joyId = t.identifier; updateJoy(x, y); continue; }
      if (lookId === null) { lookId = t.identifier; lastLookX = x; }
    }
  }, { passive: false });

  uiCanvas.addEventListener("touchmove", (e) => {
    e.preventDefault();
    if (screenState === SCREEN_UNDERTALE && utState.phase === 5) {
      const bw2 = Math.max(1, utBoxRect.w * 0.5), bh2 = Math.max(1, utBoxRect.h * 0.5);
      for (const t of e.changedTouches) {
        if (t.identifier === utJoyId) {
          const dx = t.clientX - utJoyCx, dy = t.clientY - utJoyCy, d = Math.hypot(dx, dy), sc = d > utJoyR ? (utJoyR / d) : 1;
          utKnobX = utJoyCx + dx * sc; utKnobY = utJoyCy + dy * sc;
          utState.ix = Math.abs(dx * sc / utJoyR) < 0.08 ? 0 : (dx * sc / utJoyR);
          utState.iy = Math.abs(dy * sc / utJoyR) < 0.08 ? 0 : (dy * sc / utJoyR);
          utState.jmp = (utJumpId !== null) || (utState.blue && utState.iy < -0.35);
        } else if (t.identifier === utSoulId) {
          const ndx = (t.clientX - utLastX) / bw2, ndy = (t.clientY - utLastY) / bh2;
          utLastX = t.clientX; utLastY = t.clientY;
          utState.sx = Math.max(-0.90, Math.min(0.90, utState.sx + ndx));
          if (!utState.blue) utState.sy = Math.max(-0.88, Math.min(0.88, utState.sy + ndy));
          else if (ndy < -0.14) utState.jmp = true;
          if (Math.hypot(ndx, ndy) > 0.006) utState.dragMoved = true;
        }
      }
      return;
    }
    if (screenState !== SCREEN_PLAYING) return;
    for (const t of e.changedTouches) {
      if (t.identifier === joyId) updateJoy(t.clientX, t.clientY);
      else if (t.identifier === lookId) { const dx = t.clientX - lastLookX; lastLookX = t.clientX; pendingYawDelta += dx * (220 / Math.max(1, uiCanvas.width)); }
    }
  }, { passive: false });

  function endTouch(e) {
    e.preventDefault();
    for (const t of e.changedTouches) {
      if (t.identifier === utJumpId) { utJumpId = null; utState.jmp = false; }
      if (t.identifier === utJoyId) { utJoyId = null; utKnobX = utJoyCx; utKnobY = utJoyCy; utState.ix = 0; utState.iy = 0; utState.jmp = utJumpId !== null; }
      if (t.identifier === utSoulId) { utSoulId = null; }
      if (fnfTouchLanes.has(t.identifier)) {
        const lane = fnfTouchLanes.get(t.identifier);
        fnfTouchLanes.delete(t.identifier);
        fnfReleaseLane(lane);
      }
      if (t.identifier === joyId) { joyId = null; knobX = joyCx; knobY = joyCy; inputMoveX = 0; inputMoveY = 0; }
      if (t.identifier === lookId) lookId = null;
      if (t.identifier === fireId) { fireId = null; inputFiring = false; }
    }
  }
  uiCanvas.addEventListener("touchend", endTouch, { passive: false });
  uiCanvas.addEventListener("touchcancel", endTouch, { passive: false });

  crashScreen.addEventListener("touchstart", () => { if (crashed && crashElapsedMs > 2000) { resetGameplayState(); screenState = SCREEN_MENU; } });
  crashScreen.addEventListener("mousedown", () => { if (crashed && crashElapsedMs > 2000) { resetGameplayState(); screenState = SCREEN_MENU; } });

  const keysDown = new Set();
  function syncKeys() {
    inputMoveX = (keysDown.has("KeyD") ? 1 : 0) - (keysDown.has("KeyA") ? 1 : 0);
    inputMoveY = (keysDown.has("KeyW") ? 1 : 0) - (keysDown.has("KeyS") ? 1 : 0);
  }
  function fnfLaneForKey(code) {
    if (code === "KeyA" || code === "ArrowLeft") return 0;
    if (code === "KeyS" || code === "ArrowDown") return 1;
    if (code === "KeyW" || code === "ArrowUp") return 2;
    if (code === "KeyD" || code === "ArrowRight") return 3;
    return -1;
  }
  window.addEventListener("keydown", (e) => {
    unlockAudio();
    if (screenState === SCREEN_FNF) {
      const l = fnfLaneForKey(e.code);
      if (l !== -1) { if (!e.repeat) fnfPressLane(l); return; }
    }
    if (e.code === "KeyE") pendingInteract = true;
    else if (e.code === "KeyQ") pendingCycleWeapon = true;
    else if (e.code === "KeyR") { sprintToggled = false; inputSprint = false; resetGameplayState(); startStorySequence(0); }
    else if (screenState === SCREEN_UNDERTALE) {
      if (utState.phase === 5) {
        if (e.code === "KeyA" || e.code === "ArrowLeft") utState.ix = -1;
        else if (e.code === "KeyD" || e.code === "ArrowRight") utState.ix = 1;
        else if (e.code === "KeyW" || e.code === "ArrowUp" || e.code === "Space") { utState.iy = -1; utState.jmp = true; }
        else if (e.code === "KeyS" || e.code === "ArrowDown") utState.iy = 1;
      } else if (e.code === "Space" || e.code === "Enter") utConfirm();
    }
    else if (e.code === "Space" || e.code === "Enter") {
      if (screenState === SCREEN_MENU) { resetGameplayState(); startStorySequence(0); }
      else if (screenState === SCREEN_STORY) storyAdvance();
      else if (screenState === SCREEN_CUTSCENE) advanceCutscene();
      else if (screenState === SCREEN_GAMEOVER || screenState === SCREEN_VICTORY) { resetGameplayState(); startStorySequence(0); }
      else if (screenState === SCREEN_PLAYING) inputFiring = true;
    } else if (e.code === "ShiftLeft" || e.code === "ShiftRight") inputSprint = true;
    else { keysDown.add(e.code); syncKeys(); }
  });
  window.addEventListener("keyup", (e) => {
    if (screenState === SCREEN_FNF) {
      const l = fnfLaneForKey(e.code);
      if (l !== -1) { fnfReleaseLane(l); return; }
    }
    if (screenState === SCREEN_UNDERTALE && utState.phase === 5) { utState.ix = 0; utState.iy = 0; utState.jmp = false; return; }
    if (e.code === "Space" || e.code === "Enter") inputFiring = false;
    else if (e.code === "ShiftLeft" || e.code === "ShiftRight") inputSprint = sprintToggled;
    else { keysDown.delete(e.code); syncKeys(); }
  });
  let mouseFnfLane = -1;
  uiCanvas.addEventListener("mousedown", (e) => {
    if (screenState === SCREEN_FNF) {
      unlockAudio();
      const l = Math.max(0, Math.min(3, Math.floor(e.clientX * 4 / Math.max(1, uiCanvas.width))));
      mouseFnfLane = l;
      fnfPressLane(l);
      return;
    }
    if (handleModalTap(e.clientX, e.clientY)) return;
    if (screenState === SCREEN_PLAYING) {
      if (document.pointerLockElement !== uiCanvas && uiCanvas.requestPointerLock) {
        try { uiCanvas.requestPointerLock(); } catch (_) {}
      }
      inputFiring = true;
    }
  });
  window.addEventListener("mouseup", () => {
    if (mouseFnfLane !== -1) { fnfReleaseLane(mouseFnfLane); mouseFnfLane = -1; }
    inputFiring = false;
  });
  window.addEventListener("mousemove", (e) => {
    if (document.pointerLockElement === uiCanvas && screenState === SCREEN_PLAYING) pendingYawDelta += e.movementX * 0.18;
  });

  // ===================== BOOT & LOOP =====================
  async function main() {
    const txt = await (await fetch("assets/level_big.txt")).text();
    for (const raw of txt.split(/\r?\n/)) {
      const p = raw.trim().split(/\s+/);
      if (p.length < 3) continue;
      const tag = p[0], x = parseFloat(p[1]), y = parseFloat(p[2]), ex = p.length >= 4 ? parseInt(p[3], 10) : 0;
      if (tag === "POL") floors.push({ x, z: y, style: ex });
      else if (tag === "STENA") { stenas.push({ x, z: y, style: ex }); solidWalls.push({ minX: x - 28.5, maxX: x + 28.5, minY: y - 128, maxY: y + 128 }); markObstacleRect(x - 28.5, y - 128, x + 28.5, y + 128); }
      else if (tag === "STENA2") { stenas2.push({ x, z: y, style: ex }); solidWalls.push({ minX: x - 128, maxX: x + 128, minY: y - 28.5, maxY: y + 28.5 }); markObstacleRect(x - 128, y - 28.5, x + 128, y + 28.5); }
      else if (tag === "STENA2D") { stenas2D.push({ x: x + 90, z: y, style: 0 }); solidWalls.push({ minX: x - 38.5, maxX: x + 38.5, minY: y - 28.5, maxY: y + 28.5 }); markObstacleRect(x - 38.5, y - 28.5, x + 38.5, y + 28.5); }
      else if (tag === "STENA2D2") { solidWalls.push({ minX: x - 38.5, maxX: x + 38.5, minY: y - 28.5, maxY: y + 28.5 }); markObstacleRect(x - 38.5, y - 28.5, x + 38.5, y + 28.5); }
      else if (tag === "DOOR") doors.push({ x, y, minX: x - 51, maxX: x + 51, minY: y - 28, maxY: y + 29, lockCode: ex, open: false, timer: 0 });
      else if (tag === "PLAYER") { spawnPX = x; spawnPY = y; }
      else if (tag === "BOSS") { spawnBX = x; spawnBY = y; }
      else if (tag === "NPC_LUNTIK") npcs.push({ id: "luntik", name: "ЛУНТИК", spriteKey: "luntik", homeX: x, homeY: y, x, y, yOffset: 0, talked: false, d1: "Беда! Дядя Шнюк стал NULL SNUK! Найди 3 Якоря Памяти в классах, чтобы вернуть ему разум!", d2: "Шнюк не злой... это всё аномалия под Ивой! Ищи Якоря по компасу!" });
      else if (tag === "NPC_KAPA") npcs.push({ id: "kapa", name: "БАБА КАПА", spriteKey: "baba_kapa", homeX: x, homeY: y, x, y, yOffset: 0, talked: false, d1: "Внучок, держи мой МАЛИНОВЫЙ ДРОБОВИК и горячий пирог (+100 HP)! Разбей глитч-паучков!", d2: "Если поранишься — на столах в школе лежат пироги! Удачи!" });
      else if (tag === "NPC_SHER") npcs.push({ id: "sher", name: "ГЕНЕРАЛ ШЕР", spriteKey: "sher", homeX: x, homeY: y, x, y, yOffset: 0, talked: false, d1: "ТАК, НЕ БЕГАТЬ! Бери ИМПУЛЬСНИК ШЕРА! Секретный Бункер с БФГ открывается кодом 4242!", d2: "Паучки не устоят против Импульсника! Код от бункера — 4242!" });
      else if (tag === "NPC_KUZYA") npcs.push({ id: "kuzya", name: "КУЗЯ", spriteKey: "kuzya", homeX: x, homeY: y, x, y, yOffset: 0, talked: false, d1: "Йоу! Я собрал тут тайник в спортзале! Как соберёшь 3 Якоря — заходи ко мне за БФГ!", d2: "Бей NULL SNUK из всего арсенала! Вперёд!" });
      else if (tag === "ANCHOR") pickups.push({ kind: 0, id: ex, x, y, collected: false, respawnMs: 0 });
      else if (tag === "WEP_SHOTGUN") pickups.push({ kind: 1, id: 0, x, y, collected: false, respawnMs: 0 });
      else if (tag === "WEP_RIFLE") pickups.push({ kind: 2, id: 0, x, y, collected: false, respawnMs: 0 });
      else if (tag === "WEP_BFG") pickups.push({ kind: 3, id: 0, x, y, collected: false, respawnMs: 0 });
      else if (tag === "PIE") pickups.push({ kind: 4, id: 0, x, y, collected: false, respawnMs: 0 });
      else if (tag === "NOTE") pickups.push({ kind: 5, id: ex, x, y, collected: false, respawnMs: 0 });
      else if (tag === "BUG_SPAWN") bugSpawns.push([x, y]);
    }
    const loadChart = async (file, arr) => {
      try {
        const cTxt = await (await fetch(`assets/${file}`)).text();
        let maxT = 36000;
        for (const raw of cTxt.split(/\r?\n/)) {
          const ln = raw.trim(); if (!ln || ln.startsWith("#")) continue;
          const p = ln.split(/\s+/); if (p.length < 4) continue;
          const t = parseFloat(p[0]), lane = parseInt(p[1], 10) & 3, isP = parseInt(p[2], 10) !== 0;
          const pitch = Math.max(0, Math.min(7, parseInt(p[3], 10))), hold = p.length >= 5 ? parseFloat(p[4]) : 0;
          arr.push({ timeMs: t, lane, isPlayer: isP, pitchIdx: pitch, holdMs: hold });
          if (t + hold > maxT) maxT = t + hold;
        }
        return maxT + 800;
      } catch (_) { return 38000; }
    };
    fnfSong1Dur = await loadChart("fnf_chart.txt", fnfChart1);
    fnfSong2Dur = await loadChart("fnf_chart2.txt", fnfChart2);
    const loadImgOnly = (rel, key) => new Promise((res) => { const im = new Image(); im.onload = () => { loadedImgs[key] = im; res(); }; im.onerror = res; im.src = `assets/${rel}`; });
    await Promise.all([
      loadImgOnly("textures/ut_snuk.png", "ut_snuk"), loadImgOnly("textures/fw_spider.png", "fw_spider"),
      loadImgOnly("textures/fw_phantom.png", "fw_phantom"), loadImgOnly("textures/fw_byte_laser.png", "fw_byte_laser"),
      loadImgOnly("textures/fw_byte_heal.png", "fw_byte_heal"),
      loadImgOnly("photos/photo_willow.jpg", "photo_willow"), loadImgOnly("photos/photo_hallway.jpg", "photo_hallway"),
      loadImgOnly("photos/photo_chalkboard.jpg", "photo_chalkboard"), loadImgOnly("photos/photo_pie.jpg", "photo_pie"),
      loadImgOnly("photos/photo_basement.jpg", "photo_basement"), loadImgOnly("photos/photo_stage.jpg", "photo_stage")
    ]);
    resetGameplayState();
    screenState = SCREEN_MENU;

    const [mPol, mCeil, mStena, mStena2, mStena2D, mDoor,
           f0, f1, f2, f3, w0, w1, w2, w3, w4, tCeil, tStenaD, tDoorC, tDoorO,
           tRoma, tShnukHappy, tLuntik, tKapa, tKuzya, tSher,
           tBug, tVoidOrb, tAnchor, tPie, tPula, tCur, tWepPredme, tWepShotgun, tWepRifle, tWepBfg,
           tBf0, tBf1, tBf2, tBf3, tBf4, tBf5, tSpeakers] = await Promise.all([
      loadMesh("pol"), loadMesh("ceil"), loadMesh("stena"), loadMesh("stena2"), loadMesh("stena2D"), loadMesh("door"),
      loadTexture("pol", true), loadTexture("floor_cafe", true), loadTexture("floor_gym", true), loadTexture("floor_void", true),
      loadTexture("stena", true), loadTexture("wall_class", true), loadTexture("wall_poster", true), loadTexture("stenagl", true), loadTexture("wall_void", true),
      loadTexture("ceil", true), loadTexture("stenaD", false), loadTexture("doorC", false), loadTexture("doorO", false),
      loadTexture("roma", false), loadTexture("shnuk_happy", false), loadTexture("luntik", false), loadTexture("baba_kapa", false), loadTexture("kuzya", false), loadTexture("sher", false),
      loadTexture("glitch_bug", false), loadTexture("void_orb", false), loadTexture("anchor", false), loadTexture("pie", false),
      loadTexture("pula", false), loadTexture("cur", false), loadTexture("wep_predme", false), loadTexture("wep_shotgun", false), loadTexture("wep_rifle", false), loadTexture("wep_bfg", false),
      loadTexture("bf_idle", false), loadTexture("bf_left", false), loadTexture("bf_down", false),
      loadTexture("bf_up", false), loadTexture("bf_right", false), loadTexture("bf_miss", false), loadTexture("gf_speakers", false)
    ]);
    const tBfPoses = [tBf0, tBf1, tBf2, tBf3, tBf4, tBf5];
    const floorTex = [f0, f1, f2, f3], wallTex = [w0, w1, w2, w3, w4];
    const npcTex = { luntik: tLuntik, baba_kapa: tKapa, kuzya: tKuzya, sher: tSher };

    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.disable(gl.CULL_FACE);

    let lastT = performance.now();
    function frame(now) {
      const dt = Math.min((now - lastT) * 0.001, 0.1);
      lastT = now;
      if (screenState === SCREEN_PLAYING) {
        cameraYawDeg = (cameraYawDeg + pendingYawDelta) % 360;
        if (cameraYawDeg < 0) cameraYawDeg += 360;
      }
      pendingYawDelta = 0;

      tickAccum += dt;
      while (tickAccum >= 1 / 60) { stepFixed60Hz(); tickAccum -= 1 / 60; }

      if (!crashed) {
        if (screenState === SCREEN_STORY || screenState === SCREEN_FNAF_WORLD || screenState === SCREEN_UNDERTALE) {
          gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT);
          drawUI(); requestAnimationFrame(frame); return;
        }
        if (screenState === SCREEN_FNF) gl.clearColor(0.08 + 0.08 * fnfBeatPulse, 0.04, 0.16 + 0.10 * fnfBeatPulse, 1);
        else if (bossPhase === 4) gl.clearColor(0.55, 0.72, 0.88, 1);
        else gl.clearColor(0.15 * lightTintR, 0.15 * lightTintG, 0.18 * lightTintB, 1);
        gl.viewport(0, 0, glCanvas.width, glCanvas.height);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        gl.useProgram(prog);

        let camX = playerX, camY = 150, camZ = playerY, yaw = cameraYawDeg;
        if (screenState === SCREEN_CUTSCENE || screenState === SCREEN_VICTORY || screenState === SCREEN_FNF) {
          camX = cutCamX; camY = cutCamY; camZ = cutCamZ; yaw = cutCamYaw;
        }
        if (screenState === SCREEN_PLAYING || screenState === SCREEN_JUMPSCARE) {
          const shakeAmp = cameraShake * 2.5;
          if (shakeAmp > 0.08) { camY += Math.sin(now * 0.06) * shakeAmp; yaw += Math.cos(now * 0.05) * shakeAmp * 0.12; }
        }

        const yawRad = yaw * Math.PI / 180;
        const proj = perspective(70 * Math.PI / 180, glCanvas.width / Math.max(1, glCanvas.height), 2, 10000);
        const vp = matMul(proj, matMul(rotationY(yawRad), translation(-camX, -camY, -camZ)));

        gl.uniform3f(uLightPos, camX, 140, camZ);
        gl.uniform3f(uLightTint, lightTintR, lightTintG, lightTintB);
        gl.uniform1f(uBlackout, blackoutFactor);
        gl.uniform1i(uTex, 0); gl.activeTexture(gl.TEXTURE0);

        gl.uniform1f(uUnlit, 0);
        for (let z = 0; z < 4; z++) drawTilesStyle(mPol, floorTex[z], floors, z, vp, camX, camZ);
        drawTilesAll(mCeil, tCeil, floors, vp, camX, camZ);
        for (let s = 0; s < 5; s++) {
          drawTilesStyle(mStena, wallTex[s], stenas, s, vp, camX, camZ);
          drawTilesStyle(mStena2, wallTex[s], stenas2, s, vp, camX, camZ);
        }
        drawTilesAll(mStena2D, tStenaD, stenas2D, vp, camX, camZ);

        bindAttrs(mDoor.vbo);
        for (const d of doors) {
          if ((d.x - camX) ** 2 + (d.y - camZ) ** 2 > CULL_SQ) continue;
          gl.bindTexture(gl.TEXTURE_2D, d.open ? tDoorO : tDoorC);
          const m = translation(d.x, 0, d.y);
          gl.uniformMatrix4fv(uModel, false, m); gl.uniformMatrix4fv(uMVP, false, matMul(vp, m));
          gl.drawArrays(gl.TRIANGLES, 0, mDoor.vCount);
        }

        gl.uniform1f(uUnlit, 1);
        const rx = Math.cos(yawRad), rz = Math.sin(yawRad), bob = Math.sin(now * 0.003) * 10;

        const setPoseTint = (pose) => {
          if (pose === 1) gl.uniform3f(uLightTint, 1, 0.55, 0.95);
          else if (pose === 2) gl.uniform3f(uLightTint, 0.45, 0.95, 1);
          else if (pose === 3) gl.uniform3f(uLightTint, 0.55, 1, 0.58);
          else if (pose === 4) gl.uniform3f(uLightTint, 1, 0.45, 0.48);
          else if (pose === 5) gl.uniform3f(uLightTint, 0.65, 0.55, 1);
          else gl.uniform3f(uLightTint, 1, 1, 1);
        };
        if (screenState === SCREEN_FNF) {
          const spBop = 1 + fnfBeatPulse * 0.11, bfS = 1 + fnfBeatPulse * 0.05;
          gl.uniform3f(uLightTint, 1, 1, 1);
          drawBillboard(tSpeakers, speakerX, 118 + fnfBeatPulse * 8, speakerY, 210 * spBop, 195 * spBop, rx, rz, vp);
          const bp = Math.max(0, Math.min(5, fnfBfPose));
          const blx = bp === 1 ? -14 : (bp === 4 ? 14 : 0), bly = bp === 3 ? 16 : (bp === 2 ? -10 : 0);
          setPoseTint(bp);
          drawBillboard(tBfPoses[bp], bfX + blx, 108 + bfYOffset + bly, bfY, 155 * bfS, 165 * bfS, rx, rz, vp);
        }

        if (screenState === SCREEN_FNF && fnfSnukPose > 0) setPoseTint(fnfSnukPose);
        else if (bossStunMs > 0) gl.uniform3f(uLightTint, 1, 0.7, 0.3);
        else gl.uniform3f(uLightTint, 1, 1, 1);
        const fBs = bossScale * (screenState === SCREEN_FNF ? (1 + fnfBeatPulse * 0.06) : 1);
        drawBillboard(bossCorrupted ? tRoma : tShnukHappy, bossX + bossJitterX, 125 + bossYOffset, bossY + bossJitterZ, 170 * fBs, 210 * fBs, rx, rz, vp);

        gl.uniform3f(uLightTint, 1, 1, 1);
        for (const n of npcs) drawBillboard(npcTex[n.spriteKey] || tLuntik, n.x, 105 + (n.yOffset || 0), n.y, 140, 175, rx, rz, vp);

        for (const pk of pickups) {
          if (pk.collected || (pk.x - camX) ** 2 + (pk.y - camZ) ** 2 > CULL_SQ) continue;
          const pt = pk.kind === 0 ? tAnchor : pk.kind === 1 ? tWepShotgun : pk.kind === 2 ? tWepRifle : pk.kind === 3 ? tWepBfg : pk.kind === 4 ? tPie : tCur;
          const sz = pk.kind === 0 ? 115 : pk.kind === 3 ? 125 : pk.kind <= 2 ? 110 : pk.kind === 4 ? 85 : 70;
          drawBillboard(pt, pk.x, 90 + bob, pk.y, sz, sz, rx, rz, vp);
        }

        for (const mob of mobs) {
          if (!mob.alive) continue;
          if (mob.hitFlashMs > 0) gl.uniform3f(uLightTint, 1, 0.35, 0.35);
          else if (mob.isClone) gl.uniform3f(uLightTint, 0.85, 0.45, 0.55);
          else gl.uniform3f(uLightTint, 1, 1, 1);
          drawBillboard(mob.isClone ? tRoma : tBug, mob.x, mob.isClone ? 120 : 72, mob.y, mob.isClone ? 150 : 110, mob.isClone ? 185 : 110, rx, rz, vp);
        }

        gl.uniform3f(uLightTint, 1, 1, 1);
        for (const pr of projectiles) {
          if (!pr.alive) continue;
          const pt = pr.fromEnemy ? tVoidOrb : pr.weaponType === WEP_SHOTGUN ? tPie : (pr.weaponType >= WEP_RIFLE ? tAnchor : tPula);
          const sz = pr.fromEnemy ? 82 : pr.weaponType === WEP_BFG ? 115 : 48;
          drawBillboard(pt, pr.x, 128, pr.y, sz, sz, rx, rz, vp);
        }
        for (const fx of fxParticles) {
          if (fx.lifeMs <= 0) continue;
          const lk = Math.max(0.25, Math.min(1, fx.lifeMs / Math.max(1, fx.maxLifeMs)));
          const pt = fx.kind === 0 ? tAnchor : (fx.kind === 1 ? tPie : (fx.kind === 3 ? tVoidOrb : tPula));
          gl.uniform3f(uLightTint, fx.r * lk, fx.g * lk, fx.b * lk);
          const sz = fx.size * (0.5 + 0.5 * lk);
          drawBillboard(pt, fx.x, fx.y, fx.z, sz, sz, rx, rz, vp);
        }
        drawUI();
      }
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  main();
})();
