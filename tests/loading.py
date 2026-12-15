"""Exercise pending, refresh and error states on a newly started local preview."""
from pathlib import Path
import os
import re
from playwright.sync_api import sync_playwright, expect

base = os.getenv('HARUKOK_TEST_URL', 'http://localhost:4173').rstrip('/')
out = Path('.work')
out.mkdir(exist_ok=True)
job = {
    'id': 'loading-test', 'site': '알바몬', 'title': '로딩 테스트 공고', 'agency': '테스트',
    'dayType': 'sat', 'weekday': '토', 'role': 'guide', 'district': '강남구', 'address': '서울 강남구',
    'startDate': '2099-01-03', 'start': '09:00', 'finish': '11:00', 'minutes': 120,
    'unit': '일급', 'amount': 24000, 'deadline': '상시모집', 'cutoff': '2099-01-03T09:00',
}
result = {'dates': [job['startDate']], 'jobs': [job],
          'reports': [{'time': '2099-01-01T12:00', 'read': 1, 'site': '알바몬'}]}

with sync_playwright() as pw:
    browser = pw.chromium.launch(channel='chrome', headless=True)
    page = browser.new_page(viewport={'width': 1440, 'height': 1000}, locale='ko-KR')
    errors, pending = [], []
    page.on('pageerror', lambda err: errors.append(str(err)))
    page.route(base + '/api/jobs', lambda route: pending.append(route))
    page.goto(base + '/', wait_until='domcontentloaded')
    loc = page.locator
    expect(loc('.loading-note')).to_be_visible()
    expect(loc('.cards')).to_have_attribute('aria-busy', 'true')
    expect(loc('.skeleton')).to_have_count(3)
    expect(loc('.empty, .job')).to_have_count(0)
    expect(loc('.list-head')).not_to_contain_text('0건')
    expect(loc('.loading-note span')).to_have_text(re.compile(r'[1-9]\d*초'))
    page.screenshot(path=out/'loading-desktop.png')
    for width in (390, 320):
        page.set_viewport_size({'width': width, 'height': 844})
        assert page.evaluate('document.body.scrollWidth <= innerWidth')
        page.screenshot(path=out/f'loading-{width}.png')
    page.emulate_media(reduced_motion='reduce')
    assert loc('.skeleton').first.evaluate("el => getComputedStyle(el,'::before').animationName") == 'none'
    loc('.filter-btn').click()
    loc('dialog .areas label').filter(has_text='강남구').click()
    loc('dialog .actions button').click()
    pending.pop(0).fulfill(json=result)
    expect(loc('.job-title')).to_have_text(job['title'])
    expect(loc('.selected')).to_contain_text('강남구')
    expect(loc('.loading-note, .skeleton')).to_have_count(0)
    loc('.refresh').click()
    expect(loc('.loading-note')).to_contain_text('새 공고')
    expect(loc('.job-title')).to_have_text(job['title'])
    expect(loc('.refresh')).to_be_disabled()
    pending.pop(0).fulfill(status=503, body='offline')
    expect(loc('.retry')).to_be_visible()
    expect(loc('.job-title')).to_have_text(job['title'])
    loc('.retry').click()
    expect(loc('.loading-note')).to_be_visible()
    pending.pop(0).fulfill(json={**result, 'jobs': []})
    expect(loc('.cards')).to_have_attribute('aria-busy', 'false')
    expect(loc('.empty')).to_be_visible()
    expect(loc('.list-head')).to_contain_text('0건')
    expect(loc('.retry, .loading-note')).to_have_count(0)
    assert not errors, errors
    browser.close()
    print('PASS cold load, mobile, elapsed time, filters, refresh, retry, empty result')
