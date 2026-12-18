export interface MergeProgress {
  readonly completedDocuments: number;
  readonly totalDocuments: number;
}

export interface PdfMergeEngine {
  merge(
    files: readonly File[],
    options?: {
      readonly signal?: AbortSignal;
      readonly onProgress?: (progress: MergeProgress) => void;
    },
  ): Promise<Blob>;
}
