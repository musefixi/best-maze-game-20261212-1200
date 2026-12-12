// Maze growing and route finding. A maze is a grid of cells; each cell knows
// which of its four walls still stand. Randomized Prim grows the garden, then
// a braid pass knocks down a few extra walls so loops give route choices.

export const DIRS = [
  { name: "north", dx: 0, dy: -1, wall: "n", opposite: "s" },
  { name: "east", dx: 1, dy: 0, wall: "e", opposite: "w" },
  { name: "south", dx: 0, dy: 1, wall: "s", opposite: "n" },
  { name: "west", dx: -1, dy: 0, wall: "w", opposite: "e" },
];

export const cellKey = (x, y) => `${x},${y}`;

export function growMaze(cols, rows, rng, braidChance) {
  const cells = [];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      cells.push({ x, y, walls: { n: true, e: true, s: true, w: true }, inMaze: false });
    }
  }
  const at = (x, y) => (x < 0 || y < 0 || x >= cols || y >= rows ? null : cells[y * cols + x]);

  // Randomized Prim: keep a frontier of walls touching the grown region.
  const start = at(rng.int(cols), rng.int(rows));
  start.inMaze = true;
  let frontier = frontierWalls(start, at);
  while (frontier.length > 0) {
    const pickIndex = rng.int(frontier.length);
    const [edge] = frontier.splice(pickIndex, 1);
    const neighbour = at(edge.from.x + edge.dir.dx, edge.from.y + edge.dir.dy);
    if (!neighbour || neighbour.inMaze) continue;
    edge.from.walls[edge.dir.wall] = false;
    neighbour.walls[edge.dir.opposite] = false;
    neighbour.inMaze = true;
    frontier = frontier.concat(frontierWalls(neighbour, at));
  }

  // Braid: remove some remaining interior walls so dead ends become loops.
  for (const cell of cells) {
    for (const dir of DIRS) {
      const neighbour = at(cell.x + dir.dx, cell.y + dir.dy);
      if (!neighbour || !cell.walls[dir.wall]) continue;
      const isDeadEnd = openDegree(cell) === 1 || openDegree(neighbour) === 1;
      if (rng.float() < braidChance * (isDeadEnd ? 1.8 : 0.55)) {
        cell.walls[dir.wall] = false;
        neighbour.walls[dir.opposite] = false;
      }
    }
  }
  return { cols, rows, cells, at };
}

function frontierWalls(cell, at) {
  const edges = [];
  for (const dir of DIRS) {
    if (at(cell.x + dir.dx, cell.y + dir.dy)) edges.push({ from: cell, dir });
  }
  return edges;
}

export function openDegree(cell) {
  return DIRS.filter((dir) => !cell.walls[dir.wall]).length;
}

export function openNeighbours(maze, cell) {
  const result = [];
  for (const dir of DIRS) {
    if (cell.walls[dir.wall]) continue;
    const neighbour = maze.at(cell.x + dir.dx, cell.y + dir.dy);
    if (neighbour) result.push({ cell: neighbour, dir });
  }
  return result;
}

// Breadth-first shortest route. Portal pairs act as extra edges, so mouse
// click-to-walk and the par count both understand the shortcut.
export function findRoute(maze, from, to, portalLinks = new Map()) {
  if (from.x === to.x && from.y === to.y) return [from];
  const cameFrom = new Map([[cellKey(from.x, from.y), null]]);
  const queue = [from];
  while (queue.length > 0) {
    const cell = queue.shift();
    const exits = openNeighbours(maze, cell).map((entry) => entry.cell);
    const portalExit = portalLinks.get(cellKey(cell.x, cell.y));
    if (portalExit) exits.push(maze.at(portalExit.x, portalExit.y));
    for (const next of exits) {
      const key = cellKey(next.x, next.y);
      if (cameFrom.has(key)) continue;
      cameFrom.set(key, cell);
      if (next.x === to.x && next.y === to.y) {
        const route = [next];
        let cursor = cell;
        while (cursor) {
          route.unshift(cursor);
          cursor = cameFrom.get(cellKey(cursor.x, cursor.y));
        }
        return route;
      }
      queue.push(next);
    }
  }
  return null;
}

export function distanceMap(maze, from, portalLinks = new Map()) {
  const distances = new Map([[cellKey(from.x, from.y), 0]]);
  const queue = [from];
  while (queue.length > 0) {
    const cell = queue.shift();
    const here = distances.get(cellKey(cell.x, cell.y));
    const exits = openNeighbours(maze, cell).map((entry) => entry.cell);
    const portalExit = portalLinks.get(cellKey(cell.x, cell.y));
    if (portalExit) exits.push(maze.at(portalExit.x, portalExit.y));
    for (const next of exits) {
      const key = cellKey(next.x, next.y);
      if (distances.has(key)) continue;
      distances.set(key, here + 1);
      queue.push(next);
    }
  }
  return distances;
}

export function farthestCell(maze, distances, banned = new Set()) {
  let best = null;
  let bestDistance = -1;
  for (const cell of maze.cells) {
    if (banned.has(cellKey(cell.x, cell.y))) continue;
    const distance = distances.get(cellKey(cell.x, cell.y)) ?? -1;
    if (distance > bestDistance) {
      best = cell;
      bestDistance = distance;
    }
  }
  return best;
}
