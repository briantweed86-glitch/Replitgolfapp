#!/bin/bash
npm run build
npx esbuild server/index-prod.ts --platform=node --packages=external --bundle --format=cjs --outfile=dist/index.cjs
