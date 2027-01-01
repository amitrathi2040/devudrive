"""Build public/street-names.json: Telugu and Hindi names for Kachiguda streets, each with its source (#220).

python3 tools/street_names.py            # fetch OSM + Wikidata, write the JSON
python3 tools/street_names.py --cache D  # reuse/store raw responses in directory D

Sources, in priority order:
1. "osm": a name:te / name:hi tag on a highway in Hyderabad with exactly the same English name.
2. "transliteration": composed word by word only from attested parts. Localities come from OSM place
   nodes (name:te / name:hi) or their linked Wikidata labels (CC0); generic words (Road, Main, ...) use the
   rendering OSM mappers already use in Hyderabad (Telugu) or Delhi (Hindi); see the README for examples. If any word is not covered, the
   street stays in English. These are estimates and the game marks them; they are not official names.
"""
import json, re, sys, time
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parent.parent
AGENT = {'User-Agent': 'DevuDrive/1.0 (github.com/amitrathi2040/devudrive)'}
HYDERABAD = '17.30,78.38,17.50,78.60'
LOCALITY = {'suburb', 'neighbourhood', 'quarter', 'locality'}

# Generic words with the rendering used in OSM names (examples in docs/review/street-names/README.md).
GLOSSARY = {
    'te': {'road': 'రోడ్డు', 'main': 'మెయిన్', 'street no': 'స్ట్రీట్ నెంబర్', 'road no': 'రోడ్డు నెంబర్', 'market': 'మార్కెట్',
           'nagar': 'నగర్', 'flyover': 'ఫ్లైఓవర్', 'bazar': 'బజార్', 'station': 'స్టేషన్'},
    'hi': {'road': 'रोड', 'main': 'मेन', 'street no': 'गली नं.', 'lane': 'लेन', 'cross': 'क्रॉस', 'market': 'मार्केट',
           'nagar': 'नगर', 'flyover': 'फ्लाईओवर', 'bazar': 'बाज़ार', 'station': 'स्टेशन'},
}
# Spellings of the same locality that appear side by side in OSM names around Kachiguda.
VARIANTS = {'kachiguda': 'kacheguda', 'narayanaguda': 'narayanguda', 'barkhatpura': 'barkatpura', 'barkathpura': 'barkatpura',
            'basheerbagh': 'basheer bagh', 'himayath nagar': 'himayat nagar', 'nampalli': 'nampally', 'chikkadapally': 'chikkadpally'}


def key(s):
    return re.sub(r'\s+', ' ', s or '').strip()


def fetch(url, cache, name, data=None):
    path = cache and Path(cache) / name
    if path and path.exists():
        return json.loads(path.read_text())
    for attempt in range(4):
        try:
            with urlopen(Request(url, data=data, headers=AGENT), timeout=180) as response:
                result = json.load(response)
            break
        except Exception:
            if attempt == 3:
                raise
            time.sleep(10 * (attempt + 1))
    if path:
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(json.dumps(result, ensure_ascii=False))
    return result


def overpass(query, cache, name):
    return fetch('https://overpass-api.de/api/interpreter', cache, name, urlencode({'data': query}).encode())['elements']


def clean_label(text):
    # Wikidata labels sometimes add ", Hyderabad" to disambiguate.
    return key(text.split(',')[0]) if text else ''


def localities(places, wikidata):
    found = {}
    for p in places:
        t = p['tags']
        if t.get('place') not in LOCALITY:
            continue
        item = wikidata.get(t.get('wikidata', ''), {})
        labels, aliases = item.get('labels', {}), item.get('aliases', {}).get('en', [])
        names = {key(t['name']).lower(), key(t.get('name:en')).lower(), key(labels.get('en', {}).get('value')).lower()}
        names |= {key(a['value']).lower() for a in aliases}
        for lang in ('te', 'hi'):
            osm = key(t.get('name:' + lang))
            wd = clean_label(labels.get(lang, {}).get('value'))
            value, source = (osm, f"osm node/{p['id']} name:{lang}") if osm else (wd, f"wikidata {t['wikidata']} {lang} label") if wd else ('', '')
            if not value:
                continue
            for n in names - {''}:
                found.setdefault(n, {}).setdefault(lang, (value, source))
    return found


def transliterate(name, lang, places):
    words, parts, sources, i = key(name).lower().replace('.', ' ').split(), [], [], 0
    words = [w for w in words if w != '-']
    while i < len(words):
        for size in (3, 2, 1):
            phrase = ' '.join(words[i:i + size])
            phrase = VARIANTS.get(phrase, phrase)
            if phrase in places and lang in places[phrase]:
                value, source = places[phrase][lang]
                parts.append(value); sources.append(source); i += size; break
            if phrase in GLOSSARY[lang]:
                parts.append(GLOSSARY[lang][phrase]); i += size; break
            if size == 1 and re.fullmatch(r'\d+[a-z]?', phrase):
                parts.append(phrase); i += 1; break
        else:
            return None
    return ' '.join(parts), sources


def build(cache=None):
    extract = json.loads((ROOT / 'public/kachiguda.json').read_text())
    names = sorted({key(r[2]) for r in extract['roads'] if r[2]})
    roads = overpass(f'[out:json][timeout:160];(way[highway][name]["name:te"]({HYDERABAD});way[highway][name]["name:hi"]({HYDERABAD}););out tags;', cache, 'hyderabad-roads.json')
    places = overpass(f'[out:json][timeout:160];nwr[place][name]({HYDERABAD});out tags;', cache, 'hyderabad-places.json')
    ids = sorted({p['tags']['wikidata'] for p in places if 'wikidata' in p['tags'] and p['tags'].get('place') in LOCALITY})
    wikidata = {}
    for i in range(0, len(ids), 50):
        url = 'https://www.wikidata.org/w/api.php?' + urlencode({'action': 'wbgetentities', 'format': 'json', 'props': 'labels|aliases',
                                                                  'languages': 'en|te|hi', 'ids': '|'.join(ids[i:i + 50])})
        wikidata.update(fetch(url, cache, f'wikidata-{i}.json')['entities'])

    mapped = {}
    for way in roads:
        for lang in ('te', 'hi'):
            value = key(way['tags'].get('name:' + lang))
            if value:
                mapped.setdefault(key(way['tags']['name']), {}).setdefault(lang, {}).setdefault(value, []).append(way['id'])
    lexicon = localities(places, wikidata)
    streets, counts = {}, {lang: {'osm': 0, 'transliteration': 0} for lang in ('te', 'hi')}
    for name in names:
        entry = {}
        for lang in ('te', 'hi'):
            options = mapped.get(name, {}).get(lang, {})
            if len(options) == 1:
                value, ways = next(iter(options.items()))
                entry[lang] = {'text': value, 'source': 'osm', 'ref': [f'way/{w}' for w in sorted(ways)[:3]]}
            elif not options and (guess := transliterate(name, lang, lexicon)):
                entry[lang] = {'text': guess[0], 'source': 'transliteration', 'ref': sorted(set(guess[1]))}
            if lang in entry:
                counts[lang][entry[lang]['source']] += 1
        if entry:
            streets[name] = entry
    return {'source': 'OpenStreetMap contributors (ODbL) and Wikidata (CC0); transliterations are estimates, not official names',
            'extract': extract['timestamp'], 'streets': len(names), 'counts': counts, 'names': streets}


if __name__ == '__main__':
    cache = sys.argv[sys.argv.index('--cache') + 1] if '--cache' in sys.argv else None
    result = build(cache)
    (ROOT / 'public/street-names.json').write_text(json.dumps(result, ensure_ascii=False, indent=0, sort_keys=True) + '\n')
    print(json.dumps({'streets': result['streets'], **result['counts']}, ensure_ascii=False))
