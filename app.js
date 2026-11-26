(function () {
  "use strict";

  const STORAGE_KEY = "code_quest_css_python_v1";
  const XP_PER_STAGE = 100;

  const state = loadState();
  let hintIndex = 0;

  // DOM refs
  const levelPills = document.querySelectorAll(".level-pill");
  const tabCss = document.getElementById("tab-css");
  const tabPython = document.getElementById("tab-python");
  const badgeCss = document.getElementById("badge-css");
  const badgePython = document.getElementById("badge-python");
  const missionTag = document.getElementById("mission-tag");
  const missionTitle = document.getElementById("mission-title");
  const missionDesc = document.getElementById("mission-desc");
  const cheatSheet = document.getElementById("cheat-sheet");
  const hintBtn = document.getElementById("hint-btn");
  const solutionBtn = document.getElementById("solution-btn");
  const hintBox = document.getElementById("hint-box");
  const editorFilename = document.getElementById("editor-filename");
  const codeEditor = document.getElementById("code-editor");
  const lineNumbers = document.getElementById("line-numbers");
  const resetCodeBtn = document.getElementById("reset-code-btn");
  const runBtn = document.getElementById("run-btn");
  const resetProgressBtn = document.getElementById("reset-progress-btn");
  const cssIframe = document.getElementById("css-iframe");
  const pythonStage = document.getElementById("python-stage");
  const stageTitle = document.getElementById("stage-title");
  const stageState = document.getElementById("stage-state");
  const objectivesList = document.getElementById("objectives-list");
  const consoleOutput = document.getElementById("console-output");
  const consoleStatus = document.getElementById("console-status");
  const clearBanner = document.getElementById("clear-banner");
  const clearHeading = document.getElementById("clear-heading");
  const clearMessage = document.getElementById("clear-message");
  const nextStageBtn = document.getElementById("next-stage-btn");
  const xpValue = document.getElementById("xp-value");

  function defaultState() {
    return {
      level: 1,
      stage: "css",
      completed: {},
      code: {}
    };
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaultState();
      return { ...defaultState(), ...JSON.parse(raw) };
    } catch {
      return defaultState();
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore storage quota errors
    }
  }

  function stageKey(level = state.level, stage = state.stage) {
    return `${level}:${stage}`;
  }

  function getCurrentConfig() {
    return window.GAME_LEVELS[state.level][state.stage];
  }

  function updateHud() {
    const completedKeys = Object.keys(state.completed).filter((k) => state.completed[k]);
    xpValue.textContent = String(completedKeys.length * XP_PER_STAGE);

    [1, 2, 3].forEach((lvl) => {
      const cssDone = Boolean(state.completed[`${lvl}:css`]);
      const pyDone = Boolean(state.completed[`${lvl}:python`]);
      const count = (cssDone ? 1 : 0) + (pyDone ? 1 : 0);
      const pill = document.querySelector(`.level-pill[data-level="${lvl}"]`);
      const status = document.getElementById(`lvl-status-${lvl}`);
      status.textContent = `${count}/2`;
      pill.classList.toggle("active", state.level === lvl);
      pill.classList.toggle("completed", count === 2);
    });

    const curCssDone = Boolean(state.completed[`${state.level}:css`]);
    const curPyDone = Boolean(state.completed[`${state.level}:python`]);
    badgeCss.textContent = curCssDone ? "✓" : "○";
    badgeCss.classList.toggle("done", curCssDone);
    badgePython.textContent = curPyDone ? "✓" : "○";
    badgePython.classList.toggle("done", curPyDone);

    tabCss.classList.toggle("active", state.stage === "css");
    tabPython.classList.toggle("active", state.stage === "python");
  }

  function updateLineNumbers() {
    const count = codeEditor.value.split("\n").length;
    lineNumbers.textContent = Array.from({ length: count }, (_, i) => i + 1).join("\n");
  }

  function loadStageView() {
    const cfg = getCurrentConfig();
    hintIndex = 0;
    hintBox.classList.add("hidden");
    hintBox.textContent = "";
    clearBanner.classList.add("hidden");

    missionTag.textContent = cfg.tag;
    missionTitle.textContent = cfg.title;
    missionDesc.innerHTML = cfg.description;
    cheatSheet.innerHTML = cfg.cheatSheet;
    editorFilename.textContent = cfg.filename;

    const key = stageKey();
    codeEditor.value = state.code[key] !== undefined ? state.code[key] : cfg.starterCode;
    updateLineNumbers();

    const isDone = Boolean(state.completed[key]);
    stageState.textContent = isDone ? "Cleared ✓" : "In Progress";
    stageState.classList.toggle("cleared", isDone);

    if (state.stage === "css") {
      stageTitle.textContent = "Live CSS Lab";
      cssIframe.classList.remove("hidden");
      pythonStage.classList.add("hidden");
      renderObjectives(cfg.evaluate ? [] : []);
      runCssStage(false);
    } else {
      stageTitle.textContent = "Python Simulation Stage";
      cssIframe.classList.add("hidden");
      pythonStage.classList.remove("hidden");
      cfg.renderVisual(pythonStage, null);
      renderObjectives(cfg.evaluate({ ok: false, lines: [], vars: {} }, codeEditor.value));
      setConsole("Click \"Run Code\" (or press Ctrl+Enter) to execute your Python code.", "idle");
    }

    updateHud();
  }

  function renderObjectives(items) {
    objectivesList.innerHTML = "";
    items.forEach((item) => {
      const li = document.createElement("li");
      li.className = `objective-item ${item.pass ? "pass" : ""}`;
      li.innerHTML = `
        <span class="obj-icon">${item.pass ? "✓" : "•"}</span>
        <span>${escapeHtml(item.label)}</span>
      `;
      objectivesList.appendChild(li);
    });
  }

  function escapeHtml(str) {
    return str
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  }

  function setConsole(text, mode) {
    consoleOutput.textContent = text;
    consoleOutput.classList.remove("error", "success");
    consoleStatus.classList.remove("ok", "err");
    if (mode === "error") {
      consoleOutput.classList.add("error");
      consoleStatus.textContent = "Error";
      consoleStatus.classList.add("err");
    } else if (mode === "success") {
      consoleOutput.classList.add("success");
      consoleStatus.textContent = "Success";
      consoleStatus.classList.add("ok");
    } else {
      consoleStatus.textContent = "Ready";
    }
  }

  function runCssStage(allowCelebrate) {
    const cfg = getCurrentConfig();
    const userCss = codeEditor.value.replace(/<\/style>/gi, "");
    const srcdoc = `<!DOCTYPE html>
      <html>
        <head><style>${cfg.baseCss}\n${userCss}</style></head>
        <body>${cfg.html}</body>
      </html>`;

    cssIframe.onload = () => {
      const doc = cssIframe.contentDocument;
      if (!doc) return;
      const results = cfg.evaluate(doc);
      renderObjectives(results);
      const passed = results.filter((r) => r.pass).length;
      const allPass = passed === results.length;

      if (allPass) {
        setConsole(`CSS applied! All ${results.length}/${results.length} visual checks passed.`, "success");
        markCleared(allowCelebrate);
      } else {
        setConsole(`CSS updated (${passed}/${results.length} checks passing). Keep tweaking!`, "idle");
      }
    };
    cssIframe.srcdoc = srcdoc;
  }

  function runPythonStage() {
    const cfg = getCurrentConfig();
    const source = codeEditor.value;
    const result = window.PythonRunner.run(source);
    cfg.renderVisual(pythonStage, result);

    if (!result.ok) {
      const out = (result.stdout ? result.stdout + "\n" : "") + result.error;
      setConsole(out, "error");
      renderObjectives(cfg.evaluate(result, source));
      return;
    }

    const checks = cfg.evaluate(result, source);
    renderObjectives(checks);
    const passed = checks.filter((c) => c.pass).length;
    const allPass = passed === checks.length;
    const displayOut = result.stdout ? result.stdout : "(no printed output)";

    if (allPass) {
      setConsole(`${displayOut}\n\n✓ All ${checks.length}/${checks.length} checks passed!`, "success");
      markCleared(true);
    } else {
      setConsole(`${displayOut}\n\n(${passed}/${checks.length} checks passed — check the Mission Checklist above)`, "idle");
    }
  }

  function markCleared(celebrate) {
    const key = stageKey();
    const firstTime = !state.completed[key];
    state.completed[key] = true;
    saveState();
    updateHud();

    stageState.textContent = "Cleared ✓";
    stageState.classList.add("cleared");

    if (celebrate) {
      if (firstTime) launchConfetti();
      showClearBanner();
    }
  }

  function showClearBanner() {
    const isLast = state.level === 3 && state.stage === "python";
    const allDone = [1, 2, 3].every(
      (l) => state.completed[`${l}:css`] && state.completed[`${l}:python`]
    );

    if (isLast || allDone) {
      clearHeading.textContent = "Academy Champion!";
      clearMessage.textContent = "You cleared all CSS & Python challenges across Levels 1–3!";
      nextStageBtn.textContent = "Keep Experimenting";
    } else if (state.stage === "css") {
      clearHeading.textContent = `Level ${state.level} CSS Cleared!`;
      clearMessage.textContent = "Next up: Part B — program PyBot with Python.";
      nextStageBtn.textContent = "Go to Python →";
    } else {
      clearHeading.textContent = `Level ${state.level} Complete!`;
      clearMessage.textContent = `Ready to unlock Level ${state.level + 1}?`;
      nextStageBtn.textContent = `Start Level ${state.level + 1} →`;
    }

    clearBanner.classList.remove("hidden");
  }

  function runCurrentStage() {
    clearBanner.classList.add("hidden");
    state.code[stageKey()] = codeEditor.value;
    saveState();
    if (state.stage === "css") {
      runCssStage(true);
    } else {
      runPythonStage();
    }
  }

  // Confetti particle burst
  function launchConfetti() {
    const canvas = document.getElementById("confetti-canvas");
    const ctx = canvas.getContext("2d");
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;

    const colors = ["#38bdf8", "#4ade80", "#facc15", "#f472b6", "#818cf8"];
    const particles = Array.from({ length: 80 }, () => ({
      x: canvas.width * (0.3 + Math.random() * 0.4),
      y: canvas.height * 0.45,
      vx: (Math.random() - 0.5) * 10,
      vy: -Math.random() * 9 - 3,
      size: 5 + Math.random() * 5,
      color: colors[Math.floor(Math.random() * colors.length)],
      life: 1
    }));

    function frame() {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      let alive = false;
      particles.forEach((p) => {
        if (p.life <= 0) return;
        alive = true;
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.25;
        p.life -= 0.016;
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x, p.y, p.size, p.size * 0.7);
      });
      ctx.globalAlpha = 1;
      if (alive) requestAnimationFrame(frame);
      else ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
    requestAnimationFrame(frame);
  }

  // Event listeners
  levelPills.forEach((pill) => {
    pill.addEventListener("click", () => {
      state.level = Number(pill.dataset.level);
      saveState();
      loadStageView();
    });
  });

  tabCss.addEventListener("click", () => {
    state.stage = "css";
    saveState();
    loadStageView();
  });

  tabPython.addEventListener("click", () => {
    state.stage = "python";
    saveState();
    loadStageView();
  });

  codeEditor.addEventListener("input", () => {
    updateLineNumbers();
    state.code[stageKey()] = codeEditor.value;
    saveState();
    if (state.stage === "css") {
      runCssStage(false);
    }
  });

  codeEditor.addEventListener("scroll", () => {
    lineNumbers.scrollTop = codeEditor.scrollTop;
  });

  codeEditor.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
      e.preventDefault();
      runCurrentStage();
      return;
    }
    if (e.key === "Tab") {
      e.preventDefault();
      const start = codeEditor.selectionStart;
      const end = codeEditor.selectionEnd;
      const indent = state.stage === "python" ? "    " : "  ";
      codeEditor.value =
        codeEditor.value.slice(0, start) + indent + codeEditor.value.slice(end);
      codeEditor.selectionStart = codeEditor.selectionEnd = start + indent.length;
      updateLineNumbers();
    }
  });

  runBtn.addEventListener("click", runCurrentStage);

  resetCodeBtn.addEventListener("click", () => {
    const cfg = getCurrentConfig();
    codeEditor.value = cfg.starterCode;
    state.code[stageKey()] = cfg.starterCode;
    saveState();
    loadStageView();
  });

  hintBtn.addEventListener("click", () => {
    const cfg = getCurrentConfig();
    if (!cfg.hints || cfg.hints.length === 0) return;
    const msg = cfg.hints[Math.min(hintIndex, cfg.hints.length - 1)];
    hintIndex = Math.min(hintIndex + 1, cfg.hints.length - 1);
    hintBox.textContent = `Hint: ${msg}`;
    hintBox.classList.remove("hidden");
  });

  solutionBtn.addEventListener("click", () => {
    const cfg = getCurrentConfig();
    codeEditor.value = cfg.solution;
    state.code[stageKey()] = cfg.solution;
    saveState();
    updateLineNumbers();
    runCurrentStage();
  });

  nextStageBtn.addEventListener("click", () => {
    clearBanner.classList.add("hidden");
    if (state.stage === "css") {
      state.stage = "python";
      saveState();
      loadStageView();
    } else if (state.level < 3) {
      state.level += 1;
      state.stage = "css";
      saveState();
      loadStageView();
    }
  });

  resetProgressBtn.addEventListener("click", () => {
    Object.assign(state, defaultState());
    saveState();
    loadStageView();
  });

  // Boot
  loadStageView();
})();
