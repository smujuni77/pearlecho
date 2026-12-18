export const TYPE_LABELS: Record<string, string> = {
  story: "Story",
  song: "Song",
  riddle: "Riddle",
  proverb: "Proverb",
  poem: "Poem",
  oral_history: "Oral History",
  personal_memory: "Personal Memory",
  other: "Other",
};

export function typeLabel(value: string): string {
  return TYPE_LABELS[value] ?? value.replaceAll("_", " ");
}

export function humanize(value: string): string {
  return value.replaceAll("_", " ");
}
