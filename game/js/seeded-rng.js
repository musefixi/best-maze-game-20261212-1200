// Deterministic random source: every garden grows the same way from its seed,
// which is what makes screenshot scenes and shared runs reproducible.

export function makeSeededRng(seed) {
  let state = (seed >>> 0) || 0x9e3779b9;
  const nextFloat = () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    state >>>= 0;
    return state / 4294967296;
  };
  return {
    float: nextFloat,
    int(limit) {
      return Math.floor(nextFloat() * limit);
    },
    pick(list) {
      return list[Math.floor(nextFloat() * list.length)];
    },
    shuffle(list) {
      const copy = list.slice();
      for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(nextFloat() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
      }
      return copy;
    },
  };
}

export function seedFromText(text) {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}
