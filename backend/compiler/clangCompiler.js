"use strict";

const { spawn } = require("node:child_process");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");

const DEFAULT_MAX_SOURCE_BYTES = 128 * 1024;
const DEFAULT_MAX_OUTPUT_BYTES = 256 * 1024;
const DEFAULT_TIMEOUT_MS = 8000;

const LANGUAGE_CONFIG = {
  c: {
    extension: ".c",
    frontend: "c",
    executableEnv: "CFLOW_CLANG_C",
    fallbackStandards: ["c23", "c2x"],
  },
  cpp: {
    extension: ".cpp",
    frontend: "c++",
    executableEnv: "CFLOW_CLANG_CPP",
    fallbackStandards: ["c++23", "c++2b"],
  },
};

class CompilerServiceError extends Error {
  constructor(message, statusCode = 503, code = "CFLOW_COMPILER_UNAVAILABLE") {
    super(message);
    this.name = "CompilerServiceError";
    this.statusCode = statusCode;
    this.code = code;
  }
}

function normalizeLanguage(language) {
  const value = String(language ?? "").trim().toLowerCase();
  if (value === "c") return "c";
  if (value === "cpp" || value === "c++") return "cpp";
  return null;
}

function safeFileName(file) {
  if (!file) return null;
  return String(file).split(/[\\/]/).pop() || "source";
}

function parseDiagnostics(stderr, sourceFileName = null) {
  const diagnostics = [];
  const locationPattern = /^(.*):(\d+):(\d+):\s*(fatal error|error|warning|note):\s*(.*)$/;
  const driverPattern = /^(?:clang(?:\+\+)?|[^:]+):\s*(fatal error|error|warning|note):\s*(.*)$/;
  const linkerPattern = /undefined reference to|undefined symbol|multiple definition of|duplicate symbol|cannot find -l|cannot open output file|file format not recognized/i;

  for (const rawLine of String(stderr ?? "").split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) continue;

    const located = line.match(locationPattern);
    if (located) {
      diagnostics.push({
        severity: located[4] === "fatal error" ? "error" : located[4],
        message: located[5],
        file: safeFileName(located[1]) || sourceFileName,
        line: Number(located[2]),
        column: Number(located[3]),
      });
      continue;
    }

    if (linkerPattern.test(line)) {
      diagnostics.push({
        severity: "error",
        message: line,
        file: sourceFileName,
        line: null,
        column: null,
      });
      continue;
    }

    const driver = line.match(driverPattern);
    if (driver) {
      diagnostics.push({
        severity: driver[1] === "fatal error" ? "error" : driver[1],
        message: driver[2],
        file: sourceFileName,
        line: null,
        column: null,
      });
    }
  }

  const hasSpecificLinkerError = diagnostics.some(
    (diagnostic) => diagnostic.severity === "error" && linkerPattern.test(diagnostic.message)
  );
  return hasSpecificLinkerError
    ? diagnostics.filter((diagnostic) => !/linker command failed/i.test(diagnostic.message))
    : diagnostics;
}

function isUnsupportedStandard(stderr, standard) {
  const text = String(stderr ?? "");
  return (
    text.includes("invalid value '" + standard + "'") ||
    text.includes('invalid value "' + standard + '"') ||
    (text.includes(standard) && /invalid value|unknown argument|unsupported option/i.test(text))
  );
}

function readPositiveInteger(value, fallback, maximum) {
  const parsed = Number.parseInt(value, 10);
  if (!Number.isFinite(parsed) || parsed <= 0) return fallback;
  return Math.min(parsed, maximum);
}

function runCompiler(executable, args, options = {}) {
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const maxOutputBytes = options.maxOutputBytes ?? DEFAULT_MAX_OUTPUT_BYTES;

  return new Promise((resolve, reject) => {
    let child;
    try {
      child = spawn(executable, args, {
        cwd: options.cwd,
        env: {
          ...process.env,
          LANG: "C",
          LC_ALL: "C",
        },
        shell: false,
        windowsHide: true,
        stdio: ["ignore", "pipe", "pipe"],
      });
    } catch (error) {
      reject(error);
      return;
    }

    let stdout = "";
    let stderr = "";
    let outputBytes = 0;
    let timedOut = false;
    let outputLimitExceeded = false;
    let settled = false;

    const timer = setTimeout(() => {
      timedOut = true;
      child.kill("SIGKILL");
    }, timeoutMs);

    const append = (target, chunk) => {
      outputBytes += Buffer.byteLength(chunk);
      if (outputBytes > maxOutputBytes) {
        outputLimitExceeded = true;
        child.kill("SIGKILL");
        return;
      }
      if (target === "stdout") stdout += chunk.toString();
      else stderr += chunk.toString();
    };

    child.stdout.on("data", (chunk) => append("stdout", chunk));
    child.stderr.on("data", (chunk) => append("stderr", chunk));

    child.once("error", (error) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      reject(error);
    });

    child.once("close", (exitCode, signal) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve({
        exitCode,
        signal,
        stdout,
        stderr,
        timedOut,
        outputLimitExceeded,
      });
    });
  });
}

async function validateSource(source, language, options = {}) {
  const normalizedLanguage = normalizeLanguage(language);
  if (!normalizedLanguage) {
    throw new CompilerServiceError(
      "Only C and C++ source files can be validated.",
      400,
      "CFLOW_UNSUPPORTED_LANGUAGE"
    );
  }

  if (typeof source !== "string" || !source.trim()) {
    throw new CompilerServiceError(
      "Source code must be a non-empty string.",
      400,
      "CFLOW_EMPTY_SOURCE"
    );
  }

  const maxSourceBytes = readPositiveInteger(
    process.env.CFLOW_MAX_SOURCE_BYTES,
    DEFAULT_MAX_SOURCE_BYTES,
    1024 * 1024
  );

  if (Buffer.byteLength(source, "utf8") > maxSourceBytes) {
    throw new CompilerServiceError(
      "Source code exceeds the " + maxSourceBytes + " byte limit.",
      413,
      "CFLOW_SOURCE_TOO_LARGE"
    );
  }

  const config = LANGUAGE_CONFIG[normalizedLanguage];
  const executable =
    options.executable ||
    process.env[config.executableEnv] ||
    process.env.CFLOW_CLANG ||
    (normalizedLanguage === "c" ? "clang" : "clang++");

  const timeoutMs = readPositiveInteger(
    process.env.CFLOW_COMPILER_TIMEOUT_MS,
    DEFAULT_TIMEOUT_MS,
    30000
  );

  const tempDirectory = await fs.mkdtemp(path.join(os.tmpdir(), "cflow-clang-"));
  const sourceFileName = "input" + config.extension;
  const sourcePath = path.join(tempDirectory, sourceFileName);
  const outputPath = path.join(tempDirectory, process.platform === "win32" ? "cflow-check.exe" : "cflow-check");

  try {
    await fs.writeFile(sourcePath, source, {
      encoding: "utf8",
      mode: 0o600,
      flag: "wx",
    });

    let lastResult = null;
    let selectedStandard = config.fallbackStandards[0];

    for (const standard of config.fallbackStandards) {
      selectedStandard = standard;
      const args = [
        "-fno-color-diagnostics",
        "-fno-caret-diagnostics",
        "-ferror-limit=20",
        "-Wall",
        "-Wextra",
        "-std=" + standard,
        "-x",
        config.frontend,
        sourcePath,
        "-o",
        outputPath,
      ];

      let result;
      try {
        result = await runCompiler(executable, args, {
          cwd: tempDirectory,
          timeoutMs,
          maxOutputBytes: DEFAULT_MAX_OUTPUT_BYTES,
        });
      } catch (error) {
        if (error && error.code === "ENOENT") {
          throw new CompilerServiceError(
            "Clang was not found. Install LLVM/Clang and ensure '" + executable + "' is available on PATH, or configure " + config.executableEnv + ".",
            503,
            "CFLOW_CLANG_NOT_FOUND"
          );
        }
        throw new CompilerServiceError(
          "Unable to start the Clang compiler: " + error.message,
          503,
          "CFLOW_CLANG_START_FAILED"
        );
      }

      if (result.timedOut) {
        throw new CompilerServiceError(
          "Clang validation exceeded the " + timeoutMs + " ms time limit.",
          504,
          "CFLOW_COMPILER_TIMEOUT"
        );
      }

      if (result.outputLimitExceeded) {
        throw new CompilerServiceError(
          "Clang produced too much diagnostic output. Reduce the source size or simplify its preprocessor input.",
          502,
          "CFLOW_COMPILER_OUTPUT_LIMIT"
        );
      }

      lastResult = result;
      if (
        result.exitCode !== 0 &&
        isUnsupportedStandard(result.stderr, standard) &&
        standard !== config.fallbackStandards[config.fallbackStandards.length - 1]
      ) {
        continue;
      }
      break;
    }

    const diagnostics = parseDiagnostics(lastResult.stderr, sourceFileName);
    if (lastResult.exitCode !== 0 && diagnostics.length === 0) {
      diagnostics.push({
        severity: "error",
        message: lastResult.stderr.trim() || "Clang rejected the source file.",
        file: sourceFileName,
        line: null,
        column: null,
      });
    }

    return {
      ok: lastResult.exitCode === 0,
      compiler: "clang",
      language: normalizedLanguage,
      standard: selectedStandard,
      diagnostics,
      durationMs: options.startedAt ? Date.now() - options.startedAt : undefined,
    };
  } finally {
    await fs.rm(tempDirectory, { recursive: true, force: true });
  }
}

module.exports = {
  CompilerServiceError,
  normalizeLanguage,
  parseDiagnostics,
  validateSource,
};
