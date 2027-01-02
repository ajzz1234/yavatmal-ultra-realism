"""Builds the Android app: the whole game with everything it loads, for playing without a connection.

    python3 android/build.py --three <three folder> --platform <android.jar> --tools <build-tools folder> --key <keystore> --city <town folder> --out <file.apk> [--version 1.0]

town folder: the whole of Yavatmal, made by blender/metro_*.py (see the top of blender/metro_pack.py). Only the app has it, the browser plays the part round the Postal Ground.
three folder: the unpacked npm package three@0.185.1. android.jar: platforms/android-35. The keystore is made when it is missing; keep it, a later version of the app must be signed with
the same one (it does not belong in the repository). Its password comes from the environment, YTL_KEY_PASS. Needs a JDK. Run blender/stamp.py first.
"""
import argparse, os, re, shutil, subprocess, sys, tempfile, time, zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CDN = 'https://cdn.jsdelivr.net/npm/three@0.185.1/'
# packed already: stored as they are, so that the phone reads them quickly
RAW = {'.webp', '.jpg', '.png', '.glb', '.gz', '.mp3', '.ogg', '.woff2', '.wasm'}


def files():
    """what the two games load: [name in the app, bytes]"""
    for top in ('aaa', 'survival', 'src', 'sons', 'persos'):
        for f in sorted((ROOT / top).rglob('*')):
            if f.is_file() and '__pycache__' not in f.parts and not f.name.startswith('dev'):
                yield f.relative_to(ROOT).as_posix(), f.read_bytes()
    show = ROOT / 'showcase'      # of the older edition: its scripts, models and props
    for f in sorted(show.glob('*.js')) + sorted((show / 'assets/models').rglob('*')) + sorted((show / 'assets/props').rglob('*')):
        if f.is_file():
            yield f.relative_to(ROOT).as_posix(), f.read_bytes()


def three(folder, used):
    """three.js itself: only the parts that are really imported"""
    todo, seen = list(used), {}
    while todo:
        n = todo.pop()
        if n in seen:
            continue
        b = (folder / n).read_bytes()
        seen[n] = b
        if n.endswith('.js'):
            t = b.decode()
            for m in re.findall(r"""(?:from|import)\s*\(?\s*['"]([^'"]+)['"]""", t):
                if m.startswith('.'):
                    todo.append(os.path.normpath(os.path.join(os.path.dirname(n), m)))
                elif m.startswith('three/addons/'):
                    todo.append('examples/jsm/' + m[13:])
    for d in ('draco_decoder.js', 'draco_decoder.wasm', 'draco_wasm_wrapper.js'):
        p = 'examples/jsm/libs/draco/gltf/' + d
        seen[p] = (folder / p).read_bytes()
    seen['LICENSE'] = (folder / 'LICENSE').read_bytes()
    return seen


def run(*a, **k):
    r = subprocess.run([str(x) for x in a], capture_output=True, text=True, **k)
    if r.returncode:
        sys.exit(f'{a[0]} failed\n{r.stdout[-3000:]}\n{r.stderr[-3000:]}')
    return r.stdout


def pack(a, password, code):
    """the big set of pictures, an app that only carries files and has the same signature"""
    work, out = Path(tempfile.mkdtemp(prefix='ytlhd')), a.out.with_name(a.out.stem + '-HD.apk')
    (work / 'AndroidManifest.xml').write_text('<?xml version="1.0" encoding="utf-8"?>\n<manifest xmlns:android="http://schemas.android.com/apk/res/android" package="game.yavatmal.ultra.hd" android:installLocation="auto"><application android:label="Yavatmal HD pictures" android:icon="@mipmap/icon" android:hasCode="false" android:allowBackup="false" /></manifest>')
    run(a.tools / 'aapt2', 'compile', '--dir', ROOT / 'android/res', '-o', work / 'res.zip')
    run(a.tools / 'aapt2', 'link', '-I', a.platform, '--manifest', work / 'AndroidManifest.xml', '-o', work / 'base.apk', '--min-sdk-version', 24, '--target-sdk-version', 35, '--version-code', code, '--version-name', a.version, work / 'res.zip')
    with zipfile.ZipFile(work / 'base.apk') as base, zipfile.ZipFile(work / 'all.apk', 'w', zipfile.ZIP_DEFLATED, compresslevel=9) as z:
        for i in base.infolist():
            z.writestr(zipfile.ZipInfo(i.filename, (2026, 1, 1, 0, 0, 0)), base.read(i), zipfile.ZIP_STORED if i.filename == 'resources.arsc' else zipfile.ZIP_DEFLATED)
        for f in sorted(a.hd.rglob('*')):
            if f.is_file():
                z.writestr(zipfile.ZipInfo('assets/aaa/assets/hd/' + f.relative_to(a.hd).as_posix(), (2026, 1, 1, 0, 0, 0)), f.read_bytes(), zipfile.ZIP_DEFLATED)
    run(a.tools / 'zipalign', '-f', '-P', '16', '4', work / 'all.apk', work / 'aligned.apk')
    run(a.tools / 'apksigner', 'sign', '--ks', a.key, '--ks-key-alias', 'game', '--ks-pass', 'env:YTL_KEY_PASS', '--min-sdk-version', 24, '--v4-signing-enabled', 'false', '--out', out, work / 'aligned.apk')
    print(run(a.tools / 'apksigner', 'verify', '--verbose', '--min-sdk-version', 24, out).splitlines()[0])
    shutil.rmtree(work)
    print(f'{out}: {out.stat().st_size / 1e6:.1f} MB')


def main():
    p = argparse.ArgumentParser()
    for k in ('three', 'platform', 'tools', 'key', 'city', 'out'):
        p.add_argument('--' + k, type=Path, required=True)
    p.add_argument('--version', default='1.0')
    p.add_argument('--hd', type=Path, help='folder of the big set of pictures (blender/hd.py, hd_list.py): also builds the second app that carries it, <out>-HD.apk')
    a = p.parse_args()
    password = os.environ.get('YTL_KEY_PASS') or sys.exit('YTL_KEY_PASS is not set')
    run(sys.executable, ROOT / 'blender/stamp.py', 'check')
    work, here = Path(tempfile.mkdtemp(prefix='ytlapk')), ROOT / 'android'
    code = str(int(time.time() // 3600))      # goes up by itself, so that a newer app replaces an older one
    # the app's own few files
    run(a.tools / 'aapt2', 'compile', '--dir', here / 'res', '-o', work / 'res.zip')
    run(a.tools / 'aapt2', 'link', '-I', a.platform, '--manifest', here / 'AndroidManifest.xml', '-o', work / 'base.apk', '--min-sdk-version', 24, '--target-sdk-version', 35, '--version-code', code, '--version-name', a.version, work / 'res.zip')
    (work / 'cls').mkdir()
    run('javac', '-nowarn', '-source', '11', '-target', '11', '-classpath', a.platform, '-d', work / 'cls', *(here / 'src').rglob('*.java'))
    run(a.tools / 'd8', '--release', '--min-api', 24, '--lib', a.platform, '--output', work, *(work / 'cls').rglob('*.class'))
    # everything into one file
    used, n, size = {'build/three.webgpu.js', 'build/three.tsl.js'}, 0, 0
    with zipfile.ZipFile(work / 'base.apk') as base, zipfile.ZipFile(work / 'all.apk', 'w', zipfile.ZIP_DEFLATED, compresslevel=9) as z:
        def put(name, b):
            nonlocal n, size
            i = zipfile.ZipInfo(name, (2026, 1, 1, 0, 0, 0))
            i.compress_type = zipfile.ZIP_STORED if Path(name).suffix in RAW or name == 'resources.arsc' else zipfile.ZIP_DEFLATED
            i.external_attr = 0o644 << 16
            z.writestr(i, b)
            n, size = n + 1, size + len(b)
        for i in base.infolist():
            put(i.filename, base.read(i))
        put('classes.dex', (work / 'classes.dex').read_bytes())
        for name, b in files():
            if name.endswith(('.js', '.html', '.css')):
                t = b.decode()
                used |= {'examples/jsm/' + m for m in re.findall(r"three/addons/([\w./-]+\.js)", t)}
                b = t.replace(CDN, '/three/').encode()
            put('assets/' + name, b)
        town = sorted(f for f in a.city.rglob('*') if f.is_file())
        if not any(f.name == 'index.json' for f in town):
            sys.exit(f'no town in {a.city}')
        for f in town:
            put('assets/aaa/assets/metro/' + f.relative_to(a.city).as_posix(), f.read_bytes())
        for name, b in sorted(three(a.three, used).items()):
            put('assets/three/' + name, b)
    # signed
    if not a.key.exists():
        run('keytool', '-genkeypair', '-keystore', a.key, '-storetype', 'PKCS12', '-alias', 'game', '-keyalg', 'RSA', '-keysize', '3072', '-validity', '12000', '-dname', 'CN=Yavatmal Game', '-storepass:env', 'YTL_KEY_PASS')
    run(a.tools / 'zipalign', '-f', '-P', '16', '4', work / 'all.apk', work / 'aligned.apk')
    a.out.parent.mkdir(parents=True, exist_ok=True)
    run(a.tools / 'apksigner', 'sign', '--ks', a.key, '--ks-key-alias', 'game', '--ks-pass', 'env:YTL_KEY_PASS', '--min-sdk-version', 24, '--v4-signing-enabled', 'false', '--out', a.out, work / 'aligned.apk')
    print(run(a.tools / 'apksigner', 'verify', '--verbose', '--min-sdk-version', 24, a.out).splitlines()[0])
    shutil.rmtree(work)
    if a.hd:
        pack(a, password, code)
    print(f'{a.out}: {n} files, {size / 1e6:.1f} MB, the app {a.out.stat().st_size / 1e6:.1f} MB, version {a.version} ({code})')


main()
