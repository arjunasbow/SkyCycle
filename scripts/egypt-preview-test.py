"""Verify dist over a preview origin and ride for five real minutes in a fresh Edge profile.

Usage: python scripts/egypt-preview-test.py https://<version-host>/skycycle/
Use --smoke for a short local Vite preview check. No app injection or browser storage import.
"""
import argparse
import hashlib
import json
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright, expect


def verify_files(context, base):
    assets = {}
    dist = Path("dist")
    for path in sorted(dist.rglob("*")):
        if not path.is_file():
            continue
        name = path.relative_to(dist).as_posix()
        url = base if name == "index.html" else base + name
        response = context.request.get(url)
        assert response.status == 200 and response.url == url, (response.status, url)
        data = response.body()
        assert path.read_bytes() == data, f"Unexpected response body at {url}"
        media = response.headers["content-type"].split(";")[0]
        types = {".js": ("text/javascript", "application/javascript"),
                 ".css": ("text/css",), ".html": ("text/html",),
                 ".webp": ("image/webp",), ".json": ("application/json",)}
        if path.suffix in types:
            assert media in types[path.suffix], (media, name)
        assets[name] = dict(bytes=len(data), type=media, sha256=hashlib.sha256(data).hexdigest())
        response.dispose()
    print(f"{len(assets)} files matched dist", flush=True)
    return assets


def simulate(page, url, output, smoke, quality):
    failures, loaded = [], []
    page.on("pageerror", lambda e: failures.append(str(e)))
    page.on("console", lambda m: failures.append((m.text, m.location)) if m.type == "error" else None)
    page.on("response", lambda r: (failures if r.status >= 400 else loaded).append(r.url))
    page.on("requestfailed", lambda r: failures.append(r.url))
    page.goto(url)
    assert page.evaluate("window.isSecureContext")
    click = lambda name: page.get_by_role("button", name=name, exact=True).click()
    expect(page.get_by_label("Simulated watts")).to_have_value("45")
    click("Flight simulator")
    page.get_by_label("World", exact=True).select_option("egypt")
    click("Settings")
    settings = page.get_by_role("region", name="Flight settings")
    build = json.loads(Path("dist/build-info.json").read_text())
    expect(settings).to_contain_text("Akhetaten · " + build["commit"])
    expect(page.get_by_label("Egypt detail")).to_have_value("medium")
    page.get_by_label("Egypt detail").select_option(quality)
    page.get_by_label("Comfortable power", exact=True).fill("40")
    stats = page.get_by_label("Frame stats")
    expect(stats).not_to_be_checked()
    stats.check()
    click("Close settings")
    assert not any(u.endswith(".webp") for u in loaded)
    click("Full screen")
    click("Play")
    canvas = page.locator(".scene-host canvas")
    expect(canvas).to_be_visible(timeout=30000)
    assert sum(u.endswith(".webp") for u in loaded) == 2, loaded
    graphics = canvas.evaluate("""c => {
        const gl = c.getContext('webgl2');
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        return {width:c.width,height:c.height,renderer:ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):'unknown'};
    }""")
    print(build["commit"], graphics, flush=True)
    if smoke:
        page.wait_for_timeout(2700)
        click("Pause")
        click("Resume")
        page.wait_for_timeout(1800)
        click("Pause")
    else:
        expect(page.get_by_text("Ride complete", exact=True)).to_be_visible(timeout=375000)
        expect(page.locator(".ride-menu")).to_contain_text("9/9 columns · 1400 points · 05:00")
        page.wait_for_timeout(2000)
        page.screenshot(path=output / "end.png")
    click("Settings")
    summary = settings.locator("p.muted").filter(has_text="fps").first.inner_text()
    print(summary, flush=True)
    page.screenshot(path=output / "stats.png")
    assert not failures, failures
    return dict(graphics=graphics, build=build, frames=summary, resources=loaded, failures=failures)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("url")
    parser.add_argument("--smoke", action="store_true")
    parser.add_argument("--quality", choices=["low", "medium", "high"], default="medium")
    args = parser.parse_args()
    base = args.url.rstrip("/") + "/"
    dest = urlparse(base)
    assert dest.scheme == "https" or dest.hostname in ("localhost", "127.0.0.1")
    out = Path(".local/akhetaten") / ("smoke" if args.smoke else "sustained")
    out.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="msedge")
        page = browser.new_page(viewport={"width":844,"height":390}, device_scale_factor=3,
                                has_touch=True, is_mobile=True)
        try:
            assets = verify_files(page.context, base)
            (out / "assets.json").write_text(json.dumps(assets, indent=2))
            result = simulate(page, base, out, args.smoke, args.quality)
            (out / "report.json").write_text(json.dumps(result, indent=2))
        except Exception:
            page.screenshot(path=out / "failure.png")
            raise
        finally:
            browser.close()
