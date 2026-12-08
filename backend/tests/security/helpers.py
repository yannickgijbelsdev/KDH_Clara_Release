SITE_A = "site-a"
SITE_B = "site-b"


def auth(token, site=None):
    headers = {"Authorization": f"Bearer {token}"}
    if site:
        headers["X-Main-Site-ID"] = site
    return headers
