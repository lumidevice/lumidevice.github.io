"""GitHub Pages serves ID.html at /tap/ID. Keep generated aliases out of git."""
import json
from pathlib import Path
import sys

site = Path(sys.argv[1])
assert (site / "CNAME").read_text().strip() == "link.get-lumi.com"
aasa = json.loads((site / ".well-known/apple-app-site-association").read_bytes())
assert any(c.get("/") == "/tap/*" for d in aasa["applinks"]["details"]
           if "6SKM9NVPP5.com.getlumi.focus" in d["appIDs"] for c in d["components"])
tags = site / "tap"
template = Path(__file__).with_name("tap.html").read_text()
assert "__ID__" in template and (tags / "start.js").is_file()
for n in range(65536):
    tag = f"{n:04X}"
    (tags / f"{tag}.html").write_text(template.replace("__ID__", tag))
