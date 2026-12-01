#!/usr/bin/env python3
"""Recreate all raster brand assets from the authoritative SVGs for each build."""
from pathlib import Path
import io
import subprocess
import shutil

def render_brand(directory):
    from PIL import Image
    directory = Path(directory)
    try:
        import cairosvg
    except (ImportError, OSError):
        import resvg_py
        def svg_to_png(path, width, height):
            return resvg_py.svg_to_bytes(svg_path=str(path), width=width, height=height)
    else:
        def svg_to_png(path, width, height):
            return cairosvg.svg2png(url=str(path), output_width=width, output_height=height)
    for size in (64, 180, 192, 512):
        data = svg_to_png(directory / "pdv-icon.svg", size, size)
        (directory / f"pdv-{size}.png").write_bytes(data)
    data = svg_to_png(directory / "pdv-share.svg", 1200, 630)
    with Image.open(io.BytesIO(data)) as img:
        img.convert("RGB").save(directory / "pdv-share.jpg", "JPEG", quality=87, optimize=True)

if __name__ == "__main__":
    import sys
    render_brand(sys.argv[1])
