#!/usr/bin/env python3
"""Render approved NB artwork; preserve original binary assets and artwork geometry."""
from pathlib import Path
from hashlib import sha256
from PIL import Image, ImageDraw
import base64
import io

EXPECTED={
    "nb-original-flat.webp":"3e63375ae271e399a8cf3008a632a3cdbf0a2f7ca00ceadd032e9339f2aaeeec",
    "nb-original-gold.webp":"fcc8c42cf1b19ca5e15b59bc67d1358a3a4633e41f2c59329954e523a564c75c",
}
def render_brand(directory):
    directory=Path(directory)
    for name,digest in EXPECTED.items():
        assert sha256((directory/name).read_bytes()).hexdigest()==digest, name
    with Image.open(directory/"nb-original-flat.webp") as img:
        assert img.size==(1536,1536)
        flat=img.convert("RGB")
    for size in (64,180,192,512):
        flat.resize((size,size),Image.Resampling.LANCZOS).save(directory/f"pdv-{size}.png",optimize=True)
    data=base64.b64encode((directory/"pdv-512.png").read_bytes()).decode("ascii")
    uri="data:image/png;base64,"+data
    image=f'<image xmlns:xlink="http://www.w3.org/1999/xlink" xlink:href="{uri}"'
    (directory/"pdv-icon.svg").write_text(f'<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512" role="img" aria-label="PDV N&#218;CLEOBIT"><title>PDV N&#218;CLEOBIT - NB aprovado</title>{image} x="0" y="0" width="512" height="512"/></svg>',encoding="utf-8")
    share=f'''<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630" role="img" aria-label="PDV N&#218;CLEOBIT">
    <rect width="1200" height="630" fill="#10182d"/>
    <rect x="42" y="42" width="546" height="546" rx="32" fill="#fff"/>
    <clipPath id="logo"><rect x="42" y="42" width="546" height="546" rx="32"/></clipPath>
    <g clip-path="url(#logo)">{image} x="42" y="42" width="546" height="546"/></g>
    <rect x="628" y="154" width="8" height="296" rx="4" fill="#d6b261"/>
    <text x="666" y="236" fill="#fff" font-family="Arial,Helvetica,sans-serif" font-size="82" font-weight="bold">PDV</text>
    <text x="666" y="311" fill="#fff" font-family="Arial,Helvetica,sans-serif" font-size="53" font-weight="bold">N&#218;CLEOBIT</text>
    <text x="666" y="374" fill="#dce5ff" font-family="Arial,Helvetica,sans-serif" font-size="30">Gest&#227;o para neg&#243;cios</text>
    <text x="666" y="439" fill="#d6b261" font-family="Arial,Helvetica,sans-serif" font-size="32" font-weight="bold">nucleobit.com.br</text>
    </svg>'''
    (directory/"pdv-share.svg").write_text(share,encoding="utf-8")
    try:
        import cairosvg
    except (ImportError,OSError):
        import resvg_py
        raster=resvg_py.svg_to_bytes(svg_path=str(directory/"pdv-share.svg"),width=1200,height=630)
    else:
        raster=cairosvg.svg2png(url=str(directory/"pdv-share.svg"),output_width=1200,output_height=630)
    with Image.open(io.BytesIO(raster)) as img:
        img.convert("RGB").save(directory/"pdv-share.jpg","JPEG",quality=88,optimize=True)
    # Crop only external white margin; apply circular alpha outside the coin.
    with Image.open(directory/"nb-original-gold.webp") as img:
        assert img.size==(1536,1536)
        coin=img.convert("RGBA").crop((213,213,1325,1325))
    mask=Image.new("L",coin.size,0)
    ImageDraw.Draw(mask).ellipse((2,2,1109,1109),fill=255)
    coin.putalpha(mask)
    coin.resize((512,512),Image.Resampling.LANCZOS).save(directory/"ia-coin-nb.png",optimize=True)
    print("NB_BRAND_RENDER_OK", directory)
if __name__=="__main__":
    import sys
    render_brand(sys.argv[1])
