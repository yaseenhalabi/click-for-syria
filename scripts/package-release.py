#!/usr/bin/env python3
"""Write deterministic manual and Chrome Web Store archives from the same build."""
import argparse
import hashlib
import json
import os
import struct
import subprocess
from pathlib import Path
from tempfile import NamedTemporaryFile
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

ROOT = Path(__file__).resolve().parents[1]


def write_zip(output, files):
    output.parent.mkdir(parents=True, exist_ok=True)
    with NamedTemporaryFile(dir=output.parent, delete=False) as temp:
        staged = Path(temp.name)
    try:
        with ZipFile(staged, 'w') as archive:
            for name, data in sorted(files.items()):
                info = ZipInfo(name, date_time=(1980, 1, 1, 0, 0, 0))
                info.compress_type = ZIP_DEFLATED
                info.create_system = 3
                info.external_attr = 0o100644 << 16
                archive.writestr(info, data)
        digest = hashlib.sha256(staged.read_bytes()).hexdigest()
        # Linking fails if another process already published this release name.
        os.link(staged, output)
        with output.with_suffix('.zip.sha256').open('x') as checksum:
            checksum.write(f'{digest}  {output.name}\n')
        print(f'{digest}  {output}')
    finally:
        staged.unlink(missing_ok=True)


def package(output, store_output, site_url):
    if output.resolve() == store_output.resolve():
        raise SystemExit('Manual and store outputs must have different paths.')
    for archive in (output, store_output):
        if archive.exists() or archive.with_suffix('.zip.sha256').exists():
            raise SystemExit('Release already exists. Keep it intact and bump the version for changed packages.')
    def git(*args):
        return subprocess.check_output(['git', *args], cwd=ROOT).decode().strip()
    if git('status', '--porcelain'):
        raise SystemExit('Commit the source and matching dist before packaging; the checkout must be clean.')
    dist = ROOT / 'dist'
    files = {p.relative_to(dist).as_posix(): p.read_bytes() for p in dist.rglob('*')
             if p.is_file() and not any(part.startswith('.') for part in p.relative_to(dist).parts)}
    if not files.get('manifest.json') or not files.get('privacy.html'):
        raise SystemExit('Rebuild the extension with its manifest and bundled privacy notice.')
    manifest = json.loads(files['manifest.json'])
    build = json.loads(files.get('telemetry-build.json', b'{}'))
    if build != {'mode': 'pilot', 'environment': 'pilot'}:
        raise SystemExit('Distribute only an explicit pilot build: npm run build:pilot.')
    if manifest['version'] != json.loads((ROOT / 'package.json').read_text())['version']:
        raise SystemExit('Build version does not match source version.')
    if output.name != f"click-for-syria-{manifest['version']}.zip" or store_output.name != f"click-for-syria-{manifest['version']}-store.zip":
        raise SystemExit('Use click-for-syria-VERSION.zip and click-for-syria-VERSION-store.zip, matching the manifest version.')
    committed = set(git('ls-tree', '-r', '--name-only', 'HEAD', 'dist').splitlines())
    if committed != {f'dist/{name}' for name in files}:
        raise SystemExit('Runtime file list does not match the committed dist.')
    for name, data in files.items():
        if data != subprocess.check_output(['git', 'show', f'HEAD:dist/{name}'], cwd=ROOT):
            raise SystemExit(f'Runtime differs from the committed build: {name}')
    icon = files.get(manifest['icons']['128'], b'')
    if not icon.startswith(b'\x89PNG\r\n\x1a\n') or icon[16:24] != struct.pack('>II', 128, 128):
        raise SystemExit('The store icon must be a 128 by 128 PNG.')
    assets = '\n'.join(data.decode() for name, data in files.items() if name.endswith('.js'))
    if site_url not in assets:
        raise SystemExit('Requested website URL is absent from the build.')
    if any(marker in assets for marker in ('phx_', 'phc_controlled', 'phc_test')):
        raise SystemExit('Test or administrative credentials detected in the build.')
    if 'phc_' not in assets or '01a2401e-6acf-0000-7701-72aca99fee54' not in assets:
        raise SystemExit('Verified pilot analytics and survey configuration is missing.')
    metadata = {
        'version': manifest['version'],
        'website_url': site_url,
        'source': {
            'repository': git('remote', 'get-url', 'origin'),
            'branch': git('branch', '--show-current'),
            'commit': git('rev-parse', 'HEAD'),
            'tree': git('rev-parse', 'HEAD^{tree}'),
        },
        'files_sha256': {name: hashlib.sha256(data).hexdigest() for name, data in sorted(files.items())},
    }
    manual_files = {f'dist/{name}': data for name, data in files.items()}
    manual_files['INSTALL.md'] = (ROOT / 'docs/INSTALL.md').read_bytes()
    manual_files['release.json'] = (json.dumps(metadata, indent=2) + '\n').encode()
    write_zip(store_output, files)
    write_zip(output, manual_files)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output', required=True, type=Path, help='Manual distribution ZIP')
    parser.add_argument('--store-output', type=Path, help='Store ZIP, default: manual base name + -store.zip')
    parser.add_argument('--site-url', required=True)
    args = parser.parse_args()
    package(args.output, args.store_output or args.output.with_name(args.output.stem + '-store.zip'), args.site_url)
