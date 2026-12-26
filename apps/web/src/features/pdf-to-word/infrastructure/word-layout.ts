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
  readonly before: number;
  readonly tabs: readonly number[];
  readonly runs: readonly WordRun[];
}

export interface WordPage {
  readonly width: number;
  readonly height: number;
  readonly top: number;
  readonly lines: readonly WordLine[];
}

export function layoutWordPage(width: number, height: number, content: readonly LocatedRun[]): WordPage {
  const rows: { baseline: number; size: number; fragments: LocatedRun[] }[] = [];
  for (const fragment of content) {
    const row = rows.at(-1);
    const previous = row?.fragments.at(-1);
    const withinLine = row && previous && Math.abs(fragment.y - row.baseline) <= Math.max(row.size, fragment.size) * .46
      && fragment.x >= previous.x - 3;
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

  const top = rows[0] ? Math.max(0, rows[0].baseline - rows[0].size) : 0;
  let bottom = top;
  const lines = rows.map(({ baseline, size, fragments }) => {
    const tabs: number[] = [];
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
    const before = Math.max(0, baseline - size - bottom);
    bottom = baseline + size * .2;
    const right = fragments.reduce((edge, run) => Math.max(edge, run.right), 0);
    return { x: Math.max(0, fragments[0].x), right, before, tabs, runs };
  }).filter(({ runs }) => runs.length);
  return { width, height, top, lines };
}
