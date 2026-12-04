#!/usr/bin/env python3
"""Package an already-built extension with reproducible archive metadata."""
import argparse
import hashlib
import json
from pathlib import Path
import subprocess
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

parser = argparse.ArgumentParser()
parser.add_argument('--output', required=True, type=Path)
parser.add_argument('--site-url', required=True)
args = parser.parse_args()
root = Path(__file__).resolve().parents[1]
if subprocess.check_output(['git', 'status', '--porcelain'], cwd=root, text=True).strip():
    raise SystemExit('Commit the source changes before packaging a release.')
manifest = json.loads((root / 'dist/manifest.json').read_text())
commit = subprocess.check_output(['git', 'rev-parse', 'HEAD'], cwd=root, text=True).strip()
metadata = {
    'version': manifest['version'],
    'source_commit': commit,
    'campaign': 'figma-syria-access-2026-12',
    'website_url': args.site_url,
    'analytics': 'disabled; observation and voluntary feedback only',
}
files = {str(path.relative_to(root)): path.read_bytes()
         for path in sorted((root / 'dist').rglob('*'))
         if path.is_file() and '.vite' not in path.parts}
files['INSTALL.md'] = (root / 'docs/INSTALL.md').read_bytes()
files['release.json'] = (json.dumps(metadata, indent=2) + '\n').encode()
args.output.parent.mkdir(parents=True, exist_ok=True)
with ZipFile(args.output, 'w', compression=ZIP_DEFLATED) as archive:
    for name, data in sorted(files.items()):
        info = ZipInfo(name, date_time=(1980, 1, 1, 0, 0, 0))
        info.compress_type = ZIP_DEFLATED
        info.external_attr = 0o644 << 16
        archive.writestr(info, data)
checksum = hashlib.sha256(args.output.read_bytes()).hexdigest()
args.output.with_suffix('.zip.sha256').write_text(f'{checksum}  {args.output.name}\n')
print(json.dumps({'archive': str(args.output), 'sha256': checksum, **metadata}, indent=2))
