#!/usr/bin/env bash
# Prints the DNS record that proves you own the domain. Runs beside `terraform apply`, which
# waits for that record on the first run. Needs: API_DOMAIN.
set -uo pipefail

while sleep "${POLL_SECONDS:-15}"; do
  arn=$(aws acm list-certificates --region us-east-1 --certificate-statuses PENDING_VALIDATION \
    --query "CertificateSummaryList[?DomainName=='$API_DOMAIN'].CertificateArn | [0]" --output text)
  [[ "$arn" == arn:* ]] || continue
  read -r name value < <(aws acm describe-certificate --region us-east-1 --certificate-arn "$arn" \
    --query "Certificate.DomainValidationOptions[0].ResourceRecord.[Name,Value]" --output text)
  [[ "${value:-}" == *.* ]] || continue
  zone=$(echo "$API_DOMAIN" | grep -oE '[^.]+\.[^.]+$')
  echo "::notice title=Add this CNAME in Hostinger::Name: ${name%".$zone."}   Points to: ${value%.}"
  exit 0
done
