#!/usr/bin/env bash
# Put the latest version of the website online (Vercel project aws-albert-school/aws-research-footprint).
# Usage: bash ~/group-02/scripts/deploy_site.sh
set -euo pipefail
cd "$(dirname "$0")/.."
git pull --rebase --autostash -q
cd dashboard
npx --yes vercel --prod
