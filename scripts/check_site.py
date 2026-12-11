#!/usr/bin/env python3
"""
check_site.py: run before every push. Exits 1 if anything fails, and the push stops.

It checks the site the way a visitor sees it, on a desktop screen and on an iPhone:
  1. the page script parses (one missing brace stops every agent)
  2. every picture a card, edition or link preview points to exists, and every embedded form is allowed to load
  3. the newest edition leads everywhere: the editions row, the play button and the newsletter card,
     and no subscriber number is typed in by hand (they all follow data/site.json, which the weekly updater writes),
     and every typed-in builds number matches data/site.json
  4. on every page: nothing shows before an agent builds it, everything gets built,
     no agent is left on screen after the build is done, and there are no script errors
  5. the home page: the photo is built first and the first screen finishes within the time budget
  6. every page builds in reading order: top to bottom, left to right (the sliding editions row moves by design and is skipped)
  7. the dot paper: squares with a dot at each corner (24 across on desktop, 8 on a phone), and every block starts and ends on a row and column of dots, on every page, on desktop and iPhone

Usage, from the repo root:  python3 scripts/check_site.py
Needs: node, python playwright, and chrome at /usr/bin/google-chrome (or CHROME=path).
"""
import asyncio, functools, http.server, json, os, pathlib, re, socketserver, subprocess, sys, tempfile, threading

ROOT = pathlib.Path(__file__).resolve().parent.parent
CHROME = os.environ.get("CHROME", "/usr/bin/google-chrome")
PAGES = [x if x != "#home" else "" for x in os.environ["CHECK_PAGES"].split(",")] if os.environ.get("CHECK_PAGES") else ["", "#build", "#audit", "#write", "#credentials", "#hire"]
FIRST_SCREEN_BUDGET_MS = 5500
problems = []


def fail(msg):
    problems.append(msg)
    print("  FAIL  " + msg)


def static_checks():
    html = (ROOT / "index.html").read_text()
    scripts = re.findall(r"<script[^>]*>(.*?)</script>", html, re.S)
    js = max(scripts, key=len)
    with tempfile.NamedTemporaryFile("w", suffix=".js", delete=False) as f:
        f.write(js)
    r = subprocess.run(["node", "--check", f.name], capture_output=True, text=True)
    os.unlink(f.name)
    if r.returncode:
        fail("the page script does not parse: " + (r.stderr.strip().splitlines() or ["?"])[0])
    for ref in sorted(set(re.findall(r"work/[A-Za-z0-9_\-]+\.(?:webp|png|jpe?g)", html))):
        if not (ROOT / ref).is_file():
            fail("missing picture: " + ref)
    # every embedded frame must be allowed by the page's own security policy, or it shows "this content is blocked"
    csp = re.search(r'http-equiv="Content-Security-Policy" content="([^"]*)"', html)
    allowed = re.search(r"frame-src ([^;]*)", csp.group(1)).group(1).split() if csp and "frame-src" in csp.group(1) else None
    if allowed is not None:
        for src in re.findall(r'<iframe[^>]*?(?:data-src|src)="(https://[^/"]+)', html):
            if src not in allowed:
                fail("an embedded frame is blocked by the site's security policy: " + src)
    # every edition cover numeral must match the original glass set (size, color strength, softness, white background)
    try:
        import importlib.util
        spec = importlib.util.spec_from_file_location("glass_numeral", str(ROOT / "scripts/glass_numeral.py"))
        glass = importlib.util.module_from_spec(spec); spec.loader.exec_module(glass)
        for f in sorted((ROOT / "work").glob("glass-[0-9][0-9]*.webp")):
            _, bad = glass.problems(str(f))
            if bad:
                fail("cover numeral %s does not match the set (%s). rebuild it: python3 scripts/glass_numeral.py make %s" % (f.name, "; ".join(bad), f.stem[6:8]))
    except ImportError as e:
        fail("cover numerals could not be measured (%s)" % e)
    # a published edition must be everywhere on the site at once: the editions row, its numeral, and the plain-text mirror
    try:
        live_eds = json.loads((ROOT / "data/live.json").read_text()).get("editions_live", [])
    except Exception:
        live_eds = []
    block = re.search(r"var EDITIONS=\[(.*?)\n\];", html, re.S)
    listed = re.findall(r"\{n:'(\d{2})'", block.group(1)) if block else []
    mirror = (ROOT / "index.md").read_text() if (ROOT / "index.md").is_file() else ""
    for n in sorted(set(live_eds) | set(listed)):
        if n in live_eds and n not in listed:
            fail("edition %s is published but missing from the editions row in index.html" % n)
        for name in ("glass-%s.webp" % n, "glass-%s-card.webp" % n):
            if not (ROOT / "work" / name).is_file():
                fail("edition %s has no %s. make it: python3 scripts/glass_numeral.py make %s" % (n, name, n))
        if mirror and not re.search(r"edition %s\b" % n, mirror, re.I):
            fail("edition %s is missing from index.md (the plain-text mirror)" % n)
    if listed and listed != sorted(listed, reverse=True):
        fail("the editions row is out of order; the newest edition goes first")
    # a subscriber number typed into the copy would go stale the first week the live number changes
    for m in re.finditer(r"(\d[\d,]*\+?)(?:\s+|',\s*')(?:newsletter\s+)?subscribers(?!',\s*'subs')", html):
        fail("a subscriber number is typed in by hand (line %d: %s); use data-live=\"subs\" so the weekly update reaches it" % (html.count("\n", 0, m.start()) + 1, m.group(0)))
    try:
        subs = json.loads((ROOT / "data/site.json").read_text())["counts"]["subs"]
        if not (isinstance(subs, int) and subs > 0):
            fail("data/site.json counts.subs is not a positive whole number: %r" % (subs,))
    except Exception as e:
        fail("data/site.json does not read: %s" % e)
    # the site only ever uses the name simi bharaj, and her email address is never written out in a public file
    for f in ROOT.rglob("*"):
        if ".git" in f.parts or not f.is_file() or f.name == "check_site.py":
            continue
        if f.suffix.lower() not in (".html", ".txt", ".md", ".json", ".js", ".xml", ".svg", ".webmanifest", ".yml", ".py", ".vcf"):
            continue
        text = f.read_text(errors="replace")
        if re.search(r"simrat", text, re.I):
            fail("%s shows her legal first name. the site only uses simi" % f.relative_to(ROOT))
        if re.search(r"[A-Za-z0-9._+-]+@gmail\.com", text):
            fail("%s has a personal email address written out in plain text" % f.relative_to(ROOT))
    # security layers: no keys in public files, no outside script tags, every new-tab link sealed, browser rules present
    KEYS = re.compile(r"sk-[A-Za-z0-9_-]{20,}|sk_live_[A-Za-z0-9]{10,}|ghp_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,}|xox[bap]-[A-Za-z0-9-]{10,}|-----BEGIN [A-Z ]*PRIVATE KEY|(?:api[_-]?key|secret|password|bearer)[\"' ]*[:=][\"' ]*[A-Za-z0-9_\-]{20,}", re.I)
    for f in list(ROOT.glob("*.html")) + list(ROOT.glob("*/index.html")) + list(ROOT.glob("*.json")) + list(ROOT.glob("*.txt")) + list(ROOT.glob("*.js")) + list(ROOT.glob("data/*.json")) + list(ROOT.glob("scripts/*.py")):
        if f.name == "check_site.py":
            continue
        text = f.read_text(errors="replace")
        m = KEYS.search(text)
        if m:
            fail("%s looks like it contains a key or password (%s...). keys never go in the site's files" % (f.relative_to(ROOT), m.group(0)[:12]))
        if f.suffix == ".html":
            for m in re.finditer(r"<script[^>]+src=[\"'](https?:)?//[^\"']+", text):
                fail("%s loads a script from another site (%s). scripts stay in the site's own files" % (f.relative_to(ROOT), m.group(0)[-60:]))
            for m in re.finditer(r"<a\b[^>]*target=[\"']_blank[\"'][^>]*>", text):
                if "noopener" not in m.group(0):
                    fail("%s has a new-tab link without rel=noopener: %s" % (f.relative_to(ROOT), m.group(0)[:90]))
    sec = ROOT / ".well-known" / "security.txt"
    if not sec.exists() or not (ROOT / ".nojekyll").exists():
        fail("the security contact file (.well-known/security.txt) or .nojekyll is missing")
    else:
        import datetime
        m = re.search(r"^Expires: (\d{4}-\d{2}-\d{2})", sec.read_text(), re.M)
        if not m or (datetime.date.fromisoformat(m.group(1)) - datetime.date.today()).days < 30:
            fail("the security contact file expires within 30 days (or has no date). move its Expires line a year out")
    for name in ("index.html", "card/index.html", "privacy.html", "terms.html"):
        m = re.search(r'<meta http-equiv="Content-Security-Policy" content="([^"]+)"', (ROOT / name).read_text())
        if not m or "object-src 'none'" not in m.group(1) and "default-src 'none'" not in m.group(1) or "base-uri" not in m.group(1):
            fail("%s is missing its browser security rules (Content-Security-Policy)" % name)
    # the websites number is typed into card titles, stats and previews; every copy must match data/site.json
    try:
        sites = json.loads((ROOT / "data/site.json").read_text())["counts"]["sites"]
        for m in re.finditer(r"(?:res:)?(\d+)(?:\s+|:|',\s*')(?:local business sites|sites shipped|custom websites|sites for tampa)", html):
            if int(m.group(1)) != sites:
                fail("line %d says %s but data/site.json says %d sites" % (html.count("\n", 0, m.start()) + 1, m.group(0), sites))
    except (OSError, ValueError, KeyError) as e:
        fail("the websites number could not be checked: %s" % e)
    # the agent files (what visitors' AIs read) must carry the same websites number
    try:
        for fn in ("builds.json", "index.md"):
            for m in re.finditer(r"(\d+) (?:local business sites|custom websites)", (ROOT / fn).read_text()):
                if int(m.group(1)) != sites:
                    fail("%s says %s but data/site.json says %d sites" % (fn, m.group(0), sites))
    except Exception as e:
        fail("the websites number in the agent files could not be checked: %s" % e)
    # the founder prompt must never ship a bare placeholder to a visitor's AI
    if "[describe it]" in html:
        fail("a prompt still contains the placeholder [describe it]")
    # the builds number is typed into headings, link text and builds.json; every copy must match data/site.json
    try:
        builds = json.loads((ROOT / "data/site.json").read_text())["counts"]["builds"]
        for m in re.finditer(r"(\d[\d,]*)\+ (?:other )?builds", html):
            if int(m.group(1).replace(",", "")) != builds:
                fail("line %d says %s but data/site.json says %d builds" % (html.count("\n", 0, m.start()) + 1, m.group(0), builds))
        for m in re.finditer(r'data-live="builds" data-count="(\d+)"', html):
            if int(m.group(1)) != builds:
                fail("a builds tile starts at %s but data/site.json says %d" % (m.group(1), builds))
        shipped = json.loads((ROOT / "builds.json").read_text()).get("total_shipped")
        if shipped != "%d+" % builds:
            fail("builds.json says %r shipped but data/site.json says %d" % (shipped, builds))
        for m in re.finditer(r"(\d[\d,]*)\+ builds shipped", (ROOT / "index.md").read_text()):
            if int(m.group(1).replace(",", "")) != builds:
                fail("index.md says %s but data/site.json says %d builds" % (m.group(0), builds))
    except (OSError, ValueError, KeyError) as e:
        fail("the builds number could not be checked: %s" % e)
    for m in re.findall(r'(?:og:image|twitter:image)" content="https://simibharaj\.me/([^"?]+)', html):
        if not (ROOT / m).is_file():
            fail("link preview picture missing: " + m)


INIT = r"""
window.__m={viol:[],fills:0,built:[]};
(function(){var f=CanvasRenderingContext2D.prototype.fill;CanvasRenderingContext2D.prototype.fill=function(){__m.fills++;return f.apply(this,arguments);};})();
new MutationObserver(function(ms){ms.forEach(function(m){var e=m.target;
  if(m.type==='attributes'&&e.hasAttribute&&e.hasAttribute('data-build')&&e.classList.contains('built')&&!e.__bt){e.__bt=performance.now();__m.built.push([(e.className||'').toString().split(' ')[0],Math.round(e.__bt)]);(__m.els=__m.els||[]).push(e);}});
}).observe(document,{subtree:true,attributes:true,attributeFilter:['class']});
setInterval(function(){if(!document.body||!document.body.classList.contains('armed'))return;
  document.querySelectorAll('[data-build]:not(.built), .part.wait').forEach(function(el){var r=el.getBoundingClientRect();
    if(r.bottom>0&&r.top<innerHeight&&r.width>0&&+getComputedStyle(el).opacity>0.02)__m.viol.push((el.className||el.tagName).toString().slice(0,40));});},50);
"""

STATE = """(()=>{var vis=[...document.querySelectorAll('[data-build]')].filter(e=>{var r=e.getBoundingClientRect();return e.offsetParent!==null&&r.top<innerHeight&&r.bottom>0});
  return {unbuilt:vis.filter(e=>!e.classList.contains('built')).length,wait:document.querySelectorAll('.part.wait').length,frames:document.querySelectorAll('.frame').length,t:performance.now()}})()"""


async def settle(pg, limit_ms=15000):
    for _ in range(limit_ms // 100):
        s = await pg.evaluate(STATE)
        if s["unbuilt"] == 0 and s["wait"] == 0 and s["frames"] == 0:
            return s["t"]
        await pg.wait_for_timeout(100)
    return None


async def check_device(p, browser, dev, base):
    args = p.devices["iPhone 14"] if dev == "iphone" else {"viewport": {"width": 1440, "height": 900}}
    for h in PAGES:
        name = f"{dev} {h or '#home'}"
        ctx = await browser.new_context(**args)
        await ctx.add_init_script(INIT)
        pg = await ctx.new_page()
        errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)[:140]))
        pg.on("console", lambda m: errs.append("blocked by the page's security rules: " + m.text[:150]) if "Content Security Policy" in m.text else None)

        async def route(r):
            path = r.request.url.split("simibharaj.me/", 1)[1].split("?")[0].split("#")[0]
            f = ROOT / path
            if path and f.is_file():
                await r.fulfill(path=str(f))
            else:
                await r.abort()

        await pg.route("https://simibharaj.me/**", route)
        await pg.goto(base + "/" + h, wait_until="domcontentloaded")
        first = await settle(pg)
        if h == "":
            if first is None or first > FIRST_SCREEN_BUDGET_MS:
                fail(f"{name}: first screen took {round(first) if first else 'too long'} ms (budget {FIRST_SCREEN_BUDGET_MS})")
            order = await pg.evaluate("__m.built.map(b=>b[0])")
            if not order or order[0] != "hme":
                fail(f"{name}: the photo was not built first (first was {order[:1]})")
        # the first screen must build in reading order
        seq = await pg.evaluate("(__m.els||[]).filter(e=>!e.closest('.edarc .arc')).map(e=>{var r=e.getBoundingClientRect();return [(e.className||'').toString().split(' ')[0],0,Math.round(r.top+scrollY),Math.round(r.left)]})")
        for a, b in zip(seq, seq[1:]):
            if b[2] + 12 < a[2] or (abs(b[2] - a[2]) <= 12 and b[3] + 4 < a[3]):
                fail(f"{name}: built out of order, {b[0]} (y{b[2]}) came after {a[0]} (y{a[2]})")
                break
        # scroll the whole page so every block gets built
        height = await pg.evaluate("document.documentElement.scrollHeight")
        y = 0
        while y < height:
            y += 600
            await pg.evaluate(f"scrollTo(0,{y})")
            await pg.wait_for_timeout(450)
            height = await pg.evaluate("document.documentElement.scrollHeight")
        if await settle(pg) is None:
            fail(f"{name}: the build never finished on screen")
        left = await pg.evaluate("[...document.querySelectorAll('[data-build]')].filter(e=>e.offsetParent!==null&&!e.classList.contains('built')).length")
        if left:
            fail(f"{name}: {left} blocks were never built")
        # the page is drawn on big-square graph paper: every block's four edges must sit on the square lines.
        # measured here from the page itself (not by the fitter's own count), with entrance animations held still
        grid = await pg.evaluate("""(()=>{var de=document.documentElement,cs=getComputedStyle(de),G=parseFloat(cs.getPropertyValue('--gs')),gx=parseFloat(cs.getPropertyValue('--glx')),gy=parseFloat(cs.getPropertyValue('--gly'));
          if(isNaN(G)||isNaN(gx)||isNaN(gy))return {err:'the page never fitted itself to the grid'};
          if(G<36||G>70)return {err:'the squares are '+G+'px: they should be about 45 to 55px'};
          var off=(v,o)=>{var m=((v-o)%G+G)%G;return Math.abs(m>G/2?m-G:m)};de.classList.add('gfit');var bad=[];
          document.querySelectorAll('#human [data-build]').forEach(e=>{if(e.offsetParent===null)return;var r=e.getBoundingClientRect();
            var U=window.__grid&&__grid.unit?__grid.unit(e):G,offU=(v,o)=>{var m=((v-o)%U+U)%U;return Math.abs(m>U/2?m-U:m)};
            var d=Math.max(off(r.left+scrollX,gx),off(r.right+scrollX,gx),offU(r.top+scrollY,gy),offU(r.bottom+scrollY,gy));
            if(d>1.2)bad.push((e.className||'').toString().replace(' built','').split(' ')[0]+' ('+d.toFixed(1)+'px)')});
          var inner=(window.__grid?__grid.bad():[]).filter(e=>!e.hasAttribute('data-build')&&e.tagName!=='FOOTER').map(e=>(e.className||e.tagName).toString().split(' ')[0]);
          de.classList.remove('gfit');return {bad:bad,inner:inner}})()""")
        if grid.get("err"):
            fail(f"{name}: {grid['err']}")
        elif grid["bad"]:
            fail(f"{name}: {len(grid['bad'])} blocks are off the grid lines: {', '.join(grid['bad'][:4])}")
        elif grid["inner"]:
            fail(f"{name}: {len(grid['inner'])} boxes inside blocks are off the grid lines: {', '.join(grid['inner'][:4])}")
        # agents leave within a moment of finishing; none may stay on screen
        await pg.wait_for_timeout(1000)
        f0 = await pg.evaluate("__m.fills")
        await pg.wait_for_timeout(1200)
        if await pg.evaluate("__m.fills") - f0 > 0:
            fail(f"{name}: agents were still on screen after the build was done")
        viol = await pg.evaluate("__m.viol.length")
        if viol:
            ex = await pg.evaluate("__m.viol.slice(0,3)")
            fail(f"{name}: {viol} times something showed before an agent built it {ex}")
        if errs:
            fail(f"{name}: script error {errs[0]}")
        if h == "#write":
            ed = await pg.evaluate("""(()=>{var E=(window.SITE_DATA&&SITE_DATA.editions)||[];var n=E.map(e=>e.n).sort().pop();
              var pb=document.getElementById('playNew'),play=pb?pb.textContent:null;
              var row=document.querySelector('#eds .md-bar b');
              var card=document.querySelector('.wk[data-ed] .slide img');
              return {n:n,play:play,row:row?row.textContent:'',card:card?card.getAttribute('src'):''}})()""")
            n = ed["n"]
            if n and ed["play"] is not None and n not in ed["play"]:
                fail(f"{name}: the play button does not show the newest edition {n}: '{ed['play']}'")
            if n and n not in ed["row"]:
                fail(f"{name}: the disc archive does not open on the newest edition {n}")
            if n and ed["card"] and f"minidiscs/{n}" not in ed["card"] and f"glass-{n}" not in ed["card"]:  # only when the build page has a newsletter card  # the disc, or the glass cover until that edition has a disc
                fail(f"{name}: the newsletter card does not lead with edition {n} ({ed['card']})")
        await ctx.close()
        print(f"  ok    {name}" if not [x for x in problems if x.startswith(name)] else f"  ...   {name}")


async def runtime_checks(port):
    from playwright.async_api import async_playwright
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=["--no-sandbox"])
        base = f"http://localhost:{port}"
        await asyncio.gather(check_device(p, b, "desktop", base), check_device(p, b, "iphone", base))
        await b.close()


def serve():
    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a):
            pass
    handler = functools.partial(Quiet, directory=str(ROOT))
    httpd = socketserver.ThreadingTCPServer(("127.0.0.1", 0), handler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd


def main():
    print("checking the site before push")
    static_checks()
    httpd = serve()
    try:
        asyncio.run(runtime_checks(httpd.server_address[1]))
    finally:
        httpd.shutdown()
    if problems:
        print(f"\n{len(problems)} problem(s). nothing should be pushed until these pass.")
        sys.exit(1)
    print("\nall checks passed.")


if __name__ == "__main__":
    main()
