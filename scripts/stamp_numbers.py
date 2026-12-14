#!/usr/bin/env python3
"""Writes the site's live numbers into index.html.

Every number on the page used to sit in the HTML as 0 until the page script counted it up.
Visitors never saw the 0 (each block stays hidden until it is built), but anything that reads
the page without running it (search engines, link previews, visitors' AIs) read 0 builds,
0 subscribers and so on. This puts the real figure in the HTML instead.

The page still counts every number up from 0 when its block is built, exactly as before.

It follows the same rules as the page's own live layer:
  - data/site.json counts: only ever go up, except subs, which follow the weekly total exactly
  - data/live.json: github contributions, and posts (newsletter posts, or editions + essays if that's higher)

Runs after scripts/live.py in the daily "live data" action, and by hand any time.
If anything goes wrong it leaves index.html exactly as it was.
Usage, from the repo root:  python3 scripts/stamp_numbers.py
"""
import html
import json
import math
import os
import pathlib
import re
import sys
import tempfile

ROOT = pathlib.Path(__file__).resolve().parent.parent
PAGE = ROOT / "index.html"
STR = r"'((?:[^'\\]|\\.)*)'"


def load(rel):
    try:
        return json.loads((ROOT / rel).read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return {}


def key(t):
    return re.sub(r"[^a-z0-9]+", "", str(t or "").lower())


def ok_url(u):
    return isinstance(u, str) and re.fullmatch(r"https://[^\s\"'<>`]+", u) is not None


def ok_num(n):
    return re.fullmatch(r"\d{1,3}", str(n)) is not None


def js_array(src, name):
    """The text of `var NAME=[...]` in the page script, brackets matched outside strings."""
    m = re.search(r"var\s+%s\s*=\s*\[" % name, src)
    if not m:
        raise ValueError(name + " not found")
    start = j = m.end() - 1
    depth, quote = 0, None
    while j < len(src):
        ch = src[j]
        if quote:
            if ch == "\\":
                j += 2
                continue
            if ch == quote:
                quote = None
        elif ch in "'\"`":
            quote = ch
        elif ch == "[":
            depth += 1
        elif ch == "]":
            depth -= 1
            if depth == 0:
                return src[start:j + 1]
        j += 1
    raise ValueError(name + " never closes")


def posts_number(page, L, S):
    """What the page shows for 'interactive editions and essays published'."""
    eds = re.findall(r"\{\s*n:\s*'(\d+)'\s*,\s*t:\s*" + STR, js_array(page, "EDITIONS"))
    essays = re.findall(r"\[\s*" + STR + r"\s*,\s*" + STR + r"\s*,\s*" + STR, js_array(page, "ESSAYS"))
    if not eds or not essays:
        raise ValueError("could not read the page's editions or essays")
    have_ed = {n for n, _ in eds}
    known = {u for _, _, u in essays}
    n_ed, n_es = len(eds), len(essays)
    titles = {key(t.replace("\\'", "'")): n for n, t in eds}
    for e in L.get("editions") or []:
        if isinstance(e, dict) and e.get("title"):
            titles[key(e["title"])] = e.get("n")
    live = {str(n) for n in (L.get("editions_live") or [])}
    posts = [p for p in (L.get("posts") or []) + (S.get("posts") or []) if isinstance(p, dict)]
    posts.sort(key=lambda p: str(p.get("date") or ""))
    for p in posts:
        if not ok_url(p.get("url")):
            continue
        ed = p.get("edition")
        if ed is not None and not ok_num(ed):
            ed = ""
        if not ed and titles.get(key(p.get("title"))):
            ed = titles[key(p.get("title"))]
        if ed:
            ed = str(ed)
            if ed in have_ed:
                continue
            have_ed.add(ed)
            n_ed += 1
        else:
            if p["url"] in known:
                continue
            known.add(p["url"])
            n_es += 1
    for e in L.get("editions") or []:
        if (not isinstance(e, dict) or not e.get("title") or not ok_num(e.get("n"))
                or (e.get("url") and not ok_url(e.get("url")))
                or str(e["n"]) in have_ed or str(e["n"]) not in live):
            continue
        have_ed.add(str(e["n"]))
        n_ed += 1
    return max(int(L.get("post_count") or 0), n_ed + n_es)


def updates(page):
    """(key, number, exact) in the same order the page applies them."""
    L, S = load("data/live.json"), load("data/site.json")
    out = []
    try:
        out.append(("posts", posts_number(page, L, S), False))
    except Exception as e:  # leave the posts number as it is
        print("posts number left as it is:", e)
    out.append(("contrib", (L.get("github") or {}).get("contributions"), False))
    for k, v in (S.get("counts") or {}).items():
        out.append((k, v, k == "subs"))
    return out


def usable(n, exact):
    if isinstance(n, bool) or not isinstance(n, (int, float)) or not math.isfinite(n):
        return False
    return n > 0 if exact else True


def fmt(n, attrs):
    """Same as the page's fmtCount: 1000 with data-k reads 1k (1500 reads 1.5k), otherwise 24,000; then the suffix."""
    n = int(n)
    if re.search(r"(?:^|\s)data-k(?=[\s=>]|$)", attrs):
        text = ("%g" % ((n // 100) / 10) if n < 10000 and n % 1000 else "%d" % (n // 1000)) + "k"
    else:
        text = "{:,}".format(n)
    suf = re.search(r'\bdata-suffix="([^"]*)"', attrs)
    return text + (html.unescape(suf.group(1)) if suf else "")


def stamp(page):
    # the page script has data-count in its own strings; only touch the markup outside <script>
    scripts = [m.span() for m in re.finditer(r"<script\b.*?</script>", page, re.S | re.I)]
    inside = lambda i: any(a <= i < b for a, b in scripts)
    tags = [m for m in re.finditer(r'<b\b([^>]*\bdata-count="\d+"[^>]*)>([^<]*)</b>', page) if not inside(m.start())]
    if not tags:
        raise ValueError("no numbers found in the page")
    counts = {m.start(): int(re.search(r'data-count="(\d+)"', m.group(1)).group(1)) for m in tags}
    for k, n, exact in updates(page):
        if not usable(n, exact):
            continue
        for m in tags:
            live = re.search(r'\bdata-live="([^"]+)"', m.group(1))
            if live and live.group(1) == k and (exact or n >= counts[m.start()]):
                counts[m.start()] = int(n)
    out, last, changed = [], 0, 0
    for m in tags:
        n = counts[m.start()]
        attrs = re.sub(r'data-count="\d+"', 'data-count="%d"' % n, m.group(1), count=1)
        new = "<b%s>%s</b>" % (attrs, html.escape(fmt(n, attrs), quote=False))
        if new != m.group(0):
            changed += 1
        out.append(page[last:m.start()])
        out.append(new)
        last = m.end()
    out.append(page[last:])
    return "".join(out), changed, len(tags)


def main():
    page = PAGE.read_text(encoding="utf-8")
    try:
        new, changed, total = stamp(page)
    except Exception as e:
        print("numbers left as they were:", e)
        return 0
    if new == page:
        print("numbers already current (%d on the page)" % total)
        return 0
    fd, tmp = tempfile.mkstemp(dir=str(ROOT), suffix=".html")
    with os.fdopen(fd, "w", encoding="utf-8") as f:
        f.write(new)
    os.chmod(tmp, PAGE.stat().st_mode & 0o777)
    os.replace(tmp, PAGE)
    print("wrote %d of %d numbers into index.html" % (changed, total))
    return 0


if __name__ == "__main__":
    sys.exit(main())
