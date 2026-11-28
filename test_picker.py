"""Isolated browser regression test using the bundled ModelSelect/MenuGroup markup."""
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

CLIENT = Path(__file__).with_name('client.js')
rows = ''.join(f'''<section role="group" data-menu-group><span data-menu-group-start></span>
<div data-menu-group-heading>{p}</div><button id="picker-model-{i}" role="menuitemradio" aria-checked="{str(i==1).lower()}"><span data-provider-id="{p}" data-model-id="shared">shared</span></button></section>''' for i,p in enumerate(['A','B','C']))
html = '<body><div id="picker-menu" role="group"><input role="searchbox" aria-controls="picker-models"><div id="picker-models" role="menu">'+rows+'</div></div></body>'

def test_picker():
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel='msedge', headless=True)
        page = browser.new_page()
        page.set_default_timeout(2000)
        page.route('http://picker.test/**', lambda r: r.fulfill(content_type='text/html', body=html))
        page.goto('http://picker.test/')
        def start():
            page.evaluate('window.__ModuleLoader__ = {load(m){ m.factory().apply({effect(fn){window.dispose = fn()}}) }}')
            if CLIENT.exists(): page.add_script_tag(path=str(CLIENT))
        start()
        def states(expected):
            for i, state in enumerate(expected):
                row = page.locator(f'#picker-model-{i}')
                (expect(row).to_be_visible if state else expect(row).to_be_hidden)()
        headings = page.locator('[data-menu-group-heading]')
        states([False,True,False])
        headings.nth(0).click(); states([True,True,False])
        headings.nth(1).press('Space'); states([True,False,False])
        page.reload(); start(); states([True,False,False])
        page.get_by_role('searchbox').fill('shared'); states([True,True,True])
        page.get_by_role('searchbox').fill(''); states([True,False,False])
        headings.nth(0).click(); states([False,False,False])
        page.reload(); start(); states([False,False,False])
        page.evaluate('window.dispose()'); states([True,True,True])
        browser.close()

if __name__ == '__main__':
    test_picker()
    print('PASS: initial active group, independent pointer/keyboard toggles, persistence, search, all closed and disposal')
