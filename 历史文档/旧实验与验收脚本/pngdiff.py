#!/usr/bin/env python3
"""PNG 像素 diff:输出差异像素占比与差异区域 bbox。
用法: python3 scripts/pngdiff.py <a.png> <b.png>
"""
import sys
from PIL import Image, ImageChops

def main():
    a, b = sys.argv[1], sys.argv[2]
    ia, ib = Image.open(a).convert("RGB"), Image.open(b).convert("RGB")
    if ia.size != ib.size:
        print(f"尺寸不同 {ia.size} vs {ib.size}")
        sys.exit(2)
    diff = ImageChops.difference(ia, ib)
    bbox = diff.getbbox()
    if not bbox:
        print("无差异 ✓")
        return
    # 显著差异像素(任一通道 > 12/255)
    import numpy as np
    arr = np.asarray(diff)
    mask = (arr > 12).any(axis=2)
    total = mask.sum()
    rate = total / (ia.size[0] * ia.size[1]) * 100
    # bbox(显著区域)
    ys, xs = np.where(mask)
    bx0, bx1, by0, by1 = xs.min(), xs.max(), ys.min(), ys.max()
    print(f"差异像素 {total} ({rate:.2f}%)  显著区域 bbox=({bx0},{by0},{bx1},{by1}) 尺寸={ia.size}")

if __name__ == "__main__":
    main()
