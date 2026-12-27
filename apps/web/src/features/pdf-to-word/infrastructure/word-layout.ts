export interface WordRun {
  readonly text: string;
  readonly font: string;
  readonly size: number;
  readonly bold?: boolean;
  readonly italic?: boolean;
  readonly color?: string;
  readonly shading?: string;
  readonly script?: "subscript" | "superscript";
}

export interface LocatedRun extends WordRun {
  readonly x: number;
  readonly y: number;
  readonly right: number;
}

export interface WordLine {
  readonly x: number;
  readonly right: number;
  readonly baseline: number;
  readonly before: number;
  readonly tabs: readonly number[];
  readonly columnEnds: readonly number[];
  readonly runs: readonly WordRun[];
}

export interface WordPage {
  readonly width: number;
  readonly height: number;
  readonly top: number;
  readonly lines: readonly WordLine[];
}

export function layoutWordPage(width: number, height: number, content: readonly LocatedRun[], byPosition = false): WordPage {
  const rows: { baseline: number; size: number; fragments: LocatedRun[] }[] = [];
  const ordered = byPosition ? [...content].sort((a, b) => a.y - b.y || a.x - b.x) : content;
  for (const fragment of ordered) {
    const row = rows.at(-1);
    const previous = row?.fragments.at(-1);
    const withinLine = row && previous && Math.abs(fragment.y - row.baseline) <= Math.max(row.size, fragment.size) * .46
      && (byPosition || fragment.x >= previous.x - 3);
    if (withinLine) {
      row.fragments.push(fragment);
      if (fragment.size > row.size && fragment.text.trim()) {
        row.baseline = fragment.y;
        row.size = fragment.size;
      }
    } else {
      rows.push({ baseline: fragment.y, size: fragment.size, fragments: [fragment] });
    }
  }

  // PDF drawing order can put the footer before the title.
  rows.sort((a, b) => a.baseline - b.baseline);
  const first = rows.find(({ fragments }) => fragments.some(({ text }) => text.trim()));
  const top = first ? Math.max(0, first.baseline - first.size) : 0;
  let bottom = top;
  const lines = rows.map(({ baseline, size, fragments }) => {
    if (byPosition) fragments.sort((a, b) => a.x - b.x);
    const tabs: number[] = [];
    const columnEnds: number[] = [];
    const runs: WordRun[] = [];
    let previous: LocatedRun | undefined;
    let spaces: LocatedRun[] = [];
    for (const run of fragments) {
      if (!run.text.trim()) {
        spaces.push(run);
        continue;
      }
      if (previous) {
        const gap = run.x - previous.right;
        if (gap > Math.max(12, size * 1.3)) {
          tabs.push(run.x);
          columnEnds.push(previous.right);
          runs.push({ ...run, text: "\t" });
        } else if (spaces.length) {
          runs.push(...spaces);
        } else if (gap > size * .2 && !/\s$/.test(previous.text) && !/^\s/.test(run.text)) {
          runs.push({ ...run, text: " " });
        }
      }
      spaces = [];
      previous = run;
      const script = run.size < size * .92 && Math.abs(run.y - baseline) > size * .13
        ? run.y < baseline ? "superscript" : "subscript"
        : undefined;
      runs.push({ ...run, script, size: script ? size : run.size });
    }
    if (!previous) return null;
    columnEnds.push(previous.right);
    const before = Math.max(0, baseline - size - bottom);
    bottom = baseline + size * .2;
    const right = fragments.reduce((edge, run) => Math.max(edge, run.right), 0);
    return { x: Math.max(0, fragments[0].x), right, baseline, before, tabs, columnEnds, runs };
  }).filter((line) => line !== null);
  return { width, height, top, lines };
}
