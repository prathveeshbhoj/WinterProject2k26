#!/usr/bin/env bash
# Build step for the host (Render): installs the Python libraries, then builds the React site.
set -o errexit

pip install -r requirements.txt

cd frontend
npm ci
npm run build
