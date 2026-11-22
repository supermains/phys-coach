#!/usr/bin/env python3
"""重新生成游戏用的像素字体子集。

用法：
  python tools/subset-font.py <ark-pixel-12px-proportional-zh_hans.otf|woff2>

依赖：pip install fonttools brotli
输出：assets/fonts/ark-pixel-12px-subset.woff2（只含游戏文本用到的字符）
"""
import glob
import os
import subprocess
import sys
import tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'assets', 'fonts', 'ark-pixel-12px-subset.woff2')

def collect():
    chars = set()
    for rel in ['index.html', 'css/style.css'] + glob.glob('js/*.js'):
        with open(os.path.join(ROOT, rel), encoding='utf-8') as f:
            chars |= set(f.read())
    chars |= {chr(i) for i in range(0x20, 0x7f)}
    chars |= set('，。！？；：、（）【】《》“”‘’…—·×−>=\u2191\u2193¥～％')
    chars -= {'\r', '\n', '\t'}
    return ''.join(sorted(chars))

def main():
    if len(sys.argv) < 2:
        print(__doc__)
        sys.exit(1)
    src = sys.argv[1]
    text = collect()
    with tempfile.NamedTemporaryFile('w', suffix='.txt', delete=False, encoding='utf-8') as f:
        f.write(text)
        txt = f.name
    subprocess.run([
        'pyftsubset', src, f'--text-file={txt}', '--flavor=woff2',
        '--layout-features=', '--no-hinting', f'--output-file={OUT}'
    ], check=True)
    os.unlink(txt)
    print(f'{len(text)} chars -> {OUT} ({os.path.getsize(OUT)} bytes)')

if __name__ == '__main__':
    main()
