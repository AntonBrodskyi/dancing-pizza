export const LEVEL_TIME = 60;

export const LEVELS = [
  { id: 1, sacks: 5, puddles: [268], crates: [210, 340], label: "Tutorial" },
  { id: 2, sacks: 6, puddles: [192, 340], crates: [268, 455], label: "Easy" },
  { id: 3, sacks: 7, puddles: [188, 352], crates: [250, 410], label: "Easy" },
  { id: 4, sacks: 8, puddles: [176, 268, 360], crates: [140, 320], label: "Medium" },
  { id: 5, sacks: 9, puddles: [168, 250, 348], crates: [210, 400], label: "Medium" },
  { id: 6, sacks: 10, puddles: [158, 222, 300, 372], crates: [190, 340], label: "Medium" },
  { id: 7, sacks: 11, puddles: [150, 228, 312, 384], crates: [180, 270, 420], label: "Hard" },
  { id: 8, sacks: 12, puddles: [150, 214, 278, 342, 400], crates: [176, 356], label: "Hard" },
  { id: 9, sacks: 13, puddles: [148, 200, 252, 304, 356, 404], crates: [170, 330, 430], label: "Very hard" },
  { id: 10, sacks: 15, puddles: [146, 198, 250, 302, 354, 406], crates: [160, 260, 360, 430], label: "Final" },
];

export function getLevel(id) {
  return LEVELS.find((level) => level.id === id) || LEVELS[0];
}
