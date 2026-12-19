# C·FLOW Desktop

Native desktop edition of C·FLOW, built with C, GTK4 and GtkSourceView 5.

This directory is intentionally separate from the existing React/Vite application and Node.js backend.

## Phase 1 scope

- Native GTK4 application window and dark workspace layout.
- GtkSourceView editor with C and C++ syntax highlighting.
- Open and save source files using native file chooser dialogs.
- C17 / C++20 language selection.
- Asynchronous Clang compilation with stdout/stderr diagnostics.
- Build output panel and basic pipeline status placeholders.

The Build action compiles the current editor buffer from standard input. Unsaved edits are compiled too. The process runs asynchronously so the GTK event loop remains responsive.

## Windows setup (MSYS2 UCRT64)

Open the MSYS2 UCRT64 terminal and install the dependencies:

    pacman -Syu

    pacman -S --needed \
      mingw-w64-ucrt-x86_64-gcc \
      mingw-w64-ucrt-x86_64-cmake \
      mingw-w64-ucrt-x86_64-ninja \
      mingw-w64-ucrt-x86_64-pkgconf \
      mingw-w64-ucrt-x86_64-gtk4 \
      mingw-w64-ucrt-x86_64-gtksourceview5

Clang and Clang++ must also be available on PATH. If LLVM is installed at D:\Program Files\LLVM, add it to the current UCRT64 shell:

    export PATH="/d/Program Files/LLVM/bin:$PATH"
    clang --version
    clang++ --version

Build from the desktop directory:

    cmake -S . -B build -G Ninja -DCMAKE_BUILD_TYPE=Debug
    cmake --build build
    ./build/bin/cflow-desktop.exe

## Linux build

Install GTK4, GtkSourceView 5, CMake, Ninja, GCC and pkg-config from your distribution's package manager, then run the same CMake commands. The output binary will be build/bin/cflow-desktop.

## Current limitations

- Build compiles but does not execute the resulting program yet.
- AST, CFG, LLVM IR, assembly and execution tracing are planned for later phases.
- The compiler executable is currently resolved from PATH (clang or clang++).
- Compiler output is written below the user's cache directory, not into the source project.

## Planned architecture

    GTK4 application (C)
      ├── GtkSourceView editor
      ├── File and workspace management
      ├── Compiler process adapter
      └── Visualization panels
            ├── AST
            ├── CFG
            ├── LLVM IR
            ├── Assembly
            └── Execution / memory state

    Clang / LLVM toolchain
