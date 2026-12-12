(function () {
  "use strict";

  const modal = document.getElementById("games-modal");
  const closeButton = document.getElementById("games-close");
  const tabs = document.getElementById("game-tabs");
  const stage = document.getElementById("game-stage");
  const help = document.getElementById("game-help");

  if (!modal || !stage || !tabs) return;

  let cleanup = null;
  let current = "minesweeper";

  const HELP = {
    minesweeper: "8×8，10 颗雷。左键翻开，右键插旗；手机可先点“标记模式”再点格子。第一下不会踩雷。",
    snake: "8×8 格子。方向键或下方按钮控制，吃到红点加分，撞墙或撞到自己结束。",
    ttt: "3×3 井字棋，你执 X，电脑执 O。先连成三个就赢。",
    g2048: "8×8 版 2048。方向键或滑动合并相同数字，目标是 2048。",
  };

  function readBest(key) {
    try { return Number(localStorage.getItem(key) || 0); } catch (error) { return 0; }
  }

  function writeBest(key, value) {
    try { localStorage.setItem(key, String(value)); } catch (error) {}
  }

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function setTab(name) {
    current = name;
    tabs.querySelectorAll(".game-tab").forEach((button) => {
      const on = button.dataset.game === name;
      button.classList.toggle("active", on);
      button.setAttribute("aria-selected", String(on));
    });
    if (help) help.textContent = HELP[name] || "";
  }

  function stop() {
    if (typeof cleanup === "function") {
      try { cleanup(); } catch (error) {}
      cleanup = null;
    }
    stage.innerHTML = "";
  }

  function select(name) {
    stop();
    setTab(name);
    if (name === "minesweeper") cleanup = minesweeper();
    else if (name === "snake") cleanup = snake();
    else if (name === "ttt") cleanup = ticTacToe();
    else if (name === "g2048") cleanup = game2048();
  }

  function open(name) {
    modal.hidden = false;
    select(name || current);
  }

  function close() {
    modal.hidden = true;
    stop();
  }

  tabs.addEventListener("click", (event) => {
    const button = event.target.closest(".game-tab");
    if (!button) return;
    select(button.dataset.game);
  });

  if (closeButton) closeButton.addEventListener("click", close);
  modal.addEventListener("click", (event) => {
    if (event.target === modal) close();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !modal.hidden) close();
  });

  /* ---------------------------------------------------------------- mines */

  function minesweeper() {
    const SIZE = 8;
    const MINES = 10;
    let cells = [];
    let started = false;
    let over = false;
    let flagMode = false;

    const status = el("div", "game-status");
    const statusText = el("span", "", "点一个格子开始");
    const actions = el("div");
    const flagButton = el("button", "game-btn", "标记模式：关");
    const resetButton = el("button", "game-btn", "重开");
    actions.append(flagButton, document.createTextNode(" "), resetButton);

    const grid = el("div", "mines-grid");
    stage.append(status, grid);
    status.append(statusText, actions);

    function reset() {
      cells = [];
      started = false;
      over = false;
      flagMode = false;
      flagButton.textContent = "标记模式：关";
      grid.innerHTML = "";
      for (let i = 0; i < SIZE * SIZE; i += 1) {
        const button = el("button", "ms-cell");
        button.type = "button";
        button.dataset.index = String(i);
        button.addEventListener("click", () => onCell(i, false));
        button.addEventListener("contextmenu", (event) => {
          event.preventDefault();
          onCell(i, true);
        });
        grid.appendChild(button);
        cells.push({ mine: false, revealed: false, flagged: false, near: 0, button });
      }
      statusText.textContent = "点一个格子开始";
    }

    function neighbors(index) {
      const x = index % SIZE;
      const y = Math.floor(index / SIZE);
      const result = [];
      for (let dy = -1; dy <= 1; dy += 1) {
        for (let dx = -1; dx <= 1; dx += 1) {
          if (!dx && !dy) continue;
          const nx = x + dx;
          const ny = y + dy;
          if (nx >= 0 && nx < SIZE && ny >= 0 && ny < SIZE) result.push(ny * SIZE + nx);
        }
      }
      return result;
    }

    function placeMines(safe) {
      const blocked = new Set([safe, ...neighbors(safe)]);
      const candidates = [];
      for (let i = 0; i < cells.length; i += 1) {
        if (!blocked.has(i)) candidates.push(i);
      }
      const pool = candidates.length >= MINES ? candidates : cells.map((_, i) => i).filter((i) => i !== safe);
      for (let i = pool.length - 1; i > 0; i -= 1) {
        const j = Math.floor(Math.random() * (i + 1));
        [pool[i], pool[j]] = [pool[j], pool[i]];
      }
      pool.slice(0, MINES).forEach((index) => { cells[index].mine = true; });
      cells.forEach((cell, index) => {
        cell.near = neighbors(index).filter((n) => cells[n].mine).length;
      });
    }

    function reveal(index) {
      const cell = cells[index];
      if (over || cell.revealed || cell.flagged) return;
      if (!started) {
        placeMines(index);
        started = true;
      }
      cell.revealed = true;
      if (cell.mine) {
        over = true;
        cells.forEach((item) => { if (item.mine) item.revealed = true; });
        statusText.textContent = "踩到雷了。";
        render();
        return;
      }
      if (cell.near === 0) {
        neighbors(index).forEach((n) => reveal(n));
      }
      render();
      checkWin();
    }

    function checkWin() {
      const safe = cells.filter((cell) => !cell.mine);
      if (safe.every((cell) => cell.revealed)) {
        over = true;
        statusText.textContent = "清完了，赢了。";
      }
    }

    function render() {
      cells.forEach((cell) => {
        const button = cell.button;
        button.className = "ms-cell";
        button.textContent = "";
        if (cell.revealed) {
          button.classList.add("revealed");
          if (cell.mine) {
            button.classList.add("mine");
            button.textContent = "💣";
          } else if (cell.near > 0) {
            button.textContent = String(cell.near);
          }
        } else if (cell.flagged) {
          button.classList.add("flagged");
          button.textContent = "🚩";
        }
      });
    }

    function onCell(index, forceFlag) {
      if (over) return;
      const cell = cells[index];
      const flag = forceFlag || flagMode;
      if (flag) {
        if (!cell.revealed) {
          cell.flagged = !cell.flagged;
          render();
        }
        return;
      }
      reveal(index);
    }

    flagButton.addEventListener("click", () => {
      flagMode = !flagMode;
      flagButton.textContent = flagMode ? "标记模式：开" : "标记模式：关";
    });
    resetButton.addEventListener("click", reset);

    reset();
    return () => {};
  }

  /* ---------------------------------------------------------------- snake */

  function snake() {
    const SIZE = 8;
    const cells = [];
    let snakeBody = [];
    let direction = { x: 1, y: 0 };
    let nextDirection = { x: 1, y: 0 };
    let food = 0;
    let score = 0;
    let timer = null;
    let over = false;
    let best = readBest("syz_snake_best");

    const status = el("div", "game-status");
    const statusText = el("span", "", "得分 0 · 最高 " + best);
    const resetButton = el("button", "game-btn", "重开");
    status.append(statusText, resetButton);

    const grid = el("div", "snake-grid");
    const controls = el("div", "snake-controls");
    const dirs = [
      ["↑", 0, -1],
      ["←", -1, 0],
      ["↓", 0, 1],
      ["→", 1, 0],
    ];
    dirs.forEach(([label, dx, dy]) => {
      const button = el("button", "dpad-btn", label);
      button.type = "button";
      button.addEventListener("click", () => turn(dx, dy));
      controls.appendChild(button);
    });

    stage.append(status, grid, controls);

    for (let i = 0; i < SIZE * SIZE; i += 1) {
      const cell = el("div", "snake-cell");
      grid.appendChild(cell);
      cells.push(cell);
    }

    function reset() {
      clearInterval(timer);
      snakeBody = [{ x: 2, y: 4 }, { x: 1, y: 4 }, { x: 0, y: 4 }];
      direction = { x: 1, y: 0 };
      nextDirection = { x: 1, y: 0 };
      score = 0;
      over = false;
      placeFood();
      render();
      statusText.textContent = "得分 0 · 最高 " + best;
      timer = setInterval(tick, 310);
    }

    function placeFood() {
      const occupied = new Set(snakeBody.map((part) => part.y * SIZE + part.x));
      const free = [];
      for (let i = 0; i < SIZE * SIZE; i += 1) if (!occupied.has(i)) free.push(i);
      if (!free.length) { over = true; return; }
      food = free[Math.floor(Math.random() * free.length)];
    }

    function turn(dx, dy) {
      if (over) return;
      if (dx === -nextDirection.x && dy === -nextDirection.y) return;
      nextDirection = { x: dx, y: dy };
    }

    function tick() {
      if (over) return;
      direction = nextDirection;
      const head = {
        x: snakeBody[0].x + direction.x,
        y: snakeBody[0].y + direction.y,
      };
      if (head.x < 0 || head.x >= SIZE || head.y < 0 || head.y >= SIZE) return end();
      if (snakeBody.some((part) => part.x === head.x && part.y === head.y)) return end();

      snakeBody.unshift(head);
      if (head.y * SIZE + head.x === food) {
        score += 1;
        if (score > best) {
          best = score;
          writeBest("syz_snake_best", best);
        }
        statusText.textContent = "得分 " + score + " · 最高 " + best;
        placeFood();
      } else {
        snakeBody.pop();
      }
      render();
    }

    function end() {
      over = true;
      clearInterval(timer);
      statusText.textContent = "撞到了。得分 " + score + " · 最高 " + best;
    }

    function render() {
      cells.forEach((cell) => { cell.className = "snake-cell"; });
      cells[food].classList.add("food");
      snakeBody.forEach((part, index) => {
        const cell = cells[part.y * SIZE + part.x];
        if (cell) cell.classList.add(index === 0 ? "head" : "body");
      });
    }

    function onKey(event) {
      if (modal.hidden) return;
      const map = {
        ArrowUp: [0, -1], w: [0, -1], W: [0, -1],
        ArrowDown: [0, 1], s: [0, 1], S: [0, 1],
        ArrowLeft: [-1, 0], a: [-1, 0], A: [-1, 0],
        ArrowRight: [1, 0], d: [1, 0], D: [1, 0],
      };
      const move = map[event.key];
      if (!move) return;
      event.preventDefault();
      turn(move[0], move[1]);
    }

    document.addEventListener("keydown", onKey);
    resetButton.addEventListener("click", reset);
    reset();

    return () => {
      clearInterval(timer);
      document.removeEventListener("keydown", onKey);
    };
  }

  /* ------------------------------------------------------------------ ttt */

  function ticTacToe() {
    const board = Array(9).fill("");
    let over = false;
    let wins = [];

    const status = el("div", "game-status");
    const statusText = el("span", "", "你执 X");
    const resetButton = el("button", "game-btn", "重开");
    status.append(statusText, resetButton);

    const grid = el("div", "ttt-grid");
    stage.append(status, grid);

    const cells = [];
    for (let i = 0; i < 9; i += 1) {
      const button = el("button", "ttt-cell");
      button.type = "button";
      button.addEventListener("click", () => play(i));
      grid.appendChild(button);
      cells.push(button);
    }

    function winner() {
      const lines = [
        [0, 1, 2], [3, 4, 5], [6, 7, 8],
        [0, 3, 6], [1, 4, 7], [2, 5, 8],
        [0, 4, 8], [2, 4, 6],
      ];
      for (const line of lines) {
        const [a, b, c] = line;
        if (board[a] && board[a] === board[b] && board[a] === board[c]) {
          return { mark: board[a], line };
        }
      }
      return board.every((value) => value) ? { mark: "draw", line: [] } : null;
    }

    function render() {
      cells.forEach((cell, index) => {
        cell.textContent = board[index];
        cell.classList.toggle("win", wins.includes(index));
      });
    }

    function finish(result) {
      over = true;
      wins = result.line;
      statusText.textContent = result.mark === "draw" ? "平局。" : result.mark === "X" ? "你赢了。" : "电脑赢了。";
      render();
    }

    function minimax(state, player) {
      const result = winnerFor(state);
      if (result) {
        if (result.mark === "O") return 10;
        if (result.mark === "X") return -10;
        return 0;
      }
      const scores = [];
      state.forEach((value, index) => {
        if (value) return;
        state[index] = player;
        scores.push(minimax(state, player === "O" ? "X" : "O"));
        state[index] = "";
      });
      return player === "O" ? Math.max(...scores) : Math.min(...scores);
    }

    function winnerFor(state) {
      const lines = [
        [0, 1, 2], [3, 4, 5], [6, 7, 8],
        [0, 3, 6], [1, 4, 7], [2, 5, 8],
        [0, 4, 8], [2, 4, 6],
      ];
      for (const [a, b, c] of lines) {
        if (state[a] && state[a] === state[b] && state[a] === state[c]) {
          return { mark: state[a] };
        }
      }
      return state.every((value) => value) ? { mark: "draw" } : null;
    }

    function aiMove() {
      const empty = board.map((value, index) => value ? -1 : index).filter((index) => index >= 0);
      if (empty.length && Math.random() < 0.25) {
        board[empty[Math.floor(Math.random() * empty.length)]] = "O";
        return;
      }
      let bestScore = -Infinity;
      let choice = -1;
      board.forEach((value, index) => {
        if (value) return;
        board[index] = "O";
        const score = minimax(board, "X");
        board[index] = "";
        if (score > bestScore) {
          bestScore = score;
          choice = index;
        }
      });
      if (choice >= 0) board[choice] = "O";
    }

    function play(index) {
      if (over || board[index]) return;
      board[index] = "X";
      render();
      let result = winner();
      if (result) return finish(result);
      aiMove();
      render();
      result = winner();
      if (result) finish(result);
    }

    function reset() {
      board.fill("");
      over = false;
      wins = [];
      statusText.textContent = "你执 X";
      render();
    }

    resetButton.addEventListener("click", reset);
    reset();
    return () => {};
  }

  /* --------------------------------------------------------------- 2048 */

  function game2048() {
    const SIZE = 8;
    let board = [];
    let score = 0;
    let over = false;
    let won = false;
    let best = readBest("syz_2048_best");

    const status = el("div", "game-status");
    const statusText = el("span", "", "得分 0 · 最高 " + best);
    const resetButton = el("button", "game-btn", "重开");
    status.append(statusText, resetButton);

    const grid = el("div", "g2048-grid");
    stage.append(status, grid);

    const cells = [];
    for (let i = 0; i < SIZE * SIZE; i += 1) {
      const cell = el("div", "g2048-cell");
      grid.appendChild(cell);
      cells.push(cell);
    }

    const colors = {
      2: "#eee4da", 4: "#ede0c8", 8: "#f2b179", 16: "#f59563",
      32: "#f67c5f", 64: "#f65e3b", 128: "#edcf72", 256: "#edcc61",
      512: "#edc850", 1024: "#edc53f", 2048: "#edc22e",
    };

    function emptyCells() {
      const result = [];
      board.forEach((value, index) => { if (!value) result.push(index); });
      return result;
    }

    function addRandom() {
      const empty = emptyCells();
      if (!empty.length) return;
      const index = empty[Math.floor(Math.random() * empty.length)];
      board[index] = Math.random() < 0.9 ? 2 : 4;
    }

    function reset() {
      board = Array(SIZE * SIZE).fill(0);
      score = 0;
      over = false;
      won = false;
      addRandom();
      addRandom();
      statusText.textContent = "得分 0 · 最高 " + best;
      render();
    }

    function lineValues(line) {
      const values = line.map((index) => board[index]).filter((value) => value);
      const merged = [];
      for (let i = 0; i < values.length; i += 1) {
        if (values[i] === values[i + 1]) {
          merged.push(values[i] * 2);
          score += values[i] * 2;
          i += 1;
        } else {
          merged.push(values[i]);
        }
      }
      while (merged.length < SIZE) merged.push(0);
      return merged;
    }

    function move(dx, dy) {
      if (over) return;
      const before = board.join(",");
      const lines = [];

      if (dx !== 0) {
        for (let y = 0; y < SIZE; y += 1) {
          const line = [];
          for (let x = 0; x < SIZE; x += 1) line.push(y * SIZE + (dx > 0 ? SIZE - 1 - x : x));
          lines.push(line);
        }
      } else {
        for (let x = 0; x < SIZE; x += 1) {
          const line = [];
          for (let y = 0; y < SIZE; y += 1) line.push((dy > 0 ? SIZE - 1 - y : y) * SIZE + x);
          lines.push(line);
        }
      }

      lines.forEach((line) => {
        const merged = lineValues(line);
        line.forEach((index, i) => { board[index] = merged[i]; });
      });

      if (board.join(",") === before) return;
      addRandom();
      if (board.some((value) => value >= 2048) && !won) {
        won = true;
        statusText.textContent = "达成 2048！得分 " + score;
      } else {
        statusText.textContent = "得分 " + score + " · 最高 " + best;
      }
      if (score > best) {
        best = score;
        writeBest("syz_2048_best", best);
      }
      if (!emptyCells().length && !canMove()) {
        over = true;
        statusText.textContent = "没有可移动的了。得分 " + score;
      }
      render();
    }

    function canMove() {
      for (let y = 0; y < SIZE; y += 1) {
        for (let x = 0; x < SIZE; x += 1) {
          const value = board[y * SIZE + x];
          if (x + 1 < SIZE && value === board[y * SIZE + x + 1]) return true;
          if (y + 1 < SIZE && value === board[(y + 1) * SIZE + x]) return true;
        }
      }
      return false;
    }

    function render() {
      board.forEach((value, index) => {
        const cell = cells[index];
        cell.textContent = value || "";
        cell.style.background = value ? (colors[value] || "#3c3a32") : "#efede5";
        cell.style.color = value && value >= 8 ? "#f9f6f2" : "#3a3529";
      });
    }

    function onKey(event) {
      if (modal.hidden) return;
      const map = {
        ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
      };
      const dir = map[event.key];
      if (!dir) return;
      event.preventDefault();
      move(dir[0], dir[1]);
    }

    let touchStart = null;
    function onTouchStart(event) {
      const touch = event.changedTouches[0];
      touchStart = { x: touch.clientX, y: touch.clientY };
    }
    function onTouchEnd(event) {
      if (!touchStart) return;
      const touch = event.changedTouches[0];
      const dx = touch.clientX - touchStart.x;
      const dy = touch.clientY - touchStart.y;
      touchStart = null;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
      if (Math.abs(dx) > Math.abs(dy)) move(dx > 0 ? 1 : -1, 0);
      else move(0, dy > 0 ? 1 : -1);
    }

    document.addEventListener("keydown", onKey);
    grid.addEventListener("touchstart", onTouchStart, { passive: true });
    grid.addEventListener("touchend", onTouchEnd, { passive: true });
    resetButton.addEventListener("click", reset);
    reset();

    return () => {
      document.removeEventListener("keydown", onKey);
      grid.removeEventListener("touchstart", onTouchStart);
      grid.removeEventListener("touchend", onTouchEnd);
    };
  }

  window.SyzGames = { open, close };
})();
