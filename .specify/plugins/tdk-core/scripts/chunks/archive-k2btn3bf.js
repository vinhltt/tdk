import {
  syncParentDirectory
} from "./archive-3bebd11p.js";

// .specify/scripts/ts/src/commands/util/durable-atomic-file.ts
import {
  closeSync,
  fchmodSync,
  fsyncSync,
  lstatSync,
  openSync,
  renameSync,
  rmdirSync,
  unlinkSync,
  writeFileSync
} from "node:fs";
import { randomUUID } from "node:crypto";
function durableAtomicWriteFileSync(path, bytes, requestedMode) {
  const temporary = `${path}.tmp-${randomUUID()}`;
  const mode = requestedMode ?? lstatSync(path).mode & 4095;
  let descriptor;
  try {
    descriptor = openSync(temporary, "wx", mode);
    fchmodSync(descriptor, mode);
    if (typeof bytes === "string")
      writeFileSync(descriptor, bytes, "utf8");
    else
      writeFileSync(descriptor, bytes);
    fsyncSync(descriptor);
    closeSync(descriptor);
    descriptor = undefined;
    renameSync(temporary, path);
    syncParentDirectory(path);
  } catch (error) {
    if (descriptor !== undefined)
      closeSync(descriptor);
    try {
      unlinkSync(temporary);
    } catch {}
    throw error;
  }
}

export { durableAtomicWriteFileSync };
