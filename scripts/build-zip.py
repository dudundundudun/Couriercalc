"""Package the built Astro site (dist/) into elka-upload.zip, including dotfiles like .htaccess."""

from pathlib import Path
import zipfile

ROOT = Path(__file__).resolve().parent.parent
DIST = ROOT / "dist"
OUT = ROOT / "elka-upload.zip"

if not DIST.is_dir():
    raise SystemExit("dist/ not found. Run `npm run build` first.")

count = 0
with zipfile.ZipFile(OUT, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=9) as zf:
    for item in sorted(DIST.rglob("*")):
        if item.is_file():
            arcname = item.relative_to(DIST).as_posix()
            zf.write(item, arcname)
            count += 1

size_kb = OUT.stat().st_size / 1024
print(f"Created {OUT.name}: {count} files, {size_kb:.1f} KB")
