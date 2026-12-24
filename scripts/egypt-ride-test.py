"""Exercise the actual SkyCycle UI, simulator and WebGL canvas on local Vite.

Run npm run dev -- --port 5189 --strictPort, then python scripts/egypt-ride-test.py
with Playwright (>=1.48) and Edge installed. Each test has empty, disposable
browser storage. This is a fixed-step regression check, not an FPS benchmark.
"""
import argparse
import json
import math
import re
from pathlib import Path

from playwright.sync_api import expect, sync_playwright


OUTPUT = Path(__file__).resolve().parents[1] / ".local/akhetaten/rides"


def accelerate(route):
    # Only the response in this browser changes. The app still executes all
    # 60 Hz simulation, scoring, telemetry and recorder steps in their order.
    response = route.fetch()
    body = response.text()
    marker = "accumulator += dt;"
    assert body.count(marker) == 1, "The Vite simulation loop has changed"
    route.fulfill(response=response, body=body.replace(
        marker, "accumulator += window.rideSteps.shift() ?? 0;"))


def advance(page, seconds):
    # Limit batches to four seconds, with a rendered frame between batches.
    batches = math.ceil(seconds / 4)
    page.evaluate("chunks => window.rideSteps.push(...chunks)", [seconds / batches] * batches)
    page.wait_for_function("() => !window.rideSteps.length")


def diary(page):
    return page.evaluate("JSON.parse(localStorage.getItem('skycycle.rides.v1'))?.rides ?? []")


def trial(page, label, quality, watts, reduced, diagnostics):
    errors = []
    prefix = OUTPUT / label
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    page.on("response", lambda r: errors.append(f"{r.status} {r.url}") if r.status >= 400 else None)
    page.set_default_timeout(30_000)
    page.route_web_socket("**/*", lambda _socket: None)  # Keep Vite reloads out of a running trial.
    page.route("**/src/game/Game.tsx*", accelerate)
    page.add_init_script("window.rideSteps = []")
    page.goto(URL)

    def click(name):
        page.get_by_role("button", name=name, exact=True).click()

    def capture(name):
        page.screenshot(path=f"{prefix}-{name}.png", full_page=True)

    challenge = label != "explore"
    above = challenge and watts < 45
    below = challenge and watts > 45
    score = 0 if below or not challenge else 1400 if above else 900
    percent = f"{4500 / watts:g}%"
    expect(page.get_by_label("Simulated watts")).to_have_value("45")
    expect(page.get_by_label("Simulated cadence")).to_have_value("80")
    click("Flight simulator")
    page.get_by_label("World", exact=True).select_option("egypt")
    if not challenge:
        page.get_by_role("button", name=re.compile(r"^Explore")).click()
    settings = page.get_by_role("region", name="Flight settings")
    detail = page.get_by_label("Egypt detail")
    stats = page.get_by_label("Frame stats")
    click("Settings")
    expect(settings).to_contain_text("Akhetaten ·")
    expect(stats).not_to_be_checked()
    expect(settings).not_to_contain_text("fps")
    detail.select_option(quality)
    page.get_by_label("Reduced effects").set_checked(reduced)
    page.get_by_label("Comfortable power", exact=True).fill(str(watts))
    expect(settings.locator(".power-buttons strong")).to_have_text(f"{watts} W")
    if diagnostics:
        stats.check()
        expect(settings).to_contain_text("Waiting for frames")
    click("Close settings")
    expect(page.locator(".flight-bottom")).to_contain_text("80 RPM · 45 W")
    hud = page.locator(".flight-hud")
    clock = hud.locator("strong").last
    guide = page.locator(".ride-place")
    canvas = page.locator(".scene-host canvas")
    menu = page.locator(".ride-menu")

    def launch(button):
        click(button)
        expect(canvas).to_have_count(1, timeout=30_000)
        expect(clock).to_have_text("05:00")
        expect(guide).to_have_text("The Nile")
        expect(hud.locator("strong")).to_have_count(3 if challenge else 1)
        if challenge:
            expect(hud.locator("strong").nth(1)).to_have_text("0")
        assert canvas.evaluate("c => !!c.getContext('webgl2') && c.width > 0 && c.height > 0")

    launch("Play")
    if above:
        # Reset mid-ride, checking that the partial record survives and that
        # the previous renderer and score don't leak into the following ride.
        advance(page, 62)
        expect(hud.locator("strong").nth(1)).to_have_text("200")
        click("Settings")
        expect(detail).to_be_disabled()
        click("Reset ride")
        expect(canvas).to_have_count(0)
        partial = diary(page)
        assert len(partial) == 1 and partial[0]["status"] == "saved" and partial[0]["score"] == 200
        click("Settings")
        expect(detail).to_be_enabled()
        expect(detail).to_have_value(quality)
        click("Close settings")
        launch("Play")

    elapsed = 0
    for t, title in [(31, "The Nile"), (61, "The Procession"), (91, "The Procession"),
                     (121, "The Old Gods"), (151, "The Old Gods"),
                     (181, "The Horizon"), (211, "The Horizon"), (241, "The Aten"), (271, "The Aten"),
                     (287, "The Aten"), (289, "The Aten")]:
        # Stop just past boundaries so the display's whole-second rounding is deterministic.
        advance(page, t + .25 - elapsed)
        elapsed = t + .25
        left = math.floor(300 - elapsed)
        expect(clock).to_have_text(f"{left // 60:02d}:{left % 60:02d}")
        if challenge:
            expected = 0 if below else min(t // 30, 9) * 100 + (500 if above and t >= 288 else 0)
            expect(hud.locator("strong").nth(1)).to_have_text(str(expected))
            expect(hud.locator("strong").first).to_have_text(percent)
            if t <= 271:
                marker = page.locator(".egypt-points")
                expect(marker).to_contain_text(f"Pair {t // 30}/9")
                expect(marker).to_contain_text("Below goal" if below else "Cleared!")
        else:
            expect(page.locator(".egypt-points")).to_have_count(0)
        if t < 270 or not challenge:
            expect(guide).to_have_text(title)
        if t == 121:
            click("Pause")
            expect(menu).to_contain_text("Ride paused")
            before = diary(page)
            assert before[0]["status"] == "autosaved" and abs(before[0]["seconds"] - elapsed) < .02
            frozen = page.evaluate("""async () => {
                window.rideSteps.push(1);
                for (let i=0; i<5; i++) await new Promise(requestAnimationFrame);
                return window.rideSteps.pop();
            }""")
            assert frozen == 1 and before == diary(page)
            click("Resume")
            expect(clock).to_have_text("02:58")
        if t == 287 or above and t in (31, 61, 121, 181, 241):
            capture(str(t))

    def verify_finish(count):
        expect(menu).to_contain_text("Ride complete", timeout=45_000)
        expect(menu).to_contain_text("05:00")
        expect(menu).to_contain_text("The outer court" if below else "Above Akhetaten" if above else "The Aten")
        if challenge:
            expect(menu).to_contain_text(f"{percent} of goal · {0 if below else 9}/9 columns · {score} points")
        else:
            expect(menu).not_to_contain_text("points")
        records = [r for r in diary(page) if r["status"] == "completed"]
        assert len(records) == count and len({r["id"] for r in records}) == count
        for r in records:
            assert r["world"] == "egypt" and r["simulated"] and r["mode"] == ("arcade" if challenge else "scenic")
            assert r["score"] == score and bool(r.get("egyptChallenge")) == challenge
            assert abs(r["seconds"] - 300) < .02 and abs(r["activeSeconds"] - 300) < .02
            assert abs(r["wattSeconds"] / r["seconds"] - 45) < .001 and r["maxCadence"] == 80
            expected_distance = 3 * (270 + 7 * (1 - math.exp(-30 / 7))) if below else 900
            assert abs(r["metres"] - expected_distance) < .01
        return menu.inner_text()

    earned = challenge and not below
    expect(page.locator(".reception")).to_have_count(int(earned))
    advance(page, 291 - elapsed)
    capture("loop")
    if earned:
        expect(page.locator(".hit-feedback.stars")).to_have_count(0)
        click("Pause")
        expect(menu).to_contain_text("Ride paused")
        click("Resume")
        expect(clock).to_have_text(re.compile("00:0[89]"))
    advance(page, 10)
    if earned:
        # The timed ride is saved before the sky settles and the menu returns.
        assert diary(page)[0]["status"] == "completed"
        expect(menu).to_have_count(0)
    result = verify_finish(1)
    page.locator(".ride-menu").evaluate("el => Promise.all(el.getAnimations().map(a=>a.finished))")
    capture("finished")
    click("Settings")
    expect(detail).to_have_value(quality)
    assert page.get_by_label("Reduced effects").is_checked() == reduced
    if diagnostics:
        expect(settings).to_contain_text(re.compile(r"fps over .* over 34 ms .* over 50 ms .* peak"))
        capture("diagnostics")
        stats.uncheck()
    expect(settings).not_to_contain_text("fps")
    click("Close settings")
    if above:
        launch("Ride again")
        click("Full screen")
        expect(page.locator(".flight-workspace")).to_have_class(re.compile("immersive"))
        advance(page, 287)
        expect(clock).to_have_text(re.compile("00:1[23]"))
        capture("immersive")
        advance(page, 14)
        verify_finish(2)
        page.locator(".river-summary").evaluate("el => Promise.all(el.getAnimations().map(a=>a.finished))")
        capture("river")
        click("Exit full screen")
    assert not errors, errors
    return {"result": result, "quality": quality, "reduced": reduced, "goal": watts,
            "diagnostics": diagnostics, "diary": diary(page), "errors": errors}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--port", type=int, default=5189)
    URL = f"http://127.0.0.1:{parser.parse_args().port}/"
    OUTPUT.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="msedge", args=["--enable-unsafe-swiftshader"])
        for case in [("below", "low", 50, True, False), ("at", "medium", 45, False, True),
                     ("above", "high", 40, False, True), ("explore", "low", 50, True, False)]:
            page = browser.new_page(viewport={"width": 844, "height": 390})
            try:
                report = trial(page, *case)
                (OUTPUT / f"{case[0]}.json").write_text(json.dumps(report, indent=2), encoding="utf-8")
                print(case[0], report["result"].replace("\n", " "), flush=True)
            except Exception:
                page.screenshot(path=OUTPUT / f"{case[0]}-failed.png", full_page=True)
                raise
            finally:
                page.close()
        browser.close()
