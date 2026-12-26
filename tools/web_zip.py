"""打包可直接解压预览的静态挂件，固定文件集以排除旧产物。"""
from pathlib import Path
from sys import argv
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

out = Path(__file__).resolve().parents[1] / 'release'
with ZipFile(out / f'jimi-web-{argv[1]}.zip', 'w') as z:
    for name in ['index.html', 'jimi.js', 'README.md', 'CREDITS.txt', 'integrity.txt']:
        info = ZipInfo('jimi-web/' + name)
        info.create_system = 3  # 两端都使用同样的 Unix 权限位，Windows 本地产物与 Pages 一致。
        info.external_attr = 0o100644 << 16
        z.writestr(info, (out / 'web' / name).read_bytes(), compress_type=ZIP_DEFLATED, compresslevel=9)
