#!/usr/bin/env bash
# Source in each clean Semaphore VM. No project credentials required.
set -euo pipefail
test "$(git rev-parse HEAD)" = "$SEMAPHORE_GIT_SHA"
nvm install 22.24.0
nvm use 22.24.0
if [ "$(npm --version)" != "10.9.9" ]; then
  npm install --global npm@10.9.9
fi
test "$(node --version)" = "v22.24.0"
test "$(npm --version)" = "10.9.9"
export CI=true
export NEXT_TELEMETRY_DISABLED=1
mkdir -p /tmp/scf-semaphore-evidence
{
  git rev-parse HEAD
  node --version
  npm --version
  cat /etc/os-release
  uname -m
} | tee /tmp/scf-semaphore-evidence/environment.txt
# Cache only content-addressed npm package tarballs, keyed by lockfile and toolchain.
# Never restore node_modules or cache generated artifacts, environment files or logs.
key="scf-npm-ubuntu2404-node22.24.0-npm10.9.9-$(checksum package-lock.json)"
cache restore "$key"
npm ci --cache .npm-cache
cache store "$key" .npm-cache/_cacache
rm -rf .npm-cache
# npm ci postinstall generates client corpus, embedded data and PDF worker.
git diff --exit-code -- package.json package-lock.json
