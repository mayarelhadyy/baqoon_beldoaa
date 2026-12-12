"""Vendor original Mushaf scans without re-encoding or rewriting Quran text.

The source is the King Saud University Electronic Quran project. This utility
is for preparation only; the delivered app makes no third-party requests.
"""
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path
from urllib.request import Request, urlopen
import hashlib
import json
import time
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
PAGES = ROOT / 'public' / 'mushaf'
PAGES.mkdir(parents=True, exist_ok=True)

def download(page):
    path = PAGES / f'{page:03}.png'
    url = f'https://quran.ksu.edu.sa/png_big/{page}.png'
    if not path.exists():
        for attempt in range(7):
            try:
                with urlopen(Request(url, headers={'User-Agent': 'Mozilla/5.0'}), timeout=45) as response:
                    data = response.read()
                if not data.startswith(b'\x89PNG\r\n\x1a\n'):
                    raise ValueError('Source did not return a PNG')
                path.write_bytes(data)
                break
            except Exception:
                if attempt == 6:
                    raise
                time.sleep(min(2 ** attempt, 20))
    data = path.read_bytes()
    with Image.open(path) as image:
        image.verify()
    return {'page': page, 'file': f'mushaf/{page:03}.png', 'source': url,
            'sha256': hashlib.sha256(data).hexdigest(), 'bytes': len(data)}

if __name__ == '__main__':
    records, failures = [], []
    with ThreadPoolExecutor(max_workers=3) as pool:
        futures = {pool.submit(download, p): p for p in range(1, 605)}
        for future in as_completed(futures):
            try:
                records.append(future.result())
            except Exception as error:
                failures.append({'page': futures[future], 'error': str(error)})
            if (len(records) + len(failures)) % 40 == 0:
                print(f'Verified {len(records)}/604 pages; failures {len(failures)}', flush=True)
    records.sort(key=lambda r: r['page'])
    if failures:
        print(json.dumps(failures, ensure_ascii=False), flush=True)
        raise SystemExit('Incomplete source download; do not release.')
    manifest = {'source': 'https://quran.ksu.edu.sa/',
                'edition': 'مصحف المدينة النبوية — رواية حفص عن عاصم',
                'pageCount': 604, 'totalBytes': sum(r['bytes'] for r in records),
                'pages': records}
    (ROOT / 'public' / 'mushaf-manifest.json').write_text(json.dumps(manifest, ensure_ascii=False, indent=2))
    print(f"COMPLETE: 604 original verified PNGs; {manifest['totalBytes'] / 1024**2:.1f} MiB", flush=True)
