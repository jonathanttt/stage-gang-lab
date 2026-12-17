export const fleet = {
  layers: [3000, 3000, 3000, 3000],
  gpus: [
    { id: "a", free: 8000, reserve: 2000, msPerLayer: 2, allowed: true },
    { id: "b", free: 8000, reserve: 2000, msPerLayer: 1, allowed: true },
    { id: "c", free: 8000, reserve: 2000, msPerLayer: 3, allowed: true },
  ],
  linkMs: { a: { b: 12, c: 1 }, b: { a: 12, c: 9 }, c: { a: 1, b: 9 } },
};
