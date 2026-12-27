import { powerpointReadError, readPrintablePowerPoint } from "./read-printable-powerpoint";
import type { PowerPointMessage } from "./prepare-powerpoint";

self.onmessage = ({ data }: MessageEvent<ArrayBuffer>) => {
  const send = (message: PowerPointMessage) => self.postMessage(message);
  try {
    const presentation = readPrintablePowerPoint(data, (done, total) => send({ kind: "progress", done, total }));
    send({ kind: "ready", presentation });
  } catch (reason) {
    send({ kind: "error", message: powerpointReadError(reason) });
  }
};
