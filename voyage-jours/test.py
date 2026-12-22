"""Test dans Chromium, services externes simulés (aucun appel réseau)."""
import datetime, json, pathlib
from urllib.parse import parse_qs, urlparse
from playwright.sync_api import sync_playwright

PAGE = (pathlib.Path(__file__).parent / 'index.html').resolve().as_uri()
START = datetime.date.today() + datetime.timedelta(days=2)

def pos(i):
    return 38.71 + i % 3 * .004, -9.14 + i * .002

def entity(i):
    lat, lon = pos(i)
    claims = {'P625': [{'mainsnak': {'datavalue': {'value': {'latitude': lat, 'longitude': lon}}}}],
              'P856': [{'mainsnak': {'datavalue': {'value': f'https://exemple.test/{i}'}}}]}
    if i == 30:
        claims['P576'] = [{}]  # lieu disparu : à écarter
    return {'labels': {'fr': {'value': f'Lieu {i}'}}, 'sitelinks': dict.fromkeys(map(str, range(100 - i))), 'claims': claims}

def fake(route):
    u = route.request.url
    if u.startswith('file:'):
        return route.continue_()
    if 'nominatim' in u:
        d = [{'lat': '38.71', 'lon': '-9.14'}]
    elif 'overpass' in u:
        d = {'elements': [{'id': 900 + i, 'lat': pos(i)[0] + .0005, 'lon': pos(i)[1], 'tags': {'name': f'Resto {i}'}} for i in range(1, 31)]}
    elif 'list=search' in u:
        n = next(i for i, q in enumerate(['Q207694', 'Q23413', 'Q40080', 'Q133056']) if q in u)
        d = {'query': {'search': [{'title': f'Q{i}'} for i in range(1, 31) if i % 4 == n]}}
    elif 'wbgetentities' in u:
        ids = parse_qs(urlparse(u).query)['ids'][0].split('|')
        d = {'entities': {q: entity(int(q[1:])) for q in ids}}
    elif 'open-meteo' in u:
        days = [str(datetime.date.today() + datetime.timedelta(days=i)) for i in range(16)]
        d = {'daily': {'time': days, 'precipitation_sum': [12 if x == str(START) else 0 for x in days]}}
    else:
        return route.abort()
    route.fulfill(json=d, headers={'Access-Control-Allow-Origin': '*'})

with sync_playwright() as p:
    browser = p.chromium.launch()
    page = browser.new_page(viewport={'width': 390, 'height': 840})
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.route('**/*', fake)
    page.goto(PAGE)
    page.fill('#start', str(START)); page.dispatch_event('#start', 'change')
    page.fill('#dest', 'Lisbonne')
    page.click('#auto')
    page.wait_for_selector('.step')
    page.reload()
    trip = json.loads(page.evaluate("localStorage.getItem('voyage-jours')"))['trips'][0]
    assert trip['name'] == 'Lisbonne' and len(trip['days']) == 3
    titles = [s['title'] for d in trip['days'] for s in d]
    assert len(titles) == len(set(titles)), 'doublons'
    assert 'Lieu 30' not in titles
    for day in trip['days']:
        times = [s['time'] for s in day]
        assert times == sorted(times) and times[-1] <= '19:00'
        assert sum(s['title'].startswith('🍽️') for s in day) == 1
    # « Voir des idées » puis ajout manuel à un jour
    page.click('#search')
    page.wait_for_selector('.idea')
    name = page.locator('.idea div div').first.inner_text()
    page.locator('.idea select').first.select_option('1')
    assert name in page.locator('.day').nth(1).inner_text()
    assert page.evaluate('document.body.scrollWidth') <= 390
    page.screenshot(path='/tmp/v.png')
    # Liens : destination, visite (site officiel), restaurant
    assert page.locator('#prep a').count() >= 20
    assert page.locator('.step').first.locator('a', has_text='Site officiel').count() == 1
    assert page.locator('.step', has_text='🍽️').first.locator('a', has_text='Guide Michelin').count() == 1
    page.locator('.step summary').first.click()
    assert page.evaluate('document.body.scrollWidth') <= 390
    page.locator('.day').first.screenshot(path='/tmp/v.png')
    # Restaurants indisponibles : la ligne « Repas » reste
    page.route('**/*overpass*/**', lambda r: r.abort())
    page.fill('#dest', 'Sintra'); page.fill('#nb', '4'); page.click('#auto')
    page.wait_for_selector('text=🍽️ Repas')
    # Service en panne : message, programme conservé
    page.unroute('**/*'); page.route('https://**', lambda r: r.abort())
    page.fill('#dest', 'Porto'); page.click('#search')
    page.wait_for_selector('text=La recherche a échoué')
    assert not errors, errors
    for d in trip['days']:
        print([(s['time'], s['title']) for s in d])
    browser.close()
print('OK')
