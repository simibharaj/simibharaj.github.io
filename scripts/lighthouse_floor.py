#!/usr/bin/env python3
"""
lighthouse_floor.py: runs Lighthouse (phone settings) on a local copy of the site a few times
and fails if the median score in any category drops below its floor.
Used by .github/workflows/site-check.yml; also works locally: python3 scripts/lighthouse_floor.py

Floors sit under the Dec 9, 2026 live scores (phone: performance 89, accessibility 100,
best practices 96+, SEO 100) so normal run-to-run noise passes and a real regression fails.
Before the Dec 9 speed pass, phone performance was 54, which this floor would have caught.

Needs: lighthouse 12 (npm i -g lighthouse@12) and Chrome (CHROME_PATH=path).
Local test traffic never reaches analytics: PostHog drops events whose host isn't one of Simi's sites.
"""
import functools, http.server, json, os, pathlib, socketserver, statistics, subprocess, sys, tempfile, threading

ROOT = pathlib.Path(__file__).resolve().parent.parent
FLOORS = {"performance": 70, "accessibility": 95, "best-practices": 90, "seo": 95}
RUNS = int(os.environ.get("LH_RUNS", "3"))


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


def main():
    handler = functools.partial(Quiet, directory=str(ROOT))
    with socketserver.ThreadingTCPServer(("127.0.0.1", 0), handler) as srv:
        threading.Thread(target=srv.serve_forever, daemon=True).start()
        url = "http://127.0.0.1:%d/" % srv.server_address[1]
        runs = []
        with tempfile.TemporaryDirectory() as tmp:
            for i in range(RUNS):
                out = os.path.join(tmp, "r%d.json" % i)
                subprocess.run(["lighthouse", url, "--quiet", "--output=json", "--output-path=" + out,
                                "--only-categories=" + ",".join(FLOORS),
                                "--chrome-flags=--headless=new --no-sandbox"], check=True)
                r = json.load(open(out))
                runs.append({
                    "scores": {k: round(100 * (r["categories"][k]["score"] or 0)) for k in FLOORS},
                    "lcp": r["audits"]["largest-contentful-paint"]["numericValue"],
                    "tbt": r["audits"]["total-blocking-time"]["numericValue"],
                    "cls": r["audits"]["cumulative-layout-shift"]["numericValue"],
                })
        srv.shutdown()

    med = {k: statistics.median(x["scores"][k] for x in runs) for k in FLOORS}
    lines = ["| category | median score | floor | runs |", "|---|---|---|---|"]
    bad = []
    for k, floor in FLOORS.items():
        ok = med[k] >= floor
        if not ok:
            bad.append(k)
        lines.append("| %s | %s %s | %d | %s |" % (k, med[k], "" if ok else "(below floor)", floor,
                                                     ", ".join(str(x["scores"][k]) for x in runs)))
    lines.append("")
    lines.append("median LCP %.1f s, TBT %d ms, CLS %.3f (simulated phone, local copy)" % (
        statistics.median(x["lcp"] for x in runs) / 1000,
        statistics.median(x["tbt"] for x in runs),
        statistics.median(x["cls"] for x in runs)))
    report = "\n".join(lines)
    print(report)
    if os.environ.get("GITHUB_STEP_SUMMARY"):
        with open(os.environ["GITHUB_STEP_SUMMARY"], "a") as f:
            f.write("## Lighthouse (phone)\n\n" + report + "\n")
    if bad:
        print("FAIL: below floor: " + ", ".join(bad))
        sys.exit(1)
    print("lighthouse floors passed")


if __name__ == "__main__":
    main()
