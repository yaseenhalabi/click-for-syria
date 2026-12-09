#!/usr/bin/env python3
"""Publish the committed pilot build once; never replace a published version."""
import hashlib
import json
from pathlib import Path
import subprocess
import tempfile
import zipfile

ROOT = Path(__file__).resolve().parents[1]
REPO = 'yaseenhalabi/click-for-syria'

def run(*args):
    return subprocess.check_output(args, cwd=ROOT, text=True).strip()

def main():
    version = json.loads((ROOT / 'package.json').read_text())['version']
    tag = f'v{version}'
    # A list request fails closed on API/auth errors, unlike treating every 404 as a new release.
    releases = json.loads(run('gh', 'api', '--paginate', '--slurp', f'repos/{REPO}/releases?per_page=100'))
    existing = next((r for page in releases for r in page if r['tag_name'] == tag), None)
    with tempfile.TemporaryDirectory() as directory:
        archive = Path(directory) / f'click-for-syria-{version}.zip'
        if existing:
            if existing['draft'] or existing['prerelease']:
                raise SystemExit('An unpublished release already uses this version. Resolve it before retrying.')
            run('gh', 'release', 'download', tag, '--repo', REPO, '--pattern', archive.name, '--dir', directory)
            with zipfile.ZipFile(archive) as package:
                metadata = json.loads(package.read('release.json'))
                expected = metadata['files_sha256']
                actual = {p.relative_to(ROOT / 'dist').as_posix(): hashlib.sha256(p.read_bytes()).hexdigest()
                          for p in (ROOT / 'dist').rglob('*') if p.is_file()
                          and not any(part.startswith('.') for part in p.relative_to(ROOT / 'dist').parts)}
                if metadata['version'] != version or expected != actual:
                    raise SystemExit('Published version differs from dist. Bump the version and commit the matching pilot build.')
                for name, digest in expected.items():
                    if hashlib.sha256(package.read('dist/' + name)).hexdigest() != digest:
                        raise SystemExit('Published archive failed its internal checksum.')
            print(f'{tag} already published; committed runtime matches. No assets changed.')
            return
        run('python3', 'scripts/package-release.py', '--output', str(archive), '--site-url', 'https://www.clickforsyria.com')
        assets = sorted(str(p) for p in Path(directory).iterdir())
        commit = run('git', 'rev-parse', 'HEAD')
        # Publish only after every asset has uploaded. Failed uploads leave a draft, never a partial latest release.
        run('gh', 'release', 'create', tag, *assets, '--repo', REPO, '--target', commit, '--draft',
            '--title', f'Pilot {version}', '--notes',
            'Verified pilot build. Download the ZIP without "-store" for manual installation. '
            'The website automatically mirrors this release and its bundled privacy notice. '
            'Unpacked Chrome installations still require a manual reload; see INSTALL.md inside the ZIP.')
        run('gh', 'release', 'edit', tag, '--repo', REPO, '--draft=false', '--latest')
        print(f'Published {tag} from {commit}.')

if __name__ == '__main__':
    main()
