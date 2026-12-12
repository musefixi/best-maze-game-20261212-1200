// All drawing for Luma Lantern Maze: the crystal garden, the fog-of-war
// chart, the HUD, and the title / pause / victory overlays. Pure canvas 2D.

import { cellKey } from "./maze-generator.js";
import { LEVELS, chartedPercent, crystalsHeld, finalBreakdown, formatTime, liveScore } from "./game-world.js";

export const VIEW = { width: 1280, height: 800 };
export const MAZE_BOX = { x: 24, y: 88, w: 844, h: 640 };
export const PANEL_BOX = { x: 888, y: 88, w: 368, h: 640 };
export const TOP_BUTTONS = [
  { id: "pause", label: "Pause", x: 1028, y: 16, w: 74, h: 38 },
  { id: "mute", label: "Sound", x: 1110, y: 16, w: 74, h: 38 },
  { id: "new", label: "New", x: 1192, y: 16, w: 64, h: 38 },
];
export const TITLE_CARDS = LEVELS.map((level, i) => ({
  levelIndex: i, x: 150 + i * 340, y: 430, w: 300, h: 190,
}));
export const WIN_BUTTON = { id: "next", label: "Next garden  (Enter)", x: 470, y: 612, w: 340, h: 56 };

const INK = "#eef4ff";
const MUTED = "#9fb3d9";
const GOLD = "#ffd54f";
const MINT = "#69f0ae";
const CRYSTAL_COLOURS = ["#4dd0e1", "#f48fb1", "#b388ff"];

export function mazeGeometry(run) {
  const cell = Math.min(MAZE_BOX.w / run.maze.cols, MAZE_BOX.h / run.maze.rows);
  const w = cell * run.maze.cols;
  const h = cell * run.maze.rows;
  return { cell, x: MAZE_BOX.x + (MAZE_BOX.w - w) / 2, y: MAZE_BOX.y + (MAZE_BOX.h - h) / 2, w, h };
}

export function cellCentre(geometry, cellX, cellY) {
  return {
    x: geometry.x + (cellX + 0.5) * geometry.cell,
    y: geometry.y + (cellY + 0.5) * geometry.cell,
  };
}

export function drawScene(ctx, state) {
  const { run } = state;
  paintBackdrop(ctx, state.now);
  drawTopBar(ctx, state);
  drawMazePanel(ctx, state);
  drawSidePanel(ctx, state);
  drawHintBar(ctx, state);
  if (state.screen === "title") drawTitle(ctx, state);
  if (state.screen === "paused") drawPaused(ctx);
  if (state.screen === "won") drawVictory(ctx, run);
}

function paintBackdrop(ctx, now) {
  const gradient = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  gradient.addColorStop(0, "#101736");
  gradient.addColorStop(0.55, "#0a1028");
  gradient.addColorStop(1, "#070b1d");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Fireflies drifting over the garden wall.
  for (let i = 0; i < 42; i++) {
    const fx = ((i * 173 + now * 9 * (1 + (i % 5) * 0.22)) % VIEW.width);
    const fy = 40 + ((i * 97) % 720) + Math.sin(now * 1.4 + i) * 7;
    ctx.fillStyle = `rgba(255, 224, 130, ${0.16 + 0.13 * Math.sin(now * 2 + i * 1.7)})`;
    ctx.beginPath();
    ctx.arc(fx, fy, 2.1, 0, Math.PI * 2);
    ctx.fill();
  }
}

function roundedRect(ctx, x, y, w, h, radius) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function panel(ctx, box, fill = "rgba(16, 24, 54, 0.88)") {
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.45)";
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 6;
  roundedRect(ctx, box.x, box.y, box.w, box.h, 16);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.restore();
  roundedRect(ctx, box.x, box.y, box.w, box.h, 16);
  ctx.strokeStyle = "rgba(125, 211, 252, 0.35)";
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function text(ctx, value, x, y, { size = 18, colour = INK, weight = 700, align = "left" } = {}) {
  ctx.fillStyle = colour;
  ctx.font = `${weight} ${size}px "Trebuchet MS", "Segoe UI", sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = "middle";
  ctx.fillText(value, x, y);
}

function drawTopBar(ctx, state) {
  const { run } = state;
  text(ctx, "✦ LUMA LANTERN MAZE", 28, 36, { size: 27, colour: GOLD, weight: 900 });
  text(ctx, run.level.name, 372, 36, { size: 20, colour: MINT });
  const stats = [
    ["TIME", formatTime(run.elapsed)],
    ["STEPS", `${run.steps} / par ${run.par}`],
    ["CRYSTALS", `${crystalsHeld(run)} / ${run.crystals.length}`],
    ["SCORE", `${liveScore(run)}`],
  ];
  stats.forEach(([label, value], i) => {
    const x = 548 + i * 118;
    text(ctx, label, x, 24, { size: 12, colour: MUTED, weight: 800 });
    text(ctx, value, x, 47, { size: 21, weight: 900 });
  });
  for (const button of TOP_BUTTONS) {
    const label = button.id === "mute" && state.muted ? "Muted"
      : button.id === "pause" && state.screen === "paused" ? "Resume" : button.label;
    roundedRect(ctx, button.x, button.y, button.w, button.h, 10);
    ctx.fillStyle = "rgba(38, 54, 104, 0.95)";
    ctx.fill();
    ctx.strokeStyle = "rgba(125, 211, 252, 0.5)";
    ctx.stroke();
    text(ctx, label, button.x + button.w / 2, button.y + button.h / 2 + 1,
      { size: 15, align: "center" });
  }
}

function drawMazePanel(ctx, state) {
  const { run } = state;
  panel(ctx, { x: 14, y: 78, w: 864, h: 660 });
  const geometry = mazeGeometry(run);
  const { cell } = geometry;

  // Corridor floors: charted ground glows warm, uncharted stays deep blue.
  for (const mazeCell of run.maze.cells) {
    const x = geometry.x + mazeCell.x * cell;
    const y = geometry.y + mazeCell.y * cell;
    const charted = run.revealed.has(cellKey(mazeCell.x, mazeCell.y));
    const checker = (mazeCell.x + mazeCell.y) % 2 === 0;
    ctx.fillStyle = charted
      ? (checker ? "#26356b" : "#222f60")
      : (checker ? "#141d42" : "#121a3c");
    ctx.fillRect(x, y, cell + 0.5, cell + 0.5);
  }

  // The lantern trail: a dotted amber thread through charted corridors.
  ctx.fillStyle = "rgba(255, 183, 77, 0.75)";
  for (const key of run.trail) {
    const [tx, ty] = key.split(",").map(Number);
    const centre = cellCentre(geometry, tx, ty);
    ctx.beginPath();
    ctx.arc(centre.x, centre.y, Math.max(2, cell * 0.07), 0, Math.PI * 2);
    ctx.fill();
  }

  drawPortals(ctx, run, geometry, state.now);
  drawCrystals(ctx, run, geometry, state.now);
  drawWalls(ctx, run, geometry);
  // Key and exit draw after the hedges so their labels never hide under a wall.
  if (!run.hasKey) drawKey(ctx, run, geometry, state.now);
  drawExit(ctx, run, geometry, state.now);
  drawLanternKeeper(ctx, run, geometry, state.now);

  // Objective banner inside the maze frame.
  const banner = run.hasKey ? "Key in hand — the exit is OPEN" : "Find the golden key first";
  roundedRect(ctx, 34, 96, 372, 36, 18);
  ctx.fillStyle = run.hasKey ? "rgba(27, 94, 32, 0.92)" : "rgba(74, 52, 8, 0.92)";
  ctx.fill();
  ctx.strokeStyle = run.hasKey ? MINT : GOLD;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  text(ctx, banner, 220, 115, { size: 17, align: "center", weight: 900 });
}

function drawWalls(ctx, run, geometry) {
  const { cell } = geometry;
  const thickness = Math.max(4, cell * 0.22);
  ctx.lineCap = "round";
  for (const mazeCell of run.maze.cells) {
    const x = geometry.x + mazeCell.x * cell;
    const y = geometry.y + mazeCell.y * cell;
    const segments = [];
    if (mazeCell.walls.n) segments.push([x, y, x + cell, y]);
    if (mazeCell.walls.w) segments.push([x, y, x, y + cell]);
    if (mazeCell.y === run.maze.rows - 1 && mazeCell.walls.s) segments.push([x, y + cell, x + cell, y + cell]);
    if (mazeCell.x === run.maze.cols - 1 && mazeCell.walls.e) segments.push([x + cell, y, x + cell, y + cell]);
    for (const [x1, y1, x2, y2] of segments) {
      ctx.strokeStyle = "#0d5c63";
      ctx.lineWidth = thickness + 3;
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
      ctx.strokeStyle = "#17a2a8";
      ctx.lineWidth = thickness;
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
      ctx.strokeStyle = "rgba(190, 242, 255, 0.75)";
      ctx.lineWidth = Math.max(1.4, thickness * 0.28);
      ctx.beginPath(); ctx.moveTo(x1, y1 - thickness * 0.22); ctx.lineTo(x2, y2 - thickness * 0.22); ctx.stroke();
    }
  }
}

function drawKey(ctx, run, geometry, now) {
  const centre = cellCentre(geometry, run.key.x, run.key.y);
  const bob = Math.sin(now * 3) * geometry.cell * 0.06;
  const r = geometry.cell * 0.34;
  ctx.save();
  ctx.translate(centre.x, centre.y + bob);
  ctx.shadowColor = GOLD;
  ctx.shadowBlur = 16;
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = Math.max(3, r * 0.34);
  ctx.beginPath(); ctx.arc(-r * 0.45, 0, r * 0.55, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0, 0); ctx.lineTo(r * 1.05, 0);
  ctx.moveTo(r * 0.62, 0); ctx.lineTo(r * 0.62, r * 0.5);
  ctx.moveTo(r * 1.05, 0); ctx.lineTo(r * 1.05, r * 0.62);
  ctx.stroke();
  ctx.restore();
  labelChip(ctx, "KEY", centre.x, centre.y - geometry.cell * 0.62, GOLD);
}

function drawExit(ctx, run, geometry, now) {
  const centre = cellCentre(geometry, run.exit.x, run.exit.y);
  const w = geometry.cell * 0.86;
  const h = geometry.cell * 0.92;
  const open = run.hasKey;
  ctx.save();
  ctx.translate(centre.x, centre.y);
  ctx.shadowColor = open ? MINT : "#ff8a65";
  ctx.shadowBlur = open ? 22 + Math.sin(now * 4) * 6 : 10;
  roundedRect(ctx, -w / 2, -h / 2, w, h, w * 0.42);
  ctx.fillStyle = open ? "#1b7a43" : "#6d2b1f";
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = open ? MINT : "#ffab91";
  ctx.stroke();
  ctx.shadowBlur = 0;
  if (open) {
    ctx.fillStyle = "#d9ffe6";
    ctx.beginPath();
    ctx.moveTo(-w * 0.16, -h * 0.3); ctx.lineTo(w * 0.22, 0); ctx.lineTo(-w * 0.16, h * 0.3);
    ctx.closePath(); ctx.fill();
  } else {
    // Padlock body and shackle.
    ctx.strokeStyle = "#ffe0b2";
    ctx.lineWidth = Math.max(3, w * 0.09);
    ctx.beginPath(); ctx.arc(0, -h * 0.08, w * 0.2, Math.PI, 0); ctx.stroke();
    roundedRect(ctx, -w * 0.28, -h * 0.08, w * 0.56, h * 0.42, 5);
    ctx.fillStyle = "#ffb74d"; ctx.fill();
    ctx.fillStyle = "#4e2600";
    ctx.beginPath(); ctx.arc(0, h * 0.1, w * 0.08, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
  labelChip(ctx, open ? "EXIT · OPEN" : "EXIT · LOCKED",
    centre.x, centre.y - geometry.cell * 0.78, open ? MINT : "#ffab91");
}

function labelChip(ctx, label, x, y, colour) {
  ctx.font = '900 13px "Trebuchet MS", sans-serif';
  const w = ctx.measureText(label).width + 18;
  // Keep edge labels (a top-row exit, a corner key) inside the maze frame.
  x = Math.min(Math.max(x, 24 + w / 2), 864 - w / 2);
  y = Math.max(y, 106);
  roundedRect(ctx, x - w / 2, y - 12, w, 24, 12);
  ctx.fillStyle = "rgba(5, 10, 28, 0.92)";
  ctx.fill();
  ctx.strokeStyle = colour;
  ctx.lineWidth = 1.4;
  ctx.stroke();
  text(ctx, label, x, y + 1, { size: 13, colour, align: "center", weight: 900 });
}

function drawCrystals(ctx, run, geometry, now) {
  run.crystals.forEach((crystal, index) => {
    if (crystal.taken) return;
    const centre = cellCentre(geometry, crystal.cell.x, crystal.cell.y);
    const r = geometry.cell * (0.3 + 0.04 * Math.sin(now * 3.4 + index));
    const colour = CRYSTAL_COLOURS[crystal.hue];
    ctx.save();
    ctx.translate(centre.x, centre.y);
    ctx.shadowColor = colour;
    ctx.shadowBlur = 13;
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.moveTo(0, -r); ctx.lineTo(r * 0.62, 0); ctx.lineTo(0, r); ctx.lineTo(-r * 0.62, 0);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.85)";
    ctx.beginPath();
    ctx.moveTo(0, -r); ctx.lineTo(r * 0.3, 0); ctx.lineTo(0, r * 0.35); ctx.lineTo(-r * 0.3, 0);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  });
}

function drawPortals(ctx, run, geometry, now) {
  for (const portal of run.portals) {
    for (const end of [portal.a, portal.b]) {
      const centre = cellCentre(geometry, end.x, end.y);
      ctx.save();
      ctx.translate(centre.x, centre.y);
      ctx.shadowColor = portal.colour;
      ctx.shadowBlur = 15;
      for (let ring = 0; ring < 3; ring++) {
        ctx.strokeStyle = portal.colour;
        ctx.globalAlpha = 0.95 - ring * 0.26;
        ctx.lineWidth = Math.max(2.4, geometry.cell * 0.09);
        ctx.beginPath();
        ctx.arc(0, 0, geometry.cell * (0.38 - ring * 0.1),
          now * (1.6 + ring * 0.7), now * (1.6 + ring * 0.7) + Math.PI * 1.45);
        ctx.stroke();
      }
      ctx.restore();
    }
  }
}

function drawLanternKeeper(ctx, run, geometry, now) {
  const centre = cellCentre(geometry, run.player.px, run.player.py);
  const r = geometry.cell * 0.36;
  const glow = ctx.createRadialGradient(centre.x, centre.y, 2, centre.x, centre.y, geometry.cell * 1.9);
  glow.addColorStop(0, "rgba(255, 213, 79, 0.5)");
  glow.addColorStop(1, "rgba(255, 213, 79, 0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(centre.x, centre.y, geometry.cell * 1.9, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(centre.x, centre.y + Math.sin(now * 5) * 1.6);
  ctx.shadowColor = GOLD;
  ctx.shadowBlur = 18;
  ctx.fillStyle = "#fff3c4";
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = "#ff9800";
  ctx.beginPath(); ctx.arc(0, r * 0.12, r * 0.55, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#3e2723";
  ctx.beginPath(); ctx.arc(-r * 0.32, -r * 0.18, r * 0.13, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(r * 0.32, -r * 0.18, r * 0.13, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "#3e2723";
  ctx.lineWidth = Math.max(1.6, r * 0.1);
  ctx.beginPath(); ctx.arc(0, r * 0.08, r * 0.34, 0.25, Math.PI - 0.25); ctx.stroke();
  ctx.strokeStyle = "#8d6e00";
  ctx.beginPath(); ctx.arc(0, -r * 1.02, r * 0.3, Math.PI, 0); ctx.stroke();
  ctx.restore();
}

function drawSidePanel(ctx, state) {
  const { run } = state;
  panel(ctx, PANEL_BOX);
  const x = PANEL_BOX.x + 22;
  text(ctx, "GARDEN CHART", x, PANEL_BOX.y + 30, { size: 20, colour: GOLD, weight: 900 });
  text(ctx, "fog lifts as you walk", x + 190, PANEL_BOX.y + 31, { size: 14, colour: MUTED });

  // Minimap: only charted cells are drawn; the rest stays fog.
  const mapBox = { x, y: PANEL_BOX.y + 52, w: PANEL_BOX.w - 44, h: 236 };
  roundedRect(ctx, mapBox.x, mapBox.y, mapBox.w, mapBox.h, 12);
  ctx.fillStyle = "#0a1128";
  ctx.fill();
  ctx.strokeStyle = "rgba(125, 211, 252, 0.4)";
  ctx.stroke();
  const mini = Math.min(mapBox.w / run.maze.cols, mapBox.h / run.maze.rows);
  const ox = mapBox.x + (mapBox.w - mini * run.maze.cols) / 2;
  const oy = mapBox.y + (mapBox.h - mini * run.maze.rows) / 2;
  for (const mazeCell of run.maze.cells) {
    if (!run.revealed.has(cellKey(mazeCell.x, mazeCell.y))) continue;
    ctx.fillStyle = (mazeCell.x + mazeCell.y) % 2 ? "#2b3d7d" : "#33488f";
    ctx.fillRect(ox + mazeCell.x * mini, oy + mazeCell.y * mini, mini - 0.6, mini - 0.6);
  }
  const miniDot = (cellX, cellY, colour, radius) => {
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.arc(ox + (cellX + 0.5) * mini, oy + (cellY + 0.5) * mini, radius, 0, Math.PI * 2);
    ctx.fill();
  };
  for (const crystal of run.crystals) {
    if (!crystal.taken && run.revealed.has(cellKey(crystal.cell.x, crystal.cell.y))) {
      miniDot(crystal.cell.x, crystal.cell.y, CRYSTAL_COLOURS[crystal.hue], Math.max(2.4, mini * 0.24));
    }
  }
  if (!run.hasKey && run.revealed.has(cellKey(run.key.x, run.key.y))) {
    miniDot(run.key.x, run.key.y, GOLD, Math.max(3.4, mini * 0.34));
  }
  if (run.revealed.has(cellKey(run.exit.x, run.exit.y))) {
    miniDot(run.exit.x, run.exit.y, run.hasKey ? MINT : "#ff8a65", Math.max(4, mini * 0.4));
  }
  miniDot(run.player.px, run.player.py, "#ffffff", Math.max(3.6, mini * 0.36));
  miniDot(run.player.px, run.player.py, GOLD, Math.max(2.4, mini * 0.24));

  const charted = chartedPercent(run);
  text(ctx, `CHARTED ${charted}%`, x, mapBox.y + mapBox.h + 28, { size: 19, weight: 900 });
  roundedRect(ctx, x, mapBox.y + mapBox.h + 44, PANEL_BOX.w - 44, 16, 8);
  ctx.fillStyle = "#1c2952"; ctx.fill();
  if (charted > 0) {
    roundedRect(ctx, x, mapBox.y + mapBox.h + 44, (PANEL_BOX.w - 44) * charted / 100, 16, 8);
    ctx.fillStyle = "#26c6da"; ctx.fill();
  }

  const rowsY = mapBox.y + mapBox.h + 92;
  const rows = [
    ["Key", run.hasKey ? "in hand ✓" : "still hidden", run.hasKey ? MINT : GOLD],
    ["Exit", run.hasKey ? "OPEN — go!" : "locked", run.hasKey ? MINT : "#ffab91"],
    ["Par route", `${run.par} steps`, INK],
    ["Your steps", `${run.steps}`, run.steps <= run.par ? MINT : "#ffcc80"],
    ["Crystals", `${crystalsHeld(run)} × 150 pts`, "#80deea"],
  ];
  rows.forEach(([label, value, colour], i) => {
    const y = rowsY + i * 34;
    text(ctx, label, x, y, { size: 16, colour: MUTED });
    text(ctx, value, PANEL_BOX.x + PANEL_BOX.w - 22, y, { size: 17, colour, align: "right", weight: 900 });
  });

  const noteY = rowsY + rows.length * 34 + 16;
  roundedRect(ctx, x, noteY, PANEL_BOX.w - 44, 62, 12);
  ctx.fillStyle = "rgba(38, 54, 104, 0.75)";
  ctx.fill();
  wrapText(ctx, state.message, x + 14, noteY + 20, PANEL_BOX.w - 72, 19, 15);
}

function wrapText(ctx, value, x, y, maxWidth, lineHeight, size) {
  ctx.fillStyle = INK;
  ctx.font = `600 ${size}px "Trebuchet MS", sans-serif`;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  const words = value.split(" ");
  let line = "";
  let cursorY = y;
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      ctx.fillText(line, x, cursorY);
      line = word;
      cursorY += lineHeight;
    } else line = trial;
  }
  if (line) ctx.fillText(line, x, cursorY);
}

function drawHintBar(ctx, state) {
  text(ctx, "Arrows / WASD hold to walk  ·  Click a corridor to auto-walk  ·  P pause  ·  R new maze  ·  M mute  ·  Esc title",
    VIEW.width / 2, 770, { size: 16, colour: MUTED, align: "center", weight: 600 });
  if (state.screen === "playing" && !state.run.started) {
    text(ctx, "Timer starts on your first step", VIEW.width / 2, 748,
      { size: 15, colour: GOLD, align: "center" });
  }
}

function dimScene(ctx, alpha = 0.72) {
  ctx.fillStyle = `rgba(4, 8, 24, ${alpha})`;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
}

function drawTitle(ctx, state) {
  dimScene(ctx, 0.8);
  text(ctx, "✦ LUMA LANTERN MAZE ✦", VIEW.width / 2, 128,
    { size: 58, colour: GOLD, align: "center", weight: 900 });
  text(ctx, "Chart the crystal garden. Steal the golden key from its dead end. Slip out before the fireflies fade.",
    VIEW.width / 2, 182, { size: 20, colour: INK, align: "center", weight: 600 });
  const rules = [
    "🔑  The exit stays LOCKED until you carry the key",
    "◆  Crystals hide in dead ends — wrong turns still pay",
    "◎  Portals bend the route · the chart fills as you walk",
  ];
  rules.forEach((rule, i) => text(ctx, rule, VIEW.width / 2, 232 + i * 34,
    { size: 19, colour: "#cfe3ff", align: "center" }));
  text(ctx, "CHOOSE YOUR GARDEN  (click, or press 1 · 2 · 3)", VIEW.width / 2, 392,
    { size: 17, colour: MUTED, align: "center", weight: 900 });

  TITLE_CARDS.forEach((card, i) => {
    const level = LEVELS[i];
    const hovered = state.hoverLevel === i;
    roundedRect(ctx, card.x, card.y, card.w, card.h, 18);
    ctx.fillStyle = hovered ? "rgba(30, 68, 92, 0.97)" : "rgba(18, 30, 68, 0.96)";
    ctx.fill();
    ctx.lineWidth = hovered ? 3.5 : 2;
    ctx.strokeStyle = ["#69f0ae", "#4dd0e1", "#b388ff"][i];
    ctx.stroke();
    text(ctx, `${i + 1}`, card.x + 34, card.y + 40, { size: 34, colour: GOLD, align: "center", weight: 900 });
    text(ctx, level.name, card.x + card.w / 2 + 14, card.y + 40,
      { size: 25, align: "center", weight: 900 });
    text(ctx, `${level.cols} × ${level.rows} maze · ${level.crystals} crystals`
      + (level.portalPairs ? ` · ${level.portalPairs} portal pair${level.portalPairs > 1 ? "s" : ""}` : " · no portals"),
      card.x + card.w / 2, card.y + 82, { size: 15, colour: "#80deea", align: "center" });
    wrapCentred(ctx, level.blurb, card.x + card.w / 2, card.y + 118, card.w - 44, 21, 15.5);
  });
  text(ctx, "Arrows / WASD or click a corridor · beat par for three stars",
    VIEW.width / 2, 680, { size: 17, colour: MUTED, align: "center" });
}

function wrapCentred(ctx, value, centreX, y, maxWidth, lineHeight, size) {
  ctx.fillStyle = "#cfe3ff";
  ctx.font = `600 ${size}px "Trebuchet MS", sans-serif`;
  const words = value.split(" ");
  let line = "";
  let cursorY = y;
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      text(ctx, line, centreX, cursorY, { size, colour: "#cfe3ff", align: "center", weight: 600 });
      line = word;
      cursorY += lineHeight;
    } else line = trial;
  }
  if (line) text(ctx, line, centreX, cursorY, { size, colour: "#cfe3ff", align: "center", weight: 600 });
}

function drawPaused(ctx) {
  dimScene(ctx, 0.6);
  panel(ctx, { x: 440, y: 290, w: 400, h: 210 });
  text(ctx, "PAUSED", VIEW.width / 2, 355, { size: 46, colour: GOLD, align: "center", weight: 900 });
  text(ctx, "P or click Resume to keep walking", VIEW.width / 2, 415,
    { size: 18, colour: MUTED, align: "center" });
  text(ctx, "Esc returns to the title", VIEW.width / 2, 448,
    { size: 18, colour: MUTED, align: "center" });
}

function drawVictory(ctx, run) {
  dimScene(ctx, 0.58);
  const result = finalBreakdown(run);
  panel(ctx, { x: 340, y: 120, w: 600, h: 560 }, "rgba(14, 34, 44, 0.96)");
  text(ctx, "YOU SLIPPED OUT! 🎉", VIEW.width / 2, 178,
    { size: 44, colour: MINT, align: "center", weight: 900 });
  text(ctx, `${run.level.name} · charted ${chartedPercent(run)}% of the garden`,
    VIEW.width / 2, 222, { size: 18, colour: MUTED, align: "center" });
  const starRow = "★★★".slice(0, result.stars) + "☆☆☆".slice(0, 3 - result.stars);
  text(ctx, starRow, VIEW.width / 2, 278, { size: 62, colour: GOLD, align: "center", weight: 900 });

  const lines = [
    ["Time", formatTime(run.elapsed)],
    ["Steps vs par", `${run.steps} / ${run.par}  (${Math.round(result.efficiency * 100)}% efficient)`],
    ["Crystals", `${crystalsHeld(run)} / ${run.crystals.length}  (+${result.crystalPoints})`],
    ["Escape bonus", `+${result.base}`],
    ["Pace bonus", `+${result.paceBonus}`],
  ];
  lines.forEach(([label, value], i) => {
    const y = 348 + i * 40;
    text(ctx, label, 420, y, { size: 19, colour: MUTED });
    text(ctx, value, 860, y, { size: 20, align: "right", weight: 900 });
  });
  ctx.strokeStyle = "rgba(125, 211, 252, 0.45)";
  ctx.beginPath(); ctx.moveTo(420, 548); ctx.lineTo(860, 548); ctx.stroke();
  text(ctx, "FINAL SCORE", 420, 580, { size: 20, colour: GOLD, weight: 900 });
  text(ctx, `${result.total}`, 860, 580, { size: 34, colour: GOLD, align: "right", weight: 900 });

  roundedRect(ctx, WIN_BUTTON.x, WIN_BUTTON.y, WIN_BUTTON.w, WIN_BUTTON.h, 14);
  ctx.fillStyle = "#1b7a43";
  ctx.fill();
  ctx.strokeStyle = MINT;
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, WIN_BUTTON.label, VIEW.width / 2, WIN_BUTTON.y + WIN_BUTTON.h / 2 + 1,
    { size: 20, align: "center", weight: 900 });
}
