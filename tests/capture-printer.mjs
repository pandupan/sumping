// Replace only the Windows printer destination in the isolated browser test.
import childProcess from "node:child_process";
import { syncBuiltinESMExports } from "node:module";
import path from "node:path";

const execFile = childProcess.execFile;
childProcess.execFile = function (file, args, ...options) {
  if (
    Array.isArray(args) &&
    path.basename(args[0] ?? "") === "print-ticket.mjs"
  ) {
    args = [path.resolve("tests/capture-ticket.mjs")];
  }
  return execFile.call(this, file, args, ...options);
};
syncBuiltinESMExports();
