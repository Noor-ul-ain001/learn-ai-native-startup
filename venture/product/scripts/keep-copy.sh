#!/usr/bin/env bash
# Sends the night's locked copy to R2 and reads it back, byte for byte. Anything wrong stops it with an error,
# so the job goes red and GitHub sends an email. It never deletes: the bucket's own 30-day rule does.
#   bash scripts/keep-copy.sh <locked file>
set -euo pipefail
file="${1:?usage: keep-copy.sh <locked file>}"
: "${COPY_BUCKET:?must be set}" "${COPY_ENDPOINT:?must be set}"
# The values that R2 expects from the AWS command line.
export AWS_DEFAULT_REGION=auto AWS_REQUEST_CHECKSUM_CALCULATION=when_required AWS_RESPONSE_CHECKSUM_VALIDATION=when_required

[ -s "$file" ] || { echo "No copy was made tonight." >&2; exit 1; }
name="s3://$COPY_BUCKET/books-$(date -u +%Y-%m-%dT%H%M%SZ).locked"
back="$(mktemp)"
trap 'rm -f "$back"' EXIT
aws s3 cp "$file" "$name" --endpoint-url "$COPY_ENDPOINT" --only-show-errors
aws s3 cp "$name" "$back" --endpoint-url "$COPY_ENDPOINT" --only-show-errors
cmp -s "$file" "$back" || { echo "The kept copy isn't the same as the one that was made." >&2; exit 1; }
echo "Kept and read back the same: ${name##*/}, $(wc -c < "$file") bytes."
