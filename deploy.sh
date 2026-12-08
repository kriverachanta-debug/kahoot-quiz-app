#!/bin/bash
set -euo pipefail

cd /DATA/AppData/kahoot-quiz-app

git fetch origin deploy
git reset --hard origin/deploy

docker compose up -d --build
