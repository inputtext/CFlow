# C·FLOW compiler service

The backend invokes Clang to compile and link C/C++ source into a temporary executable before the existing visualization pipeline is allowed to run. The temporary artifact is deleted after validation; submitted programs are never executed by this compiler check.

## Requirements

- Node.js 22 or newer
- LLVM/Clang 18 or newer
- A C++ standard library development package (required for common C++ headers such as <iostream>)

Clang 18 is used in the supplied Dockerfile so the service can request C23 and C++23 modes. Clang's implementation of newer language standards evolves over time; passing validation means the installed compiler can compile and link the translation unit under the selected mode and configured toolchain, not that every published language feature is fully implemented.

## Local setup (Windows)

1. Install LLVM/Clang for Windows from the official LLVM releases: https://releases.llvm.org/
2. Install a compatible C/C++ toolchain and Windows SDK as well. The Clang executable alone does not provide the system C/C++ headers; Visual Studio Build Tools with the Desktop development with C++ workload is a straightforward option.
3. Add the LLVM bin directory to PATH.
4. Open a new PowerShell terminal and verify:

       clang --version
       clang++ --version

5. Install backend dependencies and run the API:

       cd backend
       npm ci
       npm start

If the executables are not named clang and clang++, configure their paths:

       $env:CFLOW_CLANG_C = "C:\Program Files\LLVM\bin\clang.exe"
       $env:CFLOW_CLANG_CPP = "C:\Program Files\LLVM\bin\clang++.exe"
       npm start

## Docker / deployment

Build and run the backend image from the repository root:

       docker build -f backend/Dockerfile -t cflow-backend ./backend
       docker run --rm -p 5000:5000 cflow-backend

For a hosted deployment, use the Docker runtime and set the Dockerfile path to backend/Dockerfile with backend as the build context.

## Standards

| Language | Preferred mode | Compatibility fallback |
| --- | --- | --- |
| C | C23 (-std=c23) | C2x (-std=c2x) |
| C++ | C++23 (-std=c++23) | C++2b (-std=c++2b) |

The compiler service tries the preferred modern standard first. It falls back only when the installed Clang reports that the standard flag itself is unsupported.

## API behavior

POST /api/analyze validates the source using Clang before calling the existing flow and execution builders.

- Invalid C/C++ returns HTTP 422 with stage: compilation and structured diagnostics.
- Empty or unsupported input returns HTTP 400.
- Source exceeding the configured byte limit returns HTTP 413.
- Missing Clang or compiler startup failures return HTTP 503.
- Compiler timeouts return HTTP 504.
- Valid source continues to the current visualizer and includes compiler metadata.

### Configuration

| Variable | Default | Purpose |
| --- | --- | --- |
| CFLOW_CLANG_C | clang | C compiler executable |
| CFLOW_CLANG_CPP | clang++ | C++ compiler executable |
| CFLOW_CLANG | unset | Shared executable override |
| CFLOW_COMPILER_TIMEOUT_MS | 8000 | Compiler time limit |
| CFLOW_MAX_SOURCE_BYTES | 131072 | Maximum source size |

The compiler is invoked with an argument array and shell: false; pasted source and the temporary executable are kept in a private temporary directory and removed after validation. The executable is never launched.

## Important current limitation

This is the native compile-and-link validation milestone, not the completed C·FLOW compiler/runtime. After Clang accepts the source, the application still uses the existing structural parser, flow builder, and legacy execution simulator. Those components are not yet AST/CFG-backed and do not faithfully execute all valid C/C++ programs. The API labels those pipeline stages explicitly so the UI does not present them as native compiler execution.

The next milestone is to build a Clang AST/CFG adapter and replace the structural parser. Actual execution visualization must then use an isolated, resource-limited runtime rather than treating the current simulator as a complete C/C++ interpreter.
