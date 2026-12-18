export interface SplitProgress {
  readonly completedParts: number;
  readonly totalParts: 2;
}

export type SplitPdfResult = readonly [firstPart: Blob, secondPart: Blob];

export interface PdfSplitEngine {
  split(
    file: File,
    splitAfterPage: number,
    options?: {
      readonly signal?: AbortSignal;
      readonly onProgress?: (progress: SplitProgress) => void;
    },
  ): Promise<SplitPdfResult>;
}
