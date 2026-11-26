"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const {
  normalizeLanguage,
  parseDiagnostics,
  validateSource,
} = require("../compiler/clangCompiler");

test("normalizes supported C and C++ language names", () => {
  assert.equal(normalizeLanguage("C"), "c");
  assert.equal(normalizeLanguage(" c "), "c");
  assert.equal(normalizeLanguage("cpp"), "cpp");
  assert.equal(normalizeLanguage("C++"), "cpp");
  assert.equal(normalizeLanguage("rust"), null);
});

test("parses source diagnostics with line and column", () => {
  const diagnostics = parseDiagnostics(
    "/tmp/cflow-clang-x/input.cpp:7:13: error: expected ';' after expression\n" +
      "/tmp/cflow-clang-x/input.cpp:8:3: warning: unused variable 'total' [-Wunused-variable]",
    "input.cpp"
  );

  assert.deepEqual(diagnostics, [
    {
      severity: "error",
      message: "expected ';' after expression",
      file: "input.cpp",
      line: 7,
      column: 13,
    },
    {
      severity: "warning",
      message: "unused variable 'total' [-Wunused-variable]",
      file: "input.cpp",
      line: 8,
      column: 3,
    },
  ]);
});

test("parses compiler driver errors without source coordinates", () => {
  const diagnostics = parseDiagnostics(
    "clang: error: invalid value 'c23' in '-std=c23'",
    "input.c"
  );

  assert.equal(diagnostics.length, 1);
  assert.equal(diagnostics[0].severity, "error");
  assert.equal(diagnostics[0].line, null);
});

test("rejects an unsupported language before starting Clang", async () => {
  await assert.rejects(
    () => validateSource("int main() { return 0; }", "rust"),
    (error) => error.code === "CFLOW_UNSUPPORTED_LANGUAGE"
  );
});

test("rejects empty source before starting Clang", async () => {
  await assert.rejects(
    () => validateSource("   ", "c"),
    (error) => error.code === "CFLOW_EMPTY_SOURCE"
  );
});

test("rejects source larger than configured limit", async () => {
  const original = process.env.CFLOW_MAX_SOURCE_BYTES;
  process.env.CFLOW_MAX_SOURCE_BYTES = "10";

  try {
    await assert.rejects(
      () => validateSource("int main() { return 0; }", "c"),
      (error) => error.code === "CFLOW_SOURCE_TOO_LARGE"
    );
  } finally {
    if (original === undefined) delete process.env.CFLOW_MAX_SOURCE_BYTES;
    else process.env.CFLOW_MAX_SOURCE_BYTES = original;
  }
});

test("prefers specific linker diagnostics over the generic link failure", () => {
  const diagnostics = parseDiagnostics(
    "/usr/bin/ld: a.cpp:(.text+0x10): undefined reference to `missing()`\n" +
      "clang++: error: linker command failed with exit code 1",
    "input.cpp"
  );

  assert.equal(diagnostics.length, 1);
  assert.equal(diagnostics[0].severity, "error");
  assert.match(diagnostics[0].message, /undefined reference to/);
  assert.equal(diagnostics[0].line, null);
});
