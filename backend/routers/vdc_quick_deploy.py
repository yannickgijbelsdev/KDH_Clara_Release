"""Lightweight VDC deploy trigger — used by the AUTO-DEPLOY agent rule.

Forwards a POST to VDC's /api/clara/deploy/ssh-init using credentials from env.
The reverse SSH tunnel set up by /app/scripts/vdc_tunnel.sh handles the actual
code pull from this pod once VDC schedules the deployment.
"""
import os
import httpx
from fastapi import APIRouter, HTTPException, Request

vdc_quick_router = APIRouter(prefix="/vdc", tags=["vdc"])


_LOOPBACK_HOSTS = {"127.0.0.1", "::1", "localhost"}


def _is_local_unproxied_call(request: Request) -> bool:
    """Only the in-pod agent script (curl http://localhost:8001/...) may trigger a deploy.

    Requests that arrive through the ingress/reverse proxy carry forwarding headers
    or a non-loopback peer address and are refused.
    """
    host = request.client.host if request.client else ""
    if host not in _LOOPBACK_HOSTS:
        return False
    for h in ("x-forwarded-for", "x-real-ip", "forwarded", "x-forwarded-host"):
        if request.headers.get(h):
            return False
    return True


@vdc_quick_router.post("/deploy")
async def trigger_vdc_deploy(request: Request):
    if not _is_local_unproxied_call(request):
        raise HTTPException(status_code=403, detail="Forbidden")
    base_url = os.environ.get("VDC_BASE_URL")
    api_key = os.environ.get("VDC_API_KEY")
    application_id = os.environ.get("VDC_APPLICATION_ID")
    if not (base_url and api_key and application_id):
        raise HTTPException(status_code=500, detail="VDC env vars not configured")

    async with httpx.AsyncClient(timeout=30) as client:
        r = await client.post(
            f"{base_url}/api/clara/deploy/ssh-init",
            headers={"X-API-Key": api_key},
            json={
                "project_name": "clr",
                "ssh_host": "172.17.0.1",
                "ssh_port": 2224,
                "application_id": application_id,
                "metadata": {"requested_via": "agent-auto-on-complete"},
            },
        )
    if r.status_code >= 400:
        raise HTTPException(status_code=r.status_code, detail=r.text)
    return r.json()
