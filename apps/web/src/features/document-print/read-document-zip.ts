import { unzip, type Unzipped } from "fflate";

export function readDocumentZip(
  bytes: Uint8Array,
  signal: AbortSignal,
  errors: { readonly invalid: string; readonly tooLarge: string },
  include: (name: string) => boolean = () => true,
): Promise<Unzipped> {
  signal.throwIfAborted();
  return new Promise((resolve, reject) => {
    let total = 0;
    let count = 0;
    const stop = unzip(bytes, {
      filter: ({ name, originalSize, size, compression }) => {
        total += compression === 0 ? size : originalSize;
        if (++count > 5_000 || total > 50 * 1024 * 1024) throw new Error(errors.tooLarge);
        return include(name);
      },
    }, (error, entries) => {
      signal.removeEventListener("abort", cancel);
      if (error) reject(error.message === errors.tooLarge ? error : new Error(errors.invalid));
      else resolve(entries);
    });

    function cancel() {
      stop();
      reject(signal.reason);
    }

    signal.addEventListener("abort", cancel, { once: true });
  });
}
