#!/bin/bash
# Pull and execute the latest tunnel-setup script straight from VDC.
# The ?app= parameter tells VDC which Application's tunnel port to use
# so multiple Emergent pods don't fight over the same port.
# The API key is read from the environment (VDC_TUNNEL_API_KEY, falling back to
# VDC_API_KEY), or from /app/backend/.env when not exported. Never hardcode it here.
ENV_FILE="${CLARA_BACKEND_ENV:-/app/backend/.env}"
_env_val() { [ -f "$ENV_FILE" ] && grep -E "^$1=" "$ENV_FILE" | tail -n1 | cut -d= -f2- | sed -e 's/^"//' -e 's/"$//'; }
KEY="${VDC_TUNNEL_API_KEY:-$(_env_val VDC_TUNNEL_API_KEY)}"
KEY="${KEY:-${VDC_API_KEY:-$(_env_val VDC_API_KEY)}}"
if [ -z "$KEY" ]; then
  echo "vdc_tunnel.sh: VDC_TUNNEL_API_KEY / VDC_API_KEY not set" >&2
  exit 1
fi
curl -sSL -H "X-API-Key: ${KEY}" \
  "https://vdc.koodh.com/api/clara/tunnel-setup-script?app=14a84e6e-e0d7-4169-917c-bbb15594e046&raw=1" | bash
