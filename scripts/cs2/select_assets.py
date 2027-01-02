"""Reproduce the project's first VPK selection from S2V --vpk_dir output.

Run in the external working directory containing list.txt. Only metadata
is read and written. Material, texture and sound passes are separate.
"""
import re
from pathlib import Path

selection = re.compile(
    r"^weapons/models/.*/weapon_(rif|snip|pist|mach|smg|shot|knife|arms).*\.vmdl_c$"
    r"|^agents/models/shared/arms/.*vmdl_c$"
    r"|^animation/(anims/viewmodel/|skeletons/|graphs/viewmodel/)"
)


def select(lines):
    paths = []
    parts = set()
    for row in lines:
        path, _, params = row.partition(" crc=")
        if not selection.match(path):
            continue
        number = re.search(r"\bfnumber=(\d+)\b", params)
        if not number:
            raise ValueError(f"索引中缺少分卷编号，检查 --vpk_dir 输出格式。条目为 {path.strip()}")
        paths.append(path)
        parts.add(int(number[1]))
    if not paths:
        raise ValueError("未匹配到首批资源，请核对输入是否为 CS2 主索引的 --vpk_dir 输出。")
    return paths, [f"game/csgo/pak01_{n:03d}.vpk" for n in sorted(parts)]


if __name__ == "__main__":
    with Path("list.txt").open(encoding="utf-8") as index:
        entries, files = select(index)
    for name, rows in [("paths.txt", entries), ("files.txt", files)]:
        Path(name).write_bytes(("\n".join(rows) + "\n").encode("utf-8"))
    print(f"首批 {len(entries)} 个资源路径，涉及 {len(files)} 个分卷。")
