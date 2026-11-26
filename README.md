# Code Quest — CSS & Python Game (Levels 1–3)

An interactive browser-based coding game where you help **PyBot** boot up, cross a laser chasm, and unlock a cipher vault by solving **CSS** and **Python** challenges across **3 levels** (6 playable stages).

## Features

- **Dual-Track Learning (CSS + Python):** Every level has a **Part A (CSS)** visual styling challenge and a **Part B (Python)** logic challenge.
- **Real Live CSS Evaluation:** Styles execute inside an isolated preview iframe and are verified against actual computed styles (`getComputedStyle`) and layout geometry (`getBoundingClientRect`).
- **Built-in Client-Side Python Runner:** Runs directly in the browser with zero backend or external dependencies, supporting variables, arithmetic, strings/f-strings, lists/dicts, `if`/`elif`/`else`, `for`/`while` loops, `def`/`return` functions, and standard builtins (`print`, `len`, `range`, `sum`, etc.).
- **Interactive IDE Controls:** Line numbers, `Tab` indentation, `Ctrl+Enter` (`Cmd+Enter` on Mac) to run code, quick-reference guides, step-by-step hints, solution reveal, XP progress, and `localStorage` save state.

## Levels Overview

1. **Level 1 — Boot Core**
   - **Part A (CSS):** Size, round (`border-radius: 50%`), and light up `.core`.
   - **Part B (Python):** Variables, multiplication, and `print()` output.
2. **Level 2 — Laser Bridge**
   - **Part A (CSS):** Flexbox alignment (`display: flex`, `justify-content`, `align-items`) on `.bridge`.
   - **Part B (Python):** `for` loops over lists and `if` conditionals.
3. **Level 3 — Vault Gate**
   - **Part A (CSS):** 2×2 CSS Grid (`display: grid`, `grid-template-columns`, `gap`) and `.rune.active` styling with `transform`.
   - **Part B (Python):** Writing and returning values from `unlock_gate(code, energy)` tested against multiple cases.

## How to Run

### Option 1: Open Directly
Open `index.html` in any modern web browser.

### Option 2: Serve Locally
Run any static file server from the project folder, for example:

```bash
python -m http.server 8765
```

Then visit `http://localhost:8765/`.

## Project Structure

- `index.html` — Main application layout and split-pane workspace
- `styles.css` — Dark IDE and arcade stage styling
- `pythonRunner.js` — Client-side Python tokenizer, parser, and AST evaluator
- `levels.js` — Level 1–3 CSS and Python challenges, visualizers, and validators
- `app.js` — Editor behavior, stage switching, XP/progress persistence, and confetti FX
