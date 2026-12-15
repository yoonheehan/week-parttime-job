"""Run against a live local development server using Python Playwright and Chrome."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

base = os.getenv("HARUKOK_TEST_URL", "http://localhost:5173").rstrip("/") + "/"
out = Path(".work")
out.mkdir(exist_ok=True)
with sync_playwright() as p:
    chrome = p.chromium.launch(channel="chrome", headless=True)
    page = chrome.new_page(locale="ko-KR", viewport={"width":1440, "height":1010})
    errors, requests = [], []
    page.set_default_timeout(5000)
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda m: errors.append(m.text[:240]) if m.type == "error" else None)
    def guard(route):
        req = route.request
        if req.method != "GET" or not req.url.startswith(base):
            requests.append(req.method)
            route.abort()
        else:
            route.continue_()
    page.route("**/*", guard)
    page.goto(base,wait_until="networkidle",timeout=56000)
    L = page.locator
    page.screenshot(path=out/"desktop.png")
    print(L("body").inner_text()[:330], errors, flush=True)
    for width in [1100,970,901,821,746,685,570,420,390,365,320]:
        page.set_viewport_size({"width":width,"height":850})
        if width in [390,320,901]: page.screenshot(path=out/f"mobile-{width}.png")
        assert page.evaluate("document.body.scrollWidth<=innerWidth"),width
    page.set_viewport_size({"width":1440,"height":1010})
    L(".coverage").click()
    expect(L("dialog")).to_contain_text("알바천국")
    page.screenshot(path=out/"status.png")
    page.keyboard.press("Escape")
    L(".criteria").click()
    expect(L("dialog")).to_contain_text("19세")
    page.keyboard.press("Escape")
    expect(L("nav button")).to_have_count(2)
    expect(L("body")).not_to_contain_text("지원서 초안")
    expect(L("textarea")).to_have_count(0)
    if L(".job").count():
        title = L(".job-title").first.inner_text()
        L(".save").first.click()
        L("nav button").nth(1).click()
        expect(L(".job")).to_have_count(1)
        L(".job-title").first.click()
        page.screenshot(path=out/"detail.png")
        expect(L("dialog a")).to_have_attribute("target","_blank")
        expect(L("dialog .actions > *")).to_have_count(1)
        expect(L("dialog .actions a")).to_contain_text("원문 보기")
        expect(L("dialog .detail-title")).to_have_text(title)
        page.keyboard.press("Escape")
        page.reload(wait_until="networkidle",timeout=55000)
        L("nav button").nth(1).click()
        expect(L(".job-title")).to_have_text(title)
        L("nav button").first.click()
        L("select[aria-label='공고 정렬']").select_option("pay")
        L(".pill").nth(2).click()
        assert all("알바천국" in s for s in L(".tail").all_text_contents())
        L(".pill").first.click()
        L("input[type=search]").fill("일치하지 않는 검색어 6372")
        expect(L(".empty")).to_be_visible()
        L(".empty button").click()
        page.set_viewport_size({"width":390,"height":844})
        L(".filter-btn").click()
        L("dialog .areas label").filter(has_text="강남구").click()
        L("dialog .actions button").click()
        assert all("강남구" in s for s in L(".eyeline").all_text_contents())
        page.screenshot(path=out/"filtered.png")
        L(".selected button").first.click()
        expect(L(".deadline").first).to_be_visible()
        L(".job-title").first.click()
        expect(L("dialog .actions a")).to_contain_text("원문 보기")
        page.screenshot(path=out/"mobile-detail.png")
        assert L("dialog").evaluate("d=>d.scrollWidth<=d.clientWidth+1")
    chrome.close()
    assert not errors, errors
    assert not requests, requests
    print("PASS responsive, filters, saved jobs, persistence, original links and no submission")
