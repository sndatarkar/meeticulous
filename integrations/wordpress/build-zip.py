"""Build client/public/downloads/meeticulous-booking.zip from the plugin folder.

Run from the repo root after any change to the plugin:  python integrations/wordpress/build-zip.py
Uses forward-slash entry names; PowerShell's Compress-Archive writes backslashes,
which WordPress on Linux unpacks as flat files with "\" in their names.
"""
import pathlib
import zipfile

root = pathlib.Path(__file__).resolve().parent
src = root / "meeticulous-booking"
out = root.parents[1] / "client" / "public" / "downloads" / "meeticulous-booking.zip"
out.parent.mkdir(parents=True, exist_ok=True)

with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as z:
    for f in sorted(src.rglob("*")):
        if f.is_file():
            z.write(f, f"meeticulous-booking/{f.relative_to(src).as_posix()}")

print(out)
