#!/bin/bash
# Export D1 database to local SQL file
# Usage: ./scripts/export-db.sh [output-file]
set -euo pipefail
OUTPUT=${1:-./backup-$(date +%Y%m%d-%H%M%S).sql}
wrangler d1 export purchase-orders --output="$OUTPUT"
echo "Database exported to $OUTPUT"
