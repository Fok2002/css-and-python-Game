(function (global) {
  "use strict";

  const KEYWORDS = new Set([
    "False", "None", "True", "and", "break", "continue", "def",
    "elif", "else", "for", "if", "in", "is", "not", "or", "pass",
    "return", "while"
  ]);

  const MULTI_OPS = [
    "//=", "**=", "+=", "-=", "*=", "/=", "%=",
    "==", "!=", "<=", ">=", "//", "**"
  ];

  const SINGLE_OPS = new Set(["+", "-", "*", "/", "%", "<", ">", "=", "(", ")", "[", "]", "{", "}", ",", ":", "."]);

  class PyError extends Error {
    constructor(type, message, line) {
      super(`${type}: ${message}${line ? ` (line ${line})` : ""}`);
      this.type = type;
      this.line = line || 0;
    }
  }

  class ReturnSignal {
    constructor(value) { this.value = value; }
  }
  class BreakSignal {}
  class ContinueSignal {}

  function tokenize(source) {
    const lines = source.replace(/\r\n?/g, "\n").split("\n");
    const tokens = [];
    const indentStack = [0];
    let bracketDepth = 0;

    for (let lineIdx = 0; lineIdx < lines.length; lineIdx++) {
      const lineNum = lineIdx + 1;
      const raw = lines[lineIdx];

      // Measure leading spaces when not inside brackets
      let pos = 0;
      if (bracketDepth === 0) {
        let indent = 0;
        while (pos < raw.length && (raw[pos] === " " || raw[pos] === "\t")) {
          indent += raw[pos] === "\t" ? 4 : 1;
          pos++;
        }
        // Skip empty or comment-only lines
        if (pos >= raw.length || raw[pos] === "#") {
          continue;
        }
        const top = indentStack[indentStack.length - 1];
        if (indent > top) {
          indentStack.push(indent);
          tokens.push({ type: "INDENT", value: indent, line: lineNum });
        } else if (indent < top) {
          while (indentStack.length > 1 && indentStack[indentStack.length - 1] > indent) {
            indentStack.pop();
            tokens.push({ type: "DEDENT", value: indent, line: lineNum });
          }
          if (indentStack[indentStack.length - 1] !== indent) {
            throw new PyError("IndentationError", "unindent does not match any outer indentation level", lineNum);
          }
        }
      }

      while (pos < raw.length) {
        const ch = raw[pos];
        if (ch === " " || ch === "\t") {
          pos++;
          continue;
        }
        if (ch === "#") {
          break;
        }

        // f-string check: f"..." or f'...'
        if ((ch === "f" || ch === "F") && (raw[pos + 1] === '"' || raw[pos + 1] === "'")) {
          const quote = raw[pos + 1];
          pos += 2;
          let str = "";
          let closed = false;
          while (pos < raw.length) {
            if (raw[pos] === "\\" && pos + 1 < raw.length) {
              str += unescapeChar(raw[pos + 1]);
              pos += 2;
              continue;
            }
            if (raw[pos] === quote) {
              closed = true;
              pos++;
              break;
            }
            str += raw[pos++];
          }
          if (!closed) throw new PyError("SyntaxError", "unterminated f-string literal", lineNum);
          tokens.push({ type: "FSTRING", value: str, line: lineNum });
          continue;
        }

        // String literal
        if (ch === '"' || ch === "'") {
          const triple = raw.slice(pos, pos + 3) === ch.repeat(3);
          const quoteLen = triple ? 3 : 1;
          pos += quoteLen;
          let str = "";
          let closed = false;
          while (pos < raw.length) {
            if (raw[pos] === "\\" && pos + 1 < raw.length) {
              str += unescapeChar(raw[pos + 1]);
              pos += 2;
              continue;
            }
            if (triple) {
              if (raw.slice(pos, pos + 3) === ch.repeat(3)) {
                closed = true;
                pos += 3;
                break;
              }
            } else if (raw[pos] === ch) {
              closed = true;
              pos++;
              break;
            }
            str += raw[pos++];
          }
          if (!closed) throw new PyError("SyntaxError", "unterminated string literal", lineNum);
          tokens.push({ type: "STRING", value: str, line: lineNum });
          continue;
        }

        // Numbers
        if (/[0-9]/.test(ch) || (ch === "." && /[0-9]/.test(raw[pos + 1] || ""))) {
          const start = pos;
          let seenDot = false;
          while (pos < raw.length && (/[0-9]/.test(raw[pos]) || (raw[pos] === "." && !seenDot))) {
            if (raw[pos] === ".") seenDot = true;
            pos++;
          }
          const numStr = raw.slice(start, pos);
          tokens.push({
            type: "NUMBER",
            value: seenDot ? parseFloat(numStr) : parseInt(numStr, 10),
            line: lineNum
          });
          continue;
        }

        // Identifiers / keywords
        if (/[A-Za-z_]/.test(ch)) {
          const start = pos;
          while (pos < raw.length && /[A-Za-z0-9_]/.test(raw[pos])) pos++;
          const word = raw.slice(start, pos);
          tokens.push({
            type: KEYWORDS.has(word) ? "KW" : "IDENT",
            value: word,
            line: lineNum
          });
          continue;
        }

        // Multi-char operators
        let matched = null;
        for (const op of MULTI_OPS) {
          if (raw.startsWith(op, pos)) {
            matched = op;
            break;
          }
        }
        if (matched) {
          tokens.push({ type: "OP", value: matched, line: lineNum });
          pos += matched.length;
          continue;
        }

        // Single-char operators & brackets
        if (SINGLE_OPS.has(ch)) {
          if (ch === "(" || ch === "[" || ch === "{") bracketDepth++;
          if (ch === ")" || ch === "]" || ch === "}") bracketDepth = Math.max(0, bracketDepth - 1);
          tokens.push({ type: "OP", value: ch, line: lineNum });
          pos++;
          continue;
        }

        throw new PyError("SyntaxError", `unexpected character '${ch}'`, lineNum);
      }

      if (bracketDepth === 0) {
        tokens.push({ type: "NEWLINE", value: "\n", line: lineNum });
      }
    }

    while (indentStack.length > 1) {
      indentStack.pop();
      tokens.push({ type: "DEDENT", value: 0, line: lines.length });
    }
    tokens.push({ type: "EOF", value: "", line: lines.length });
    return tokens;
  }

  function unescapeChar(c) {
    switch (c) {
      case "n": return "\n";
      case "t": return "\t";
      case "r": return "\r";
      case "\\": return "\\";
      case "'": return "'";
      case '"': return '"';
      default: return "\\" + c;
    }
  }

  class Parser {
    constructor(tokens) {
      this.tokens = tokens;
      this.pos = 0;
    }

    peek(offset = 0) {
      return this.tokens[Math.min(this.pos + offset, this.tokens.length - 1)];
    }

    advance() {
      return this.tokens[this.pos++];
    }

    match(type, value) {
      const t = this.peek();
      if (t.type === type && (value === undefined || t.value === value)) {
        this.pos++;
        return t;
      }
      return null;
    }

    expect(type, value, msg) {
      const t = this.peek();
      if (t.type === type && (value === undefined || t.value === value)) {
        this.pos++;
        return t;
      }
      throw new PyError("SyntaxError", msg || `expected ${value || type}, got '${t.value || t.type}'`, t.line);
    }

    parseProgram() {
      const body = [];
      while (this.peek().type !== "EOF") {
        if (this.match("NEWLINE")) continue;
        body.push(this.parseStatement());
      }
      return { type: "Program", body };
    }

    parseBlock(lineNum) {
      this.expect("OP", ":", "expected ':' before block");
      if (this.peek().type !== "NEWLINE") {
        // Single-line suite
        const stmt = this.parseSimpleStatement();
        return [stmt];
      }
      this.expect("NEWLINE");
      this.expect("INDENT", undefined, `expected an indented block after ':' on line ${lineNum}`);
      const stmts = [];
      while (this.peek().type !== "DEDENT" && this.peek().type !== "EOF") {
        if (this.match("NEWLINE")) continue;
        stmts.push(this.parseStatement());
      }
      this.match("DEDENT");
      return stmts;
    }

    parseStatement() {
      const t = this.peek();
      if (t.type === "KW") {
        if (t.value === "if") return this.parseIf();
        if (t.value === "for") return this.parseFor();
        if (t.value === "while") return this.parseWhile();
        if (t.value === "def") return this.parseDef();
      }
      return this.parseSimpleStatement();
    }

    parseSimpleStatement() {
      const t = this.peek();
      let stmt;
      if (t.type === "KW") {
        if (t.value === "return") {
          this.advance();
          let value = null;
          if (this.peek().type !== "NEWLINE" && this.peek().type !== "EOF" && this.peek().type !== "DEDENT") {
            value = this.parseExpression();
          }
          stmt = { type: "Return", value, line: t.line };
        } else if (t.value === "break") {
          this.advance();
          stmt = { type: "Break", line: t.line };
        } else if (t.value === "continue") {
          this.advance();
          stmt = { type: "Continue", line: t.line };
        } else if (t.value === "pass") {
          this.advance();
          stmt = { type: "Pass", line: t.line };
        }
      }

      if (!stmt) {
        const expr = this.parseExpression();
        const opTok = this.peek();
        if (opTok.type === "OP" && (opTok.value === "=" || ["+=", "-=", "*=", "/=", "//=", "%=", "**="].includes(opTok.value))) {
          this.advance();
          const value = this.parseExpression();
          stmt = { type: "Assign", target: expr, op: opTok.value, value, line: opTok.line };
        } else {
          stmt = { type: "ExprStmt", expr, line: t.line };
        }
      }

      if (this.peek().type === "NEWLINE") this.advance();
      return stmt;
    }

    parseIf() {
      const ifTok = this.advance();
      const branches = [];
      const cond = this.parseExpression();
      const body = this.parseBlock(ifTok.line);
      branches.push({ cond, body });

      while (this.peek().type === "KW" && this.peek().value === "elif") {
        const elifTok = this.advance();
        const eCond = this.parseExpression();
        const eBody = this.parseBlock(elifTok.line);
        branches.push({ cond: eCond, body: eBody });
      }

      let elseBody = null;
      if (this.peek().type === "KW" && this.peek().value === "else") {
        const elseTok = this.advance();
        elseBody = this.parseBlock(elseTok.line);
      }
      return { type: "If", branches, elseBody, line: ifTok.line };
    }

    parseFor() {
      const tok = this.advance();
      const target = this.expect("IDENT", undefined, "expected loop variable name").value;
      this.expect("KW", "in", "expected 'in' in for loop");
      const iter = this.parseExpression();
      const body = this.parseBlock(tok.line);
      return { type: "For", target, iter, body, line: tok.line };
    }

    parseWhile() {
      const tok = this.advance();
      const cond = this.parseExpression();
      const body = this.parseBlock(tok.line);
      return { type: "While", cond, body, line: tok.line };
    }

    parseDef() {
      const tok = this.advance();
      const name = this.expect("IDENT", undefined, "expected function name").value;
      this.expect("OP", "(", "expected '(' after function name");
      const params = [];
      while (!(this.peek().type === "OP" && this.peek().value === ")")) {
        const p = this.expect("IDENT", undefined, "expected parameter name").value;
        let defVal = null;
        if (this.match("OP", "=")) {
          defVal = this.parseExpression();
        }
        params.push({ name: p, defaultExpr: defVal });
        if (!this.match("OP", ",")) break;
      }
      this.expect("OP", ")", "expected ')' after parameters");
      const body = this.parseBlock(tok.line);
      return { type: "Def", name, params, body, line: tok.line };
    }

    parseExpression() {
      return this.parseTernary();
    }

    parseTernary() {
      const expr = this.parseOr();
      if (this.peek().type === "KW" && this.peek().value === "if") {
        const tok = this.advance();
        const cond = this.parseOr();
        this.expect("KW", "else", "expected 'else' in conditional expression");
        const alt = this.parseTernary();
        return { type: "Ternary", cond, cons: expr, alt, line: tok.line };
      }
      return expr;
    }

    parseOr() {
      let left = this.parseAnd();
      while (this.peek().type === "KW" && this.peek().value === "or") {
        const tok = this.advance();
        left = { type: "BoolOp", op: "or", left, right: this.parseAnd(), line: tok.line };
      }
      return left;
    }

    parseAnd() {
      let left = this.parseNot();
      while (this.peek().type === "KW" && this.peek().value === "and") {
        const tok = this.advance();
        left = { type: "BoolOp", op: "and", left, right: this.parseNot(), line: tok.line };
      }
      return left;
    }

    parseNot() {
      if (this.peek().type === "KW" && this.peek().value === "not") {
        const tok = this.advance();
        return { type: "UnaryOp", op: "not", arg: this.parseNot(), line: tok.line };
      }
      return this.parseCompare();
    }

    parseCompare() {
      const left = this.parseAdd();
      const ops = [];
      const comparators = [];

      while (true) {
        const t = this.peek();
        if (t.type === "OP" && ["==", "!=", "<", "<=", ">", ">="].includes(t.value)) {
          this.advance();
          ops.push(t.value);
          comparators.push(this.parseAdd());
        } else if (t.type === "KW" && t.value === "in") {
          this.advance();
          ops.push("in");
          comparators.push(this.parseAdd());
        } else if (t.type === "KW" && t.value === "not" && this.peek(1).type === "KW" && this.peek(1).value === "in") {
          this.advance();
          this.advance();
          ops.push("not in");
          comparators.push(this.parseAdd());
        } else if (t.type === "KW" && t.value === "is") {
          this.advance();
          if (this.peek().type === "KW" && this.peek().value === "not") {
            this.advance();
            ops.push("is not");
          } else {
            ops.push("is");
          }
          comparators.push(this.parseAdd());
        } else {
          break;
        }
      }

      if (ops.length === 0) return left;
      return { type: "Compare", left, ops, comparators, line: left.line };
    }

    parseAdd() {
      let left = this.parseMul();
      while (this.peek().type === "OP" && (this.peek().value === "+" || this.peek().value === "-")) {
        const tok = this.advance();
        left = { type: "BinOp", op: tok.value, left, right: this.parseMul(), line: tok.line };
      }
      return left;
    }

    parseMul() {
      let left = this.parseUnary();
      while (this.peek().type === "OP" && ["*", "/", "//", "%"].includes(this.peek().value)) {
        const tok = this.advance();
        left = { type: "BinOp", op: tok.value, left, right: this.parseUnary(), line: tok.line };
      }
      return left;
    }

    parseUnary() {
      const t = this.peek();
      if (t.type === "OP" && (t.value === "-" || t.value === "+")) {
        this.advance();
        return { type: "UnaryOp", op: t.value, arg: this.parseUnary(), line: t.line };
      }
      return this.parsePower();
    }

    parsePower() {
      const left = this.parsePostfix();
      if (this.peek().type === "OP" && this.peek().value === "**") {
        const tok = this.advance();
        return { type: "BinOp", op: "**", left, right: this.parseUnary(), line: tok.line };
      }
      return left;
    }

    parsePostfix() {
      let node = this.parsePrimary();
      while (true) {
        if (this.match("OP", "(")) {
          const args = [];
          while (!(this.peek().type === "OP" && this.peek().value === ")")) {
            args.push(this.parseExpression());
            if (!this.match("OP", ",")) break;
          }
          this.expect("OP", ")", "expected ')' after arguments");
          node = { type: "Call", callee: node, args, line: node.line };
        } else if (this.match("OP", "[")) {
          let start = null, end = null, isSlice = false;
          if (!(this.peek().type === "OP" && this.peek().value === ":")) {
            start = this.parseExpression();
          }
          if (this.match("OP", ":")) {
            isSlice = true;
            if (!(this.peek().type === "OP" && this.peek().value === "]")) {
              end = this.parseExpression();
            }
          }
          this.expect("OP", "]", "expected ']'");
          node = isSlice
            ? { type: "Slice", obj: node, start, end, line: node.line }
            : { type: "Index", obj: node, index: start, line: node.line };
        } else if (this.match("OP", ".")) {
          const attr = this.expect("IDENT", undefined, "expected attribute name after '.'").value;
          node = { type: "Attr", obj: node, attr, line: node.line };
        } else {
          break;
        }
      }
      return node;
    }

    parsePrimary() {
      const t = this.peek();
      if (t.type === "NUMBER") {
        this.advance();
        return { type: "Literal", value: t.value, line: t.line };
      }
      if (t.type === "STRING") {
        this.advance();
        return { type: "Literal", value: t.value, line: t.line };
      }
      if (t.type === "FSTRING") {
        this.advance();
        return { type: "FString", template: t.value, line: t.line };
      }
      if (t.type === "KW") {
        if (t.value === "True") { this.advance(); return { type: "Literal", value: true, line: t.line }; }
        if (t.value === "False") { this.advance(); return { type: "Literal", value: false, line: t.line }; }
        if (t.value === "None") { this.advance(); return { type: "Literal", value: null, line: t.line }; }
      }
      if (t.type === "IDENT") {
        this.advance();
        return { type: "Var", name: t.value, line: t.line };
      }
      if (this.match("OP", "(")) {
        if (this.match("OP", ")")) {
          return { type: "List", items: [], line: t.line };
        }
        const first = this.parseExpression();
        if (this.match("OP", ",")) {
          const items = [first];
          while (!(this.peek().type === "OP" && this.peek().value === ")")) {
            items.push(this.parseExpression());
            if (!this.match("OP", ",")) break;
          }
          this.expect("OP", ")", "expected ')'");
          return { type: "List", items, line: t.line };
        }
        this.expect("OP", ")", "expected ')'");
        return first;
      }
      if (this.match("OP", "[")) {
        const items = [];
        while (!(this.peek().type === "OP" && this.peek().value === "]")) {
          items.push(this.parseExpression());
          if (!this.match("OP", ",")) break;
        }
        this.expect("OP", "]", "expected ']'");
        return { type: "List", items, line: t.line };
      }
      if (this.match("OP", "{")) {
        const entries = [];
        while (!(this.peek().type === "OP" && this.peek().value === "}")) {
          const key = this.parseExpression();
          this.expect("OP", ":", "expected ':' in dict literal");
          const val = this.parseExpression();
          entries.push({ key, val });
          if (!this.match("OP", ",")) break;
        }
        this.expect("OP", "}", "expected '}'");
        return { type: "Dict", entries, line: t.line };
      }

      throw new PyError("SyntaxError", `unexpected token '${t.value || t.type}'`, t.line);
    }
  }

  class Scope {
    constructor(parent = null) {
      this.vars = Object.create(null);
      this.parent = parent;
    }
    get(name, line) {
      if (Object.prototype.hasOwnProperty.call(this.vars, name)) return this.vars[name];
      if (this.parent) return this.parent.get(name, line);
      throw new PyError("NameError", `name '${name}' is not defined`, line);
    }
    set(name, value) {
      this.vars[name] = value;
    }
    has(name) {
      if (Object.prototype.hasOwnProperty.call(this.vars, name)) return true;
      return this.parent ? this.parent.has(name) : false;
    }
  }

  function pyTruthy(val) {
    if (val === null || val === false || val === 0 || val === "") return false;
    if (Array.isArray(val)) return val.length > 0;
    if (typeof val === "object" && !val.__pyFunc && !val.__pyBuiltin) {
      return Object.keys(val).length > 0;
    }
    return Boolean(val);
  }

  function pyRepr(val) {
    if (val === null) return "None";
    if (val === true) return "True";
    if (val === false) return "False";
    if (typeof val === "string") return `'${val}'`;
    if (Array.isArray(val)) return "[" + val.map(pyRepr).join(", ") + "]";
    if (typeof val === "object" && !val.__pyFunc) {
      const pairs = Object.entries(val).map(([k, v]) => `${pyRepr(k)}: ${pyRepr(v)}`);
      return "{" + pairs.join(", ") + "}";
    }
    return String(val);
  }

  function pyStr(val) {
    if (typeof val === "string") return val;
    return pyRepr(val);
  }

  function createBuiltins(stdoutLines) {
    return {
      print: {
        __pyBuiltin: true,
        call: (args) => {
          stdoutLines.push(args.map(pyStr).join(" "));
          return null;
        }
      },
      len: {
        __pyBuiltin: true,
        call: ([x], line) => {
          if (typeof x === "string" || Array.isArray(x)) return x.length;
          if (x && typeof x === "object") return Object.keys(x).length;
          throw new PyError("TypeError", "object has no len()", line);
        }
      },
      range: {
        __pyBuiltin: true,
        call: (args, line) => {
          let start = 0, stop = 0, step = 1;
          if (args.length === 1) stop = args[0];
          else if (args.length === 2) { start = args[0]; stop = args[1]; }
          else if (args.length === 3) { start = args[0]; stop = args[1]; step = args[2]; }
          else throw new PyError("TypeError", "range() expects 1 to 3 arguments", line);
          if (step === 0) throw new PyError("ValueError", "range() arg 3 must not be zero", line);
          const out = [];
          if (step > 0) {
            for (let i = start; i < stop; i += step) out.push(i);
          } else {
            for (let i = start; i > stop; i += step) out.push(i);
          }
          return out;
        }
      },
      sum: {
        __pyBuiltin: true,
        call: ([xs, start = 0], line) => {
          if (!Array.isArray(xs)) throw new PyError("TypeError", "sum() expects a list", line);
          return xs.reduce((a, b) => a + b, start);
        }
      },
      min: {
        __pyBuiltin: true,
        call: (args) => {
          const xs = args.length === 1 && Array.isArray(args[0]) ? args[0] : args;
          return Math.min(...xs);
        }
      },
      max: {
        __pyBuiltin: true,
        call: (args) => {
          const xs = args.length === 1 && Array.isArray(args[0]) ? args[0] : args;
          return Math.max(...xs);
        }
      },
      abs: { __pyBuiltin: true, call: ([x]) => Math.abs(x) },
      int: { __pyBuiltin: true, call: ([x]) => parseInt(x, 10) },
      float: { __pyBuiltin: true, call: ([x]) => parseFloat(x) },
      str: { __pyBuiltin: true, call: ([x]) => pyStr(x) },
      bool: { __pyBuiltin: true, call: ([x]) => pyTruthy(x) },
      round: {
        __pyBuiltin: true,
        call: ([x, ndigits = 0]) => {
          const f = Math.pow(10, ndigits);
          return Math.round(x * f) / f;
        }
      },
      enumerate: {
        __pyBuiltin: true,
        call: ([xs, start = 0]) => xs.map((v, i) => [start + i, v])
      },
      sorted: {
        __pyBuiltin: true,
        call: ([xs]) => [...xs].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0))
      },
      type: {
        __pyBuiltin: true,
        call: ([x]) => {
          if (x === null) return "<class 'NoneType'>";
          if (typeof x === "boolean") return "<class 'bool'>";
          if (typeof x === "number") return Number.isInteger(x) ? "<class 'int'>" : "<class 'float'>";
          if (typeof x === "string") return "<class 'str'>";
          if (Array.isArray(x)) return "<class 'list'>";
          return "<class 'dict'>";
        }
      }
    };
  }

  function run(source) {
    const stdoutLines = [];
    const globalScope = new Scope(null);
    const builtins = createBuiltins(stdoutLines);
    for (const [k, v] of Object.entries(builtins)) {
      globalScope.set(k, v);
    }

    let steps = 0;
    const MAX_STEPS = 25000;
    function tick(line) {
      steps++;
      if (steps > MAX_STEPS) {
        throw new PyError("RuntimeError", "execution limit exceeded (check for infinite loops)", line);
      }
    }

    function evalBlock(stmts, scope) {
      for (const s of stmts) {
        evalStmt(s, scope);
      }
    }

    function evalStmt(stmt, scope) {
      tick(stmt.line);
      switch (stmt.type) {
        case "Pass": return;
        case "Break": throw new BreakSignal();
        case "Continue": throw new ContinueSignal();
        case "Return":
          throw new ReturnSignal(stmt.value ? evalExpr(stmt.value, scope) : null);
        case "ExprStmt":
          evalExpr(stmt.expr, scope);
          return;
        case "Assign": {
          const rhs = evalExpr(stmt.value, scope);
          if (stmt.target.type === "Var") {
            const name = stmt.target.name;
            if (stmt.op === "=") {
              scope.set(name, rhs);
            } else {
              const cur = scope.get(name, stmt.line);
              scope.set(name, applyAugOp(stmt.op, cur, rhs, stmt.line));
            }
          } else if (stmt.target.type === "Index") {
            const obj = evalExpr(stmt.target.obj, scope);
            const idx = evalExpr(stmt.target.index, scope);
            if (stmt.op === "=") {
              obj[idx] = rhs;
            } else {
              obj[idx] = applyAugOp(stmt.op, obj[idx], rhs, stmt.line);
            }
          } else {
            throw new PyError("SyntaxError", "cannot assign to expression", stmt.line);
          }
          return;
        }
        case "If": {
          for (const br of stmt.branches) {
            if (pyTruthy(evalExpr(br.cond, scope))) {
              evalBlock(br.body, scope);
              return;
            }
          }
          if (stmt.elseBody) {
            evalBlock(stmt.elseBody, scope);
          }
          return;
        }
        case "For": {
          const iterVal = evalExpr(stmt.iter, scope);
          if (!Array.isArray(iterVal) && typeof iterVal !== "string") {
            throw new PyError("TypeError", "object is not iterable", stmt.line);
          }
          for (const item of iterVal) {
            scope.set(stmt.target, item);
            try {
              evalBlock(stmt.body, scope);
            } catch (sig) {
              if (sig instanceof BreakSignal) break;
              if (sig instanceof ContinueSignal) continue;
              throw sig;
            }
          }
          return;
        }
        case "While": {
          while (pyTruthy(evalExpr(stmt.cond, scope))) {
            tick(stmt.line);
            try {
              evalBlock(stmt.body, scope);
            } catch (sig) {
              if (sig instanceof BreakSignal) break;
              if (sig instanceof ContinueSignal) continue;
              throw sig;
            }
          }
          return;
        }
        case "Def": {
          const fnObj = {
            __pyFunc: true,
            name: stmt.name,
            params: stmt.params,
            body: stmt.body,
            closure: scope,
            line: stmt.line
          };
          scope.set(stmt.name, fnObj);
          return;
        }
      }
    }

    function applyAugOp(op, a, b, line) {
      const bin = op.slice(0, -1);
      return evalBinOp(bin, a, b, line);
    }

    function evalBinOp(op, a, b, line) {
      switch (op) {
        case "+": return a + b;
        case "-": return a - b;
        case "*":
          if (typeof a === "string" && typeof b === "number") return a.repeat(Math.max(0, b));
          if (Array.isArray(a) && typeof b === "number") {
            let out = [];
            for (let i = 0; i < b; i++) out = out.concat(a);
            return out;
          }
          return a * b;
        case "/":
          if (b === 0) throw new PyError("ZeroDivisionError", "division by zero", line);
          return a / b;
        case "//":
          if (b === 0) throw new PyError("ZeroDivisionError", "integer division by zero", line);
          return Math.floor(a / b);
        case "%":
          if (b === 0) throw new PyError("ZeroDivisionError", "modulo by zero", line);
          return ((a % b) + b) % b;
        case "**": return Math.pow(a, b);
      }
      throw new PyError("RuntimeError", `unsupported operator '${op}'`, line);
    }

    function callFn(fn, args, line) {
      if (fn && fn.__pyBuiltin) {
        return fn.call(args, line);
      }
      if (fn && fn.__pyFunc) {
        const local = new Scope(fn.closure);
        for (let i = 0; i < fn.params.length; i++) {
          const p = fn.params[i];
          if (i < args.length) {
            local.set(p.name, args[i]);
          } else if (p.defaultExpr) {
            local.set(p.name, evalExpr(p.defaultExpr, fn.closure));
          } else {
            throw new PyError("TypeError", `${fn.name}() missing required argument: '${p.name}'`, line);
          }
        }
        try {
          evalBlock(fn.body, local);
        } catch (sig) {
          if (sig instanceof ReturnSignal) return sig.value;
          throw sig;
        }
        return null;
      }
      if (typeof fn === "function") {
        return fn(...args);
      }
      throw new PyError("TypeError", "object is not callable", line);
    }

    function evalExpr(expr, scope) {
      tick(expr.line);
      switch (expr.type) {
        case "Literal": return expr.value;
        case "Var": return scope.get(expr.name, expr.line);
        case "List": return expr.items.map((it) => evalExpr(it, scope));
        case "Dict": {
          const obj = {};
          for (const e of expr.entries) {
            obj[evalExpr(e.key, scope)] = evalExpr(e.val, scope);
          }
          return obj;
        }
        case "FString": {
          return expr.template.replace(/\{([^}]+)\}/g, (_, inner) => {
            const subTokens = tokenize(inner.trim());
            const subParser = new Parser(subTokens);
            const subAst = subParser.parseExpression();
            return pyStr(evalExpr(subAst, scope));
          });
        }
        case "UnaryOp": {
          const v = evalExpr(expr.arg, scope);
          if (expr.op === "-") return -v;
          if (expr.op === "+") return +v;
          if (expr.op === "not") return !pyTruthy(v);
          return v;
        }
        case "BinOp": {
          const l = evalExpr(expr.left, scope);
          const r = evalExpr(expr.right, scope);
          return evalBinOp(expr.op, l, r, expr.line);
        }
        case "BoolOp": {
          const l = evalExpr(expr.left, scope);
          if (expr.op === "and") return pyTruthy(l) ? evalExpr(expr.right, scope) : l;
          return pyTruthy(l) ? l : evalExpr(expr.right, scope);
        }
        case "Ternary":
          return pyTruthy(evalExpr(expr.cond, scope))
            ? evalExpr(expr.cons, scope)
            : evalExpr(expr.alt, scope);
        case "Compare": {
          let leftVal = evalExpr(expr.left, scope);
          for (let i = 0; i < expr.ops.length; i++) {
            const op = expr.ops[i];
            const rightVal = evalExpr(expr.comparators[i], scope);
            if (!comparePair(op, leftVal, rightVal)) return false;
            leftVal = rightVal;
          }
          return true;
        }
        case "Index": {
          const obj = evalExpr(expr.obj, scope);
          let idx = evalExpr(expr.index, scope);
          if ((Array.isArray(obj) || typeof obj === "string") && typeof idx === "number") {
            if (idx < 0) idx = obj.length + idx;
            if (idx < 0 || idx >= obj.length) {
              throw new PyError("IndexError", "index out of range", expr.line);
            }
            return obj[idx];
          }
          if (obj && typeof obj === "object") {
            if (!(idx in obj)) throw new PyError("KeyError", String(idx), expr.line);
            return obj[idx];
          }
          throw new PyError("TypeError", "object is not subscriptable", expr.line);
        }
        case "Slice": {
          const obj = evalExpr(expr.obj, scope);
          const s = expr.start ? evalExpr(expr.start, scope) : 0;
          const e = expr.end ? evalExpr(expr.end, scope) : obj.length;
          return obj.slice(s, e);
        }
        case "Attr": {
          const obj = evalExpr(expr.obj, scope);
          const attr = expr.attr;
          if (Array.isArray(obj)) {
            if (attr === "append") return (x) => { obj.push(x); return null; };
            if (attr === "pop") return () => obj.pop();
          }
          if (typeof obj === "string") {
            if (attr === "upper") return () => obj.toUpperCase();
            if (attr === "lower") return () => obj.toLowerCase();
            if (attr === "strip") return () => obj.trim();
            if (attr === "split") return (sep = " ") => obj.split(sep);
            if (attr === "join") return (xs) => xs.join(obj);
          }
          throw new PyError("AttributeError", `object has no attribute '${attr}'`, expr.line);
        }
        case "Call": {
          const fn = evalExpr(expr.callee, scope);
          const args = expr.args.map((a) => evalExpr(a, scope));
          return callFn(fn, args, expr.line);
        }
      }
    }

    function comparePair(op, a, b) {
      switch (op) {
        case "==": return deepEqual(a, b);
        case "!=": return !deepEqual(a, b);
        case "<": return a < b;
        case "<=": return a <= b;
        case ">": return a > b;
        case ">=": return a >= b;
        case "is": return a === b;
        case "is not": return a !== b;
        case "in":
          if (typeof b === "string") return b.includes(String(a));
          if (Array.isArray(b)) return b.some((x) => deepEqual(x, a));
          if (b && typeof b === "object") return String(a) in b;
          return false;
        case "not in":
          return !comparePair("in", a, b);
      }
      return false;
    }

    function deepEqual(a, b) {
      if (a === b) return true;
      if (Array.isArray(a) && Array.isArray(b)) {
        return a.length === b.length && a.every((v, i) => deepEqual(v, b[i]));
      }
      return false;
    }

    try {
      const tokens = tokenize(source);
      const ast = new Parser(tokens).parseProgram();
      evalBlock(ast.body, globalScope);

      return {
        ok: true,
        stdout: stdoutLines.join("\n"),
        lines: stdoutLines,
        vars: globalScope.vars,
        hasFunction: (name) => Boolean(globalScope.vars[name] && globalScope.vars[name].__pyFunc),
        callFunction: (name, args = []) => {
          const fn = globalScope.vars[name];
          if (!fn || !fn.__pyFunc) {
            throw new PyError("NameError", `function '${name}' is not defined`);
          }
          return callFn(fn, args, fn.line);
        }
      };
    } catch (err) {
      return {
        ok: false,
        stdout: stdoutLines.join("\n"),
        lines: stdoutLines,
        vars: globalScope.vars,
        error: err.message || String(err)
      };
    }
  }

  global.PythonRunner = { run };
})(typeof window !== "undefined" ? window : globalThis);
