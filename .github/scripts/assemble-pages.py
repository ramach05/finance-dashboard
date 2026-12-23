"""Assembles the GitHub Pages artifact: shell at the root, remotes in subfolders.

Native Federation resolves remote entries at runtime, so the manifest points to
absolute Pages URLs, and the shell index.html gets the demo flag plus a base href
that matches the repository path.
"""

import json
import pathlib
import shutil

ROOT = pathlib.Path("pages")
APPS = pathlib.Path("dist/apps")
BASE = "/finance-dashboard/"
# Remote folders must not collide with the app routes (/analytics, /accounts)
REMOTES = "_remotes"

shutil.rmtree(ROOT, ignore_errors=True)
ROOT.mkdir(parents=True)
shutil.copytree(APPS / "shell/browser", ROOT, dirs_exist_ok=True)
shutil.copytree(APPS / "accounts/browser", ROOT / REMOTES / "accounts", dirs_exist_ok=True)
shutil.copytree(APPS / "analytics/browser", ROOT / REMOTES / "analytics", dirs_exist_ok=True)

index = ROOT / "index.html"
html = index.read_text()
html = html.replace('<base href="/">', f'<base href="{BASE}">')
flag = "<script>window.__FINANCE_DEMO__=true</script>"
if "FINANCE_DEMO" not in html:
    html = html.replace("</head>", flag + "</head>")
index.write_text(html)
(ROOT / "404.html").write_text(html)

manifest = {
    "accounts": f"{BASE}{REMOTES}/accounts/remoteEntry.json",
    "analytics": f"{BASE}{REMOTES}/analytics/remoteEntry.json",
}
(ROOT / "assets" / "federation.manifest.json").write_text(json.dumps(manifest, indent=2) + "\n")

print("assembled:", sorted(path.name for path in ROOT.iterdir()))
