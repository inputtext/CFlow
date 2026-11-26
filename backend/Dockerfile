# C·FLOW API with a pinned Clang major version for modern C/C++ standards.
FROM node:22-bookworm-slim

RUN apt-get update \
    && apt-get install -y --no-install-recommends ca-certificates curl gnupg lsb-release g++ \
    && curl -fsSL https://apt.llvm.org/llvm.sh -o /tmp/llvm.sh \
    && chmod +x /tmp/llvm.sh \
    && /tmp/llvm.sh 18 \
    && rm -f /tmp/llvm.sh \
    && apt-get clean \
    && rm -rf /var/lib/apt/lists/*

ENV NODE_ENV=production \
    CFLOW_CLANG_C=clang-18 \
    CFLOW_CLANG_CPP=clang++-18 \
    CFLOW_COMPILER_TIMEOUT_MS=8000 \
    CFLOW_MAX_SOURCE_BYTES=131072

WORKDIR /app

COPY package*.json ./
RUN npm ci --omit=dev

COPY --chown=node:node . .
USER node

EXPOSE 5000
CMD ["npm", "start"]
