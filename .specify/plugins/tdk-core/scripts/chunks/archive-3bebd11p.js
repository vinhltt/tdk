// .specify/scripts/ts/src/commands/util/parent-directory-sync.ts
import {
  closeSync as nodeCloseSync,
  fsyncSync as nodeFsyncSync,
  openSync as nodeOpenSync
} from "node:fs";
import { dirname } from "node:path";
function syncParentDirectory(targetPath, options = {}) {
  const platform = options.platform ?? process.platform;
  const openDirectory = options.openSync ?? ((directoryPath) => nodeOpenSync(directoryPath, "r"));
  const syncDirectory = options.fsyncSync ?? nodeFsyncSync;
  const closeDirectory = options.closeSync ?? nodeCloseSync;
  const descriptor = openDirectory(dirname(targetPath));
  let syncError;
  try {
    syncDirectory(descriptor);
  } catch (error) {
    syncError = error;
  }
  closeDirectory(descriptor);
  const isUnsupportedWindowsDirectorySync = platform === "win32" && syncError?.code === "EPERM";
  if (syncError && !isUnsupportedWindowsDirectorySync) {
    throw syncError;
  }
}

export { syncParentDirectory };
