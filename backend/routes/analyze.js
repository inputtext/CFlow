const express = require("express");

const parser = require("../analyzer/parser");
const buildFlow = require("../analyzer/flowBuilder");
const buildExecution = require("../analyzer/executionBuilder");
const {
  CompilerServiceError,
  normalizeLanguage,
  validateSource,
} = require("../compiler/clangCompiler");

const router = express.Router();

// ============================================================
// POST /api/analyze
// Clang must accept the translation unit before visualization.
// ============================================================

router.post("/", async (req, res) => {
  const { language, code } = req.body ?? {};

  if (typeof language !== "string" || !language.trim()) {
    return res.status(400).json({
      success: false,
      stage: "request",
      error: "Language is required.",
      diagnostics: [],
    });
  }

  if (typeof code !== "string" || !code.trim()) {
    return res.status(400).json({
      success: false,
      stage: "request",
      error: "Code is required.",
      diagnostics: [],
    });
  }

  const normalizedLanguage = normalizeLanguage(language);
  if (!normalizedLanguage) {
    return res.status(400).json({
      success: false,
      stage: "request",
      error: "Only C and C++ are supported.",
      diagnostics: [],
    });
  }

  let compilerResult;
  try {
    compilerResult = await validateSource(code, normalizedLanguage, {
      startedAt: Date.now(),
    });
  } catch (error) {
    if (error instanceof CompilerServiceError) {
      const statusCode = error.statusCode || 503;
      return res.status(statusCode).json({
        success: false,
        stage: "compiler",
        error: error.message,
        code: error.code,
        compiler: {
          name: "Clang",
          status: "unavailable",
        },
        diagnostics: [],
        nodes: null,
        edges: null,
        execution: null,
      });
    }

    console.error("CLANG VALIDATION ERROR:", error);
    return res.status(500).json({
      success: false,
      stage: "compiler",
      error: "Unexpected compiler validation failure.",
      diagnostics: [],
      nodes: null,
      edges: null,
      execution: null,
    });
  }

  if (!compilerResult.ok) {
    const firstError = compilerResult.diagnostics.find(
      (diagnostic) => diagnostic.severity === "error"
    );

    return res.status(422).json({
      success: false,
      stage: "compilation",
      error: firstError?.message || "Clang rejected the source code.",
      compiler: {
        name: "Clang",
        status: "failed",
        standard: compilerResult.standard,
      },
      diagnostics: compilerResult.diagnostics,
      source: {
        lines: code.split(/\r?\n/).length,
      },
      nodes: null,
      edges: null,
      execution: null,
    });
  }

  try {
    // NOTE: Until the AST/CFG adapter lands, these are the existing
    // structural visualization and simulator stages. Clang has compiled
    // and linked the source, but these stages are still a subset.
    const parsedProgram = parser(code, normalizedLanguage);
    const flow = buildFlow(parsedProgram);
    const execution = buildExecution(parsedProgram);

    return res.json({
      success: true,
      language: normalizedLanguage,
      compiler: {
        name: "Clang",
        status: "passed",
        mode: "compile-and-link",
        standard: compilerResult.standard,
        diagnostics: compilerResult.diagnostics,
        durationMs: compilerResult.durationMs,
      },
      pipeline: {
        validation: "clang-compile-and-link",
        visualization: "legacy-structural-parser",
        execution: "legacy-simulator",
        astBacked: false,
        nativeExecution: false,
      },
      source: {
        code,
        lines: code.split(/\r?\n/).length,
      },
      nodes: flow.nodes,
      edges: flow.edges,
      execution,
    });
  } catch (error) {
    console.error("VISUALIZATION ERROR:", error);
    return res.status(422).json({
      success: false,
      stage: "visualization",
      error: "The source passed Clang validation but could not be converted by the current visualizer.",
      compiler: {
        name: "Clang",
        status: "passed",
        standard: compilerResult.standard,
        diagnostics: compilerResult.diagnostics,
      },
      diagnostics: [],
      nodes: null,
      edges: null,
      execution: null,
    });
  }
});

module.exports = router;
