#!/usr/bin/env bash
# Release a new Lambda version, and return to the previous one if it is unhealthy.
# Needs: FUNCTION_NAME, VERSION, ZIP_FILE, HEALTH_URL. Optional: ORIGIN_SECRET.
set -euo pipefail

previous=$(aws lambda get-alias --function-name "$FUNCTION_NAME" --name live \
  --query FunctionVersion --output text)
new=$(aws lambda update-function-code --function-name "$FUNCTION_NAME" \
  --zip-file "fileb://$ZIP_FILE" --publish --query Version --output text)
aws lambda wait published-version-active --function-name "$FUNCTION_NAME" --qualifier "$new"
echo "Live version: $previous. New version: $new."

# Step 1: test the new version directly, before any visitor reaches it.
result=$(mktemp)
error=$(aws lambda invoke --function-name "$FUNCTION_NAME" --qualifier "$new" \
  --cli-binary-format raw-in-base64-out --payload '{"job":"health"}' \
  --query FunctionError --output text "$result")
if [[ "$error" != "None" ]] || ! grep -q "$VERSION" "$result"; then
  echo "::error::New version failed its health check. Visitors stay on version $previous."
  cat "$result"
  exit 1
fi

# Step 2: send visitors to it, then check the public address.
point_to() {
  aws lambda update-alias --function-name "$FUNCTION_NAME" --name live \
    --function-version "$1" --query FunctionVersion --output text
}
point_to "$new"
for attempt in 1 2 3 4 5 6; do
  if curl -fsS --max-time 20 -H "X-Origin-Verify: ${ORIGIN_SECRET:-}" "$HEALTH_URL" | grep -q "$VERSION"; then
    echo "Version $new is live and healthy."
    exit 0
  fi
  echo "Check $attempt failed, retrying."
  sleep "${RETRY_SECONDS:-5}"
done
echo "::error::Public health check failed. Rolling back to version $previous."
point_to "$previous"
exit 1
