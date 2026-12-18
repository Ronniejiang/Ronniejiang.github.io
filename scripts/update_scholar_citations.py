"""Refresh per-paper Google Scholar counts; keep last good data on network failures."""

import argparse
from datetime import datetime, timezone
from html.parser import HTMLParser
import json
from pathlib import Path
import re
import unicodedata
from urllib.parse import parse_qs, urlparse
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "_data/scholar_citations.json"
PROFILE = "https://scholar.google.com/citations?user=NGizEIYAAAAJ&hl=en&pagesize=100"


def normalize(title):
    return "".join(c for c in unicodedata.normalize("NFKC", title).casefold() if c.isalnum())


def cited_by_url(href):
    # Merged versions can have multiple Scholar cluster IDs.
    ids = parse_qs(urlparse(href).query).get("cites", [""])[0]
    if re.fullmatch(r"[0-9]+(?:,[0-9]+)*", ids):
        return f"https://scholar.google.com/scholar?hl=en&cites={ids}"
    return None


class ScholarParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.rows = []
        self.row = None
        self.field = None

    def handle_starttag(self, tag, attributes):
        attrs = dict(attributes)
        classes = attrs.get("class", "").split()
        if tag == "tr" and "gsc_a_tr" in classes:
            self.row = {"title": "", "count_text": None, "estimated": False}
        if self.row is None:
            return
        if tag == "a" and "gsc_a_at" in classes:
            self.field = "title"
            self.row["article"] = attrs.get("href", "")
        elif tag == "a" and "gsc_a_ac" in classes:
            self.field = "count_text"
            self.row["count_text"] = ""
            self.row["url"] = cited_by_url(attrs.get("href", ""))
        elif "gsc_a_am" in classes:
            self.row["estimated"] = True

    def handle_data(self, data):
        if self.row is not None and self.field:
            self.row[self.field] += data

    def handle_endtag(self, tag):
        if tag == "a":
            self.field = None
        if tag == "tr" and self.row is not None:
            self.rows.append(self.row)
            self.row = None


def parse_profile(html):
    parser = ScholarParser()
    parser.feed(html)
    if not parser.rows:
        raise ValueError("Scholar returned no article rows (possibly a blocked request)")
    result = {}
    for row in parser.rows:
        title = row["title"].strip()
        key = normalize(title)
        text = row["count_text"]
        query = parse_qs(urlparse(row.get("article", "")).query)
        if not key or text is None or not query.get("citation_for_view", [""])[0].startswith("NGizEIYAAAAJ:"):
            raise ValueError("Unexpected Scholar article markup or profile")
        digits = text.strip().replace(",", "")
        if digits and not digits.isdecimal():
            raise ValueError("Unexpected Scholar citation count")
        if digits and int(digits) and not row["url"]:
            raise ValueError("Missing Scholar cited-by link")
        if key in result:
            raise ValueError("Duplicate Scholar title; merge duplicate articles in the profile")
        result[key] = {
            "count": int(digits) if digits else 0,
            "estimated": row["estimated"],
            "url": row["url"],
        }
    return result


def fetch(url):
    request = Request(url, headers={"User-Agent": "Mozilla/5.0 (compatible; AcademicHomepage/1.0)"})
    with urlopen(request, timeout=25) as response:
        return response.read().decode("utf-8")


def merge_counts(previous, articles, publications, updated_at):
    papers = {}
    for path in publications:
        content = path.read_text(encoding="utf-8")
        title = re.search(r'^title: "(.+)"$', content, re.M).group(1)
        permalink = re.search(r"^permalink: (.+)$", content, re.M).group(1)
        article = articles.get(normalize(title))
        if article is not None:
            if article["url"] and article["count"]:
                papers[permalink] = {**article, "updated_at": updated_at}
        elif permalink in previous.get("papers", {}):
            # A missing row is not evidence that the paper has zero citations.
            papers[permalink] = previous["papers"][permalink]
    return {"profile": PROFILE, "papers": papers}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--html", type=Path, help="Parse a previously downloaded Scholar page")
    parser.add_argument("--cache-url", help="Last deployed JSON, used if Scholar blocks the build runner")
    args = parser.parse_args()
    previous = json.loads(OUTPUT.read_text()) if OUTPUT.exists() else {"profile": PROFILE, "papers": {}}
    if args.cache_url:
        try:
            cached = json.loads(fetch(args.cache_url))
            if cached.get("profile") != PROFILE or not isinstance(cached.get("papers"), dict):
                raise ValueError("Unexpected cached Scholar data")
            for key, value in cached["papers"].items():
                old = previous["papers"].get(key, {})
                url = cited_by_url(value.get("url", ""))
                if url and isinstance(value.get("count"), int) and value["count"] > 0 and value.get("updated_at", "") > old.get("updated_at", ""):
                    previous["papers"][key] = {**value, "url": url}
        except Exception as error:
            print(f"Could not restore deployed citation cache: {error}")
    result = previous
    try:
        html = args.html.read_text(encoding="utf-8") if args.html else fetch(PROFILE)
        articles = parse_profile(html)
        updated_at = datetime.now(timezone.utc).isoformat(timespec="seconds")
        result = merge_counts(previous, articles, sorted((ROOT / "_publications").glob("*.md")), updated_at)
        if not result["papers"]:
            raise ValueError("No Scholar articles matched this site's publications")
        print(f"Synced {len(result['papers'])} papers from Google Scholar")
    except Exception as error:
        print(f"::warning::Scholar refresh failed; retaining last successful counts: {error}")
    OUTPUT.parent.mkdir(exist_ok=True)
    OUTPUT.write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
