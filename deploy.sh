#!/bin/bash
set -euo pipefail

cd /DATA/AppData/kahoot-quiz-app

git fetch origin main
git reset --hard origin/main

docker compose up -d --build
