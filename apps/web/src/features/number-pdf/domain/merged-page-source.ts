export interface MergedPageSource {
  readonly name: string;
  readonly firstPage: number;
  readonly lastPage: number;
}

export interface MergedPdfForNumbering {
  readonly file: File;
  readonly sources: readonly MergedPageSource[];
}
