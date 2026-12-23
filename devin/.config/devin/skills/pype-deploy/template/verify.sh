#!/usr/bin/env bash
# Verify a deployed pype.dev site end-to-end, bypassing split-horizon LAN DNS.
# Usage: verify.sh <hostname> [expected-marker]
#   verify.sh park.pype.dev "Municipal Park Tycoon"
# Exit 0 = serving and (if given) marker present in the HTML.
set -u
host="$1"
marker="${2:-}"

# Resolve via Cloudflare's DoH — the LAN resolver may pin the name elsewhere.
ip=$(curl -s --max-time 15 "https://1.1.1.1/dns-query?name=${host}&type=A" \
  -H "accept: application/dns-json" \
  | python3 -c "import json,sys; a=(json.load(sys.stdin).get('Answer') or []); print(a[0]['data'] if a else '')" 2>/dev/null)

if [ -z "$ip" ]; then
  echo "FAIL: no public A record for $host — worker down or domain unattached"
  exit 1
fi

code=$(curl -s --max-time 20 -o /tmp/pype-verify-body -w "%{http_code}" --resolve "${host}:443:${ip}" "https://${host}/")
if [ "$code" != "200" ]; then
  echo "FAIL: edge returned $code for $host (ip $ip)"
  exit 1
fi

if [ -n "$marker" ] && ! grep -q "$marker" /tmp/pype-verify-body; then
  echo "FAIL: 200 but marker '$marker' missing — wrong content?"
  exit 1
fi

echo "OK: $host serving at edge (ip $ip)"
