(function (global) {
  "use strict";

  const BOT_SVG = `
    <svg viewBox="0 0 64 64" width="54" height="54" aria-hidden="true">
      <line x1="32" y1="6" x2="32" y2="14" stroke="#38bdf8" stroke-width="3" stroke-linecap="round"/>
      <circle cx="32" cy="5" r="3.5" fill="#facc15"/>
      <rect x="12" y="14" width="40" height="32" rx="9" fill="#1e293b" stroke="#38bdf8" stroke-width="3"/>
      <circle cx="24" cy="29" r="4.5" fill="#38bdf8"/>
      <circle cx="40" cy="29" r="4.5" fill="#4ade80"/>
      <rect x="22" y="38" width="20" height="3.5" rx="1.75" fill="#94a3b8"/>
      <rect x="20" y="48" width="8" height="8" rx="2" fill="#475569"/>
      <rect x="36" y="48" width="8" height="8" rx="2" fill="#475569"/>
    </svg>
  `;

  function parsePx(val) {
    return parseFloat(val) || 0;
  }

  const LEVELS = {
    1: {
      name: "Boot Core",
      css: {
        tag: "LEVEL 1 • CSS BASICS",
        title: "Power Up the Energy Core",
        filename: "level1.css",
        description:
          "PyBot's reactor core is dim and tiny! Style <code>.core</code> so it becomes a 100×100 pixel glowing circle.",
        cheatSheet: `
          <div>• <code>width: 100px; height: 100px;</code> sets size.</div>
          <div>• <code>border-radius: 50%;</code> turns a square into a circle.</div>
          <div>• <code>background-color: #22c55e;</code> (or any bright color) lights it up!</div>
        `,
        hints: [
          "Set both width and height of .core to 100px.",
          "Add border-radius: 50%; and change background-color to a bright color like #22c55e or #38bdf8."
        ],
        starterCode: `.core {\n  width: 48px;\n  height: 48px;\n  background-color: #334155;\n  border-radius: 6px;\n}`,
        solution: `.core {\n  width: 100px;\n  height: 100px;\n  background-color: #22c55e;\n  border-radius: 50%;\n  box-shadow: 0 0 28px #22c55e;\n}`,
        baseCss: `
          html, body { margin: 0; height: 100%; background: transparent; font-family: system-ui, sans-serif; color: #e2e8f0; }
          .chamber {
            height: 100%; display: flex; align-items: center; justify-content: center; gap: 36px;
            padding: 16px; box-sizing: border-box;
          }
          .pedestal {
            width: 140px; height: 140px; border-radius: 18px;
            background: rgba(15, 23, 42, 0.85); border: 2px dashed #334155;
            display: flex; align-items: center; justify-content: center;
          }
          .core { transition: all 0.35s ease; }
          .bot-wrap { text-align: center; transition: transform 0.4s ease; }
          .bot-label { font-size: 12px; color: #94a3b8; margin-top: 4px; }
          .powered .bot-wrap { transform: translateY(-6px); }
          .powered .pedestal { border-color: #4ade80; box-shadow: 0 0 25px rgba(74, 222, 128, 0.25); }
        `,
        html: `
          <div class="chamber" id="stage-root">
            <div class="pedestal">
              <div class="core" id="target-core"></div>
            </div>
            <div class="bot-wrap">
              ${BOT_SVG}
              <div class="bot-label" id="bot-msg">Core offline...</div>
            </div>
          </div>
        `,
        evaluate(doc) {
          const core = doc.getElementById("target-core");
          const cs = doc.defaultView.getComputedStyle(core);
          const w = parsePx(cs.width);
          const h = parsePx(cs.height);
          const bg = cs.backgroundColor;
          const radius = parsePx(cs.borderTopLeftRadius);

          const isSized = Math.abs(w - 100) <= 2 && Math.abs(h - 100) <= 2;
          const isCircle = radius >= Math.min(w, h) * 0.45 && w >= 40;
          const isLit =
            bg !== "rgba(0, 0, 0, 0)" &&
            bg !== "transparent" &&
            bg !== "rgb(51, 65, 85)";

          const root = doc.getElementById("stage-root");
          const msg = doc.getElementById("bot-msg");
          const allPass = isSized && isCircle && isLit;
          if (allPass) {
            root.classList.add("powered");
            msg.textContent = "Core Online!";
            msg.style.color = "#4ade80";
          } else {
            root.classList.remove("powered");
            msg.textContent = "Core offline...";
            msg.style.color = "#94a3b8";
          }

          return [
            { label: "Set .core width and height to 100px", pass: isSized },
            { label: "Make .core a circle (border-radius: 50%)", pass: isCircle },
            { label: "Change background-color from #334155 to light it up", pass: isLit }
          ];
        }
      },

      python: {
        tag: "LEVEL 1 • PYTHON BASICS",
        title: "Charge PyBot's Battery",
        filename: "level1.py",
        description:
          "Now program PyBot's power cell! Compute <code>total_power</code> by multiplying <code>cells * power_per_cell</code>, print it, and print <code>\"READY\"</code>.",
        cheatSheet: `
          <div>• Variables store values: <code>total = a * b</code></div>
          <div>• <code>print(value)</code> displays numbers or text in the console.</div>
          <div>• Text strings need quotes: <code>print("READY")</code></div>
        `,
        hints: [
          "Replace 0 with cells * power_per_cell on the total_power line.",
          "Call print(total_power) and print(\"READY\") on separate lines."
        ],
        starterCode: `cells = 3\npower_per_cell = 25\n\n# 1. Multiply cells by power_per_cell\ntotal_power = 0\n\n# 2. Print total_power and "READY"\n`,
        solution: `cells = 3\npower_per_cell = 25\n\ntotal_power = cells * power_per_cell\nprint(total_power)\nprint("READY")`,
        renderVisual(container, result) {
          const total = result && result.ok && typeof result.vars.total_power === "number"
            ? result.vars.total_power
            : 0;
          const pct = Math.max(0, Math.min(100, Math.round((total / 75) * 100)));
          container.innerHTML = `
            <div class="py-scene">
              ${BOT_SVG}
              <div class="battery-shell">
                <div class="battery-fill" style="width:${pct}%"></div>
              </div>
              <div class="py-readout">total_power = ${total} / 75 (${pct}%)</div>
            </div>
          `;
        },
        evaluate(result) {
          const hasVar = result.ok && result.vars.total_power === 75;
          const printed75 = result.ok && result.lines.some((l) => l.trim() === "75");
          const printedReady = result.ok && result.lines.some((l) => l.trim().toUpperCase() === "READY");
          return [
            { label: "Compute total_power = 75 (cells * power_per_cell)", pass: hasVar },
            { label: "Print 75 to the console", pass: printed75 },
            { label: 'Print "READY" to the console', pass: printedReady }
          ];
        }
      }
    },

    2: {
      name: "Laser Bridge",
      css: {
        tag: "LEVEL 2 • CSS FLEXBOX",
        title: "Align the Laser Bridge",
        filename: "level2.css",
        description:
          "Three floating bridge tiles are stacked vertically! Turn <code>.bridge</code> into a Flex container so the tiles line up horizontally, spread across the chasm, and sit centered vertically.",
        cheatSheet: `
          <div>• <code>display: flex;</code> places children in a horizontal row.</div>
          <div>• <code>justify-content: space-between;</code> (or <code>space-around</code> / <code>space-evenly</code>) spreads items across.</div>
          <div>• <code>align-items: center;</code> centers items vertically.</div>
        `,
        hints: [
          "Change display: block; on .bridge to display: flex;",
          "Add justify-content: space-between; and align-items: center; inside .bridge."
        ],
        starterCode: `.bridge {\n  display: block;\n  width: 340px;\n  height: 140px;\n}`,
        solution: `.bridge {\n  display: flex;\n  justify-content: space-between;\n  align-items: center;\n  width: 340px;\n  height: 140px;\n}`,
        baseCss: `
          html, body { margin: 0; height: 100%; background: transparent; font-family: system-ui, sans-serif; color: #e2e8f0; }
          .scene {
            height: 100%; display: flex; flex-direction: column; align-items: center; justify-content: center;
            padding: 12px; box-sizing: border-box; gap: 10px;
          }
          .bridge {
            border: 2px dashed #334155; border-radius: 14px; padding: 12px;
            background: rgba(15, 23, 42, 0.7); box-sizing: border-box;
            transition: all 0.3s ease;
          }
          .tile {
            width: 58px; height: 42px; border-radius: 10px;
            background: linear-gradient(135deg, #0284c7, #38bdf8);
            color: #082f49; font-weight: 800; font-size: 16px;
            display: flex; align-items: center; justify-content: center;
            box-shadow: 0 4px 14px rgba(56, 189, 248, 0.35);
          }
          .solved .bridge { border-color: #4ade80; box-shadow: 0 0 24px rgba(74, 222, 128, 0.2); }
          .solved .tile { background: linear-gradient(135deg, #22c55e, #4ade80); }
          .status-txt { font-size: 12px; color: #94a3b8; }
          .solved .status-txt { color: #4ade80; }
        `,
        html: `
          <div class="scene" id="scene">
            <div class="bridge" id="bridge">
              <div class="tile">1</div>
              <div class="tile">2</div>
              <div class="tile">3</div>
            </div>
            <div class="status-txt" id="bridge-msg">Bridge unstable — tiles must span horizontally</div>
          </div>
        `,
        evaluate(doc) {
          const bridge = doc.getElementById("bridge");
          const cs = doc.defaultView.getComputedStyle(bridge);
          const tiles = Array.from(doc.querySelectorAll(".tile"));
          const bRect = bridge.getBoundingClientRect();
          const rects = tiles.map((t) => t.getBoundingClientRect());

          const isFlex = cs.display === "flex" || cs.display === "inline-flex";
          const sameRow =
            rects.length === 3 &&
            Math.abs(rects[0].top - rects[1].top) < 6 &&
            Math.abs(rects[1].top - rects[2].top) < 6 &&
            rects[0].left + 20 < rects[1].left &&
            rects[1].left + 20 < rects[2].left;
          const isSpread = sameRow && (rects[2].right - rects[0].left) > bRect.width * 0.65;
          const bMidY = bRect.top + bRect.height / 2;
          const isVertCentered =
            isFlex &&
            rects.every((r) => Math.abs((r.top + r.height / 2) - bMidY) < 12);

          const scene = doc.getElementById("scene");
          const msg = doc.getElementById("bridge-msg");
          if (isFlex && isSpread && isVertCentered) {
            scene.classList.add("solved");
            msg.textContent = "Laser Bridge Locked! PyBot can cross safely.";
          } else {
            scene.classList.remove("solved");
            msg.textContent = "Bridge unstable — align & center the 3 tiles";
          }

          return [
            { label: "Enable Flexbox on .bridge (display: flex)", pass: isFlex },
            { label: "Spread tiles horizontally (justify-content: space-between)", pass: isSpread },
            { label: "Center tiles vertically (align-items: center)", pass: isVertCentered }
          ];
        }
      },

      python: {
        tag: "LEVEL 2 • LOOPS & CONDITIONALS",
        title: "Scan the Bridge Sectors",
        filename: "level2.py",
        description:
          "Use a <code>for</code> loop to add up every energy reading in <code>sectors</code> into <code>total</code>. Print <code>total</code>, and use an <code>if</code> statement to print <code>\"SAFE\"</code> when <code>total >= 80</code>.",
        cheatSheet: `
          <div>• Loop over a list: <code>for x in sectors:</code> (indent the body!)</div>
          <div>• Add to total: <code>total += x</code> (or <code>total = total + x</code>)</div>
          <div>• Conditional: <code>if total >= 80:</code> followed by an indented <code>print("SAFE")</code></div>
        `,
        hints: [
          "Write: for s in sectors: and on the next indented line: total += s",
          "After the loop (unindented), print(total) and add: if total >= 80: print(\"SAFE\")"
        ],
        starterCode: `sectors = [10, 25, 15, 30]\ntotal = 0\n\n# Write a for loop to sum sectors into total\n\n\nprint(total)\n# Add an if statement to print "SAFE" when total >= 80\n`,
        solution: `sectors = [10, 25, 15, 30]\ntotal = 0\n\nfor s in sectors:\n    total += s\n\nprint(total)\nif total >= 80:\n    print("SAFE")`,
        renderVisual(container, result) {
          const values = [10, 25, 15, 30];
          const total = result && result.ok && typeof result.vars.total === "number"
            ? result.vars.total
            : 0;
          const litCount = total >= 80 ? 4 : total >= 50 ? 3 : total >= 35 ? 2 : total >= 10 ? 1 : 0;
          container.innerHTML = `
            <div class="py-scene">
              <div class="sector-row">
                ${values.map((v, i) => `
                  <div class="sector-node ${i < litCount ? "lit" : ""}">
                    <span>SEC ${i + 1}</span>
                    <strong>+${v}</strong>
                  </div>
                `).join("")}
              </div>
              <div class="py-readout">total = ${total} ${total >= 80 ? "→ SAFE" : "(need 80)"}</div>
            </div>
          `;
        },
        evaluate(result, code) {
          const usedForLoop = /(^|\n)\s*for\s+\w+\s+in\s+sectors\s*:/.test(code);
          const totalOk = result.ok && result.vars.total === 80;
          const printed80 = result.ok && result.lines.some((l) => l.trim() === "80");
          const printedSafe = result.ok && result.lines.some((l) => l.trim().toUpperCase() === "SAFE");
          return [
            { label: "Use a for loop over sectors", pass: usedForLoop && result.ok },
            { label: "Sum all sectors so total == 80 and print 80", pass: totalOk && printed80 },
            { label: 'Print "SAFE" using an if check', pass: printedSafe }
          ];
        }
      }
    },

    3: {
      name: "Vault Gate",
      css: {
        tag: "LEVEL 3 • CSS GRID & EFFECTS",
        title: "Arrange the Vault Runes",
        filename: "level3.css",
        description:
          "Arrange the 4 cipher runes inside <code>.vault-grid</code> into a <strong>2×2 CSS Grid</strong> with a gap, and make <code>.rune.active</code> stand out with a glowing border and <code>transform</code>!",
        cheatSheet: `
          <div>• <code>display: grid; grid-template-columns: repeat(2, 1fr);</code> creates 2 equal columns.</div>
          <div>• <code>gap: 12px;</code> adds spacing between grid cells.</div>
          <div>• <code>transform: scale(1.08);</code> scales an element up.</div>
        `,
        hints: [
          "On .vault-grid set display: grid; grid-template-columns: repeat(2, 1fr); gap: 14px;",
          "On .rune.active set border-color: #4ade80; box-shadow: 0 0 16px #4ade80; transform: scale(1.08);"
        ],
        starterCode: `.vault-grid {\n  display: block;\n  width: 220px;\n}\n\n.rune.active {\n  border-color: #475569;\n}`,
        solution: `.vault-grid {\n  display: grid;\n  grid-template-columns: repeat(2, 1fr);\n  gap: 14px;\n  width: 220px;\n}\n\n.rune.active {\n  border-color: #4ade80;\n  box-shadow: 0 0 18px rgba(74, 222, 128, 0.55);\n  transform: scale(1.08);\n}`,
        baseCss: `
          html, body { margin: 0; height: 100%; background: transparent; font-family: system-ui, sans-serif; color: #e2e8f0; }
          .vault-room {
            height: 100%; display: flex; flex-direction: column; align-items: center; justify-content: center;
            gap: 12px; padding: 12px; box-sizing: border-box;
          }
          .vault-grid {
            padding: 14px; border-radius: 14px;
            background: rgba(15, 23, 42, 0.8); border: 2px solid #334155;
            box-sizing: border-box;
          }
          .rune {
            height: 62px; border-radius: 10px;
            background: #1e293b; border: 2px solid #475569;
            display: flex; align-items: center; justify-content: center;
            font-size: 24px; font-weight: 700; color: #cbd5e1;
            transition: all 0.25s ease;
          }
          .rune.active { color: #4ade80; }
          .vault-msg { font-size: 12px; color: #94a3b8; }
          .unlocked .vault-grid { border-color: #4ade80; }
          .unlocked .vault-msg { color: #4ade80; }
        `,
        html: `
          <div class="vault-room" id="vault-room">
            <div class="vault-grid" id="vault-grid">
              <div class="rune">α</div>
              <div class="rune active" id="active-rune">β</div>
              <div class="rune">γ</div>
              <div class="rune active">δ</div>
            </div>
            <div class="vault-msg" id="vault-msg">Align the 4 runes into a 2×2 grid</div>
          </div>
        `,
        evaluate(doc) {
          const grid = doc.getElementById("vault-grid");
          const cs = doc.defaultView.getComputedStyle(grid);
          const runes = Array.from(doc.querySelectorAll(".rune")).map((el) => el.getBoundingClientRect());
          const activeEl = doc.getElementById("active-rune");
          const activeCs = doc.defaultView.getComputedStyle(activeEl);

          const isGrid = cs.display === "grid" || cs.display === "inline-grid";
          const isTwoByTwo =
            runes.length === 4 &&
            Math.abs(runes[0].top - runes[1].top) < 6 &&
            Math.abs(runes[2].top - runes[3].top) < 6 &&
            runes[2].top > runes[0].bottom + 4 &&
            runes[1].left > runes[0].right + 4;
          const rowGap = parsePx(cs.rowGap);
          const colGap = parsePx(cs.columnGap);
          const hasGap = rowGap >= 8 && colGap >= 8;

          const hasGlow =
            activeCs.borderTopColor !== "rgb(71, 85, 105)" ||
            (activeCs.boxShadow && activeCs.boxShadow !== "none");
          const hasTransform = activeCs.transform && activeCs.transform !== "none";
          const activeStyled = hasGlow && hasTransform;

          const room = doc.getElementById("vault-room");
          const msg = doc.getElementById("vault-msg");
          if (isGrid && isTwoByTwo && hasGap && activeStyled) {
            room.classList.add("unlocked");
            msg.textContent = "Cipher Grid Aligned! Ready for Python unlock logic.";
          } else {
            room.classList.remove("unlocked");
            msg.textContent = "Align the 4 runes into a 2×2 grid & style .rune.active";
          }

          return [
            { label: "Use CSS Grid with 2 columns on .vault-grid", pass: isGrid && isTwoByTwo },
            { label: "Add a gap of at least 8px between runes", pass: hasGap },
            { label: "Style .rune.active with a highlight color/glow AND transform", pass: activeStyled }
          ];
        }
      },

      python: {
        tag: "LEVEL 3 • PYTHON FUNCTIONS",
        title: "Program the Vault Lock",
        filename: "level3.py",
        description:
          "Write a Python function <code>unlock_gate(code, energy)</code> that returns <code>\"OPEN\"</code> when <code>code == 42</code> and <code>energy >= 50</code>, otherwise returns <code>\"LOCKED\"</code>. Then print the result of <code>unlock_gate(42, 80)</code>.",
        cheatSheet: `
          <div>• Functions: <code>def unlock_gate(code, energy):</code></div>
          <div>• Combine checks with <code>and</code>: <code>if code == 42 and energy >= 50:</code></div>
          <div>• Send a value back with <code>return "OPEN"</code></div>
        `,
        hints: [
          "Inside def unlock_gate(code, energy): check if code == 42 and energy >= 50:",
          "Return \"OPEN\" inside the if block, and return \"LOCKED\" otherwise."
        ],
        starterCode: `def unlock_gate(code, energy):\n    # Return "OPEN" if code == 42 and energy >= 50\n    # Otherwise return "LOCKED"\n    return "LOCKED"\n\nprint(unlock_gate(42, 80))\n`,
        solution: `def unlock_gate(code, energy):\n    if code == 42 and energy >= 50:\n        return "OPEN"\n    return "LOCKED"\n\nprint(unlock_gate(42, 80))`,
        renderVisual(container, result) {
          const cases = [
            { args: [42, 80], expected: "OPEN" },
            { args: [42, 20], expected: "LOCKED" },
            { args: [10, 80], expected: "LOCKED" }
          ];
          const evaluated = cases.map((c) => {
            if (!result || !result.ok || !result.hasFunction("unlock_gate")) {
              return { ...c, actual: "?", pass: false };
            }
            try {
              const actual = result.callFunction("unlock_gate", c.args);
              return { ...c, actual, pass: actual === c.expected };
            } catch {
              return { ...c, actual: "ERR", pass: false };
            }
          });
          const allOpen = evaluated.every((e) => e.pass);
          container.innerHTML = `
            <div class="py-scene">
              <div class="vault-door ${allOpen ? "unlocked" : ""}">
                ${BOT_SVG}
                <div style="font-weight:700;font-size:1.05rem;color:${allOpen ? "#4ade80" : "#94a3b8"}">
                  ${allOpen ? "VAULT OPEN!" : "VAULT LOCKED"}
                </div>
              </div>
              <div class="vault-tests">
                ${evaluated.map((e) => `
                  <span class="test-pill ${result ? (e.pass ? "pass" : "fail") : ""}">
                    (${e.args.join(", ")}) → ${e.actual}
                  </span>
                `).join("")}
              </div>
            </div>
          `;
        },
        evaluate(result) {
          const hasFn = result.ok && result.hasFunction("unlock_gate");
          let openPass = false;
          let lockedPass = false;
          if (hasFn) {
            try {
              openPass = result.callFunction("unlock_gate", [42, 80]) === "OPEN";
              lockedPass =
                result.callFunction("unlock_gate", [42, 20]) === "LOCKED" &&
                result.callFunction("unlock_gate", [10, 80]) === "LOCKED" &&
                result.callFunction("unlock_gate", [42, 50]) === "OPEN";
            } catch {
              openPass = false;
              lockedPass = false;
            }
          }
          const printedOpen = result.ok && result.lines.some((l) => l.trim() === "OPEN");

          return [
            { label: "Define unlock_gate(code, energy) returning \"OPEN\" for (42, 80)", pass: hasFn && openPass },
            { label: "Handle edge cases: (42, 50) → \"OPEN\", (42, 20) & (10, 80) → \"LOCKED\"", pass: lockedPass },
            { label: 'Print "OPEN" to the console', pass: printedOpen }
          ];
        }
      }
    }
  };

  global.GAME_LEVELS = LEVELS;
})(window);
