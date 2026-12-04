#!/usr/bin/env python3
"""computed-style 快照 diff:对比重写前后两份 dump JSON。
用法: python3 scripts/cssdiff.py <before.json> <after.json> [--all]
输出:默认只列几何差>1px 或颜色/字体等实质差异;--all 列出全部属性差异。
"""
import json
import sys

def main():
    before = json.load(open(sys.argv[1]))
    after = json.load(open(sys.argv[2]))
    show_all = "--all" in sys.argv
    if show_all:
        sys.argv = [a for a in sys.argv if a != "--all"]

    keys = sorted(set(before) | set(after))
    geo_keys = {"width", "height", "minWidth", "maxWidth", "margin", "padding", "border", "borderRadius", "inset", "top", "right", "bottom", "left", "gap", "transform"}
    noisy = {"transition", "backgroundImage", "content", "fontFamily"}

    total_diff = 0
    for k in keys:
        b, a = before.get(k), after.get(k)
        if not b or not a:
            print(f"!! {k}: {'缺失(after 无)' if b else '新增(after 有)'}")
            total_diff += 1
            continue
        diffs = []
        bp, ap = b["props"], a["props"]
        for prop in bp:
            bv, av = bp[prop], ap.get(prop, "")
            if bv == av:
                continue
            # 数字归一(0px vs 0)
            def num(x):
                return x.replace("px", "").strip() if x.endswith("px") else x
            if num(bv) == num(av):
                continue
            if prop in noisy and not show_all:
                continue
            # rect 已有坐标,props 里的尺寸与 rect 重复,略过 props 的宽高
            if prop in ("width", "height") and not show_all:
                continue
            diffs.append(f"    {prop}: {bv} -> {av}")
        if diffs:
            br, ar = b["rect"], a["rect"]
            rdiff = [x for x in ("x", "y", "w", "h") if abs(br[x] - ar[x]) > 1]
            if rdiff or diffs:
                geo = f"rect 差: " + " ".join(f"{x} {br[x]}->{ar[x]}" for x in rdiff) if rdiff else ""
                label = k + (f"  [{b.get('text','')[:20]}]" if b.get("text") else "")
                print(f"• {label}")
                if geo:
                    print(f"    {geo}")
                for d in diffs:
                    print(d)
                total_diff += 1
    print(f"\n{total_diff} 个元素有差异" if total_diff else "零差异 ✓")

if __name__ == "__main__":
    main()
