"""Read-only GET inventory of routes derived from the local catalog.

Does not follow arbitrary page links or submit forms. Stores selected public
metadata only, never raw HTML, cookies, tokens or form values.
"""
import concurrent.futures
import datetime
import html
import json
import re
import sqlite3
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

HERE = Path(__file__).resolve().parent
WORKSPACE = next(p.parent for p in HERE.parents if p.name == "architecture-inception")
BASE = "http://www.ideal-casa.es"


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


def inspect(entry):
    result = dict(entry)
    result["observedAt"] = datetime.datetime.now(datetime.timezone.utc).isoformat()
    request = urllib.request.Request(BASE + entry["path"], headers={
        "User-Agent": "IdealCasa-Migration-Inventory/1.0"
    })
    try:
        opener = urllib.request.build_opener(NoRedirect)
        try:
            response = opener.open(request, timeout=20)
        except urllib.error.HTTPError as error:
            response = error
        with response:
            result["status"] = response.code
            result["location"] = response.headers.get("Location")
            raw = response.read(2_000_001)
        result["truncated"] = len(raw) > 2_000_000
        text = raw[:2_000_000].decode("utf-8", errors="replace")
        for key, pattern in (
            ("title", r"<title>(.*?)</title>"),
            ("productSourceId", r"var id_product\s*=\s*['\"](\d+)"),
            ("heading", r"<h1\b[^>]*>(.*?)</h1>"),
        ):
            match = re.search(pattern, text, re.S | re.I)
            result[key] = html.unescape(re.sub(r"<[^>]*>", "", match[1])).strip() if match else None
        links = set()
        for match in re.finditer(r'href=["\']([^"\']+)["\']', text, re.I):
            url = urllib.parse.urlsplit(urllib.parse.urljoin(BASE + entry["path"], html.unescape(match[1])))
            if url.hostname not in ("ideal-casa.es", "www.ideal-casa.es"):
                continue
            # Only public catalog/content URLs, not action links.
            if url.query or url.fragment:
                continue
            if url.path.endswith(("/", ".html", ".htm")):
                links.add(url.path)
        result["publicLinks"] = sorted(links)
        center = text.split('id="center_column"', 1)[-1].split('id="right_column"', 1)[0]
        if entry["kind"] == "page":
            center = re.sub(r"<script\b.*?</script>", "", center, flags=re.S | re.I)
            center = re.sub(r"<style\b.*?</style>", "", center, flags=re.S | re.I)
            result["contentText"] = html.unescape(re.sub(r"\s+", " ", re.sub(r"<[^>]*>", " ", center))).strip()[:30000]
    except Exception as error:
        result["error"] = type(error).__name__ + ": " + str(error)
    return result


def main():
    database = WORKSPACE / "ideal-casa-database/data/ideal-casa.sqlite"
    connection = sqlite3.connect(database.as_uri() + "?mode=ro", uri=True)
    connection.row_factory = sqlite3.Row
    categories = {r["id"]: dict(r) for r in connection.execute("SELECT id,parent_id,slug_original FROM categories")}
    entries = []
    for category in categories.values():
        if category["id"] in (1, 2):
            continue
        chain, seen, current = [], set(), category
        while current["id"] not in (1, 2):
            if current["id"] in seen:
                raise ValueError("Category cycle")
            seen.add(current["id"])
            chain.insert(0, current["slug_original"])
            current = categories[current["parent_id"]]
        entries.append({"kind": "category", "localId": category["id"], "path": "/" + "/".join(chain) + "/"})
    for row in connection.execute("SELECT slug_original,group_concat(id) AS ids FROM properties GROUP BY slug_original ORDER BY slug_original"):
        entries.append({"kind": "property", "localIds": [int(i) for i in row["ids"].split(",")], "path": "/" + row["slug_original"] + ".html"})
    for path in ("/", "/index.php", "/quienes-somos.htm", "/servicios.htm", "/blog.htm", "/index.php?controller=contact", "/contactenos"):
        entries.append({"kind": "page", "path": path})
    with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:
        results = list(pool.map(inspect, entries))
    data = {"base": BASE, "generatedAt": datetime.datetime.now(datetime.timezone.utc).isoformat(),
            "scope": "79 category candidates, unique local property slugs and seven explicit pages; no exhaustive crawl of aliases, pagination or external data.",
            "entries": results}
    destination = HERE / "legacy-url-inventory.json"
    destination.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n")
    summary = {}
    for result in results:
        key = result["kind"] + ":" + str(result.get("status", "ERROR"))
        summary[key] = summary.get(key, 0) + 1
    print(json.dumps({"file": str(destination), "total": len(results), "summary": summary}, ensure_ascii=False))


if __name__ == "__main__":
    main()
