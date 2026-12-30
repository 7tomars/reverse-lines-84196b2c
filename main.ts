// Reverse the lines of a file, byte for byte.
//
// Only the LF byte (0x0A) ends a line. A CR, a BOM, NUL and every other
// byte belong to their line and are copied back exactly where they were.
// A trailing LF ends the last line; it does not start an extra empty
// line. A last line without an LF still counts and gains one in the
// answer. An empty file gives an empty answer.
//
// The grader runs this with no argument: the one file in the input
// directory is read and the answer is written to the output directory
// under the same id. MAKEFUN_INPUT_DIR / MAKEFUN_OUTPUT_DIR name those
// directories when set, falling back to /input and /output. With a
// path argument instead, that file is read and the answer goes to
// standard output, as the original brief describes.
//
// Everything works on the raw Buffer, never on decoded text, so no
// character can be dropped, repaired or cut in two, whatever script
// or plane it comes from.

import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const LF = 0x0a;

function reverseLines(data) {
  if (data.length === 0) return Buffer.alloc(0);

  // The answer is exactly as long as the file, plus one LF when the
  // file's last line has none. Every byte of it is written below, so
  // it needs no zeroing first.
  const endsWithLf = data[data.length - 1] === LF;
  const out = Buffer.allocUnsafe(data.length + (endsWithLf ? 0 : 1));

  // Walk the file from its end, one line at a time, copying each line
  // into the answer in the order met. `end` is the byte just past the
  // current line's last byte: the file's end (or its final LF, which
  // only ends the last line) first, then the LF that ends the line
  // before. The LF before the current line, found with lastIndexOf,
  // is where the line starts. No list of line positions is kept, so
  // a million lines cost no extra memory, and each byte is scanned
  // once and copied once. Measured on the public largest example
  // this beat collecting every line start first, and splitting the
  // decoded text, by a wide margin.
  let writeAt = 0;
  let end = endsWithLf ? data.length - 1 : data.length;
  for (;;) {
    // end === 0 is the empty first line: the file is a single LF, or
    // its first line is empty and every later line is already copied.
    // lastIndexOf with a negative offset would search from the file's
    // end instead of finding nothing, so the guard keeps lfBefore at
    // -1 here; the loop then writes this line's LF and breaks. That
    // final LF is also what fills the last unwritten byte of `out`,
    // which is why allocUnsafe above can never leak uninitialised
    // bytes: every line writes its bytes plus exactly one LF.
    const lfBefore = end === 0 ? -1 : data.lastIndexOf(LF, end - 1);
    const start = lfBefore + 1;
    if (start < end) {
      data.copy(out, writeAt, start, end);
      writeAt += end - start;
    }
    out[writeAt] = LF;
    writeAt += 1;
    if (lfBefore === -1) break;
    end = lfBefore;
  }
  return out;
}

const argPath = process.argv[2];
if (argPath) {
  process.stdout.write(reverseLines(readFileSync(argPath)));
} else {
  const inputDir = process.env.MAKEFUN_INPUT_DIR || "/input";
  const outputDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
  const name = readdirSync(inputDir).find((entry) => entry.endsWith(".in"));
  const answer = reverseLines(readFileSync(join(inputDir, name)));
  writeFileSync(join(outputDir, name.slice(0, -3) + ".out"), answer);
}
