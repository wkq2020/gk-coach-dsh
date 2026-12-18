import json
import sys
import tarfile
from pathlib import Path


def main():
    archive = Path(sys.argv[1])
    with tarfile.open(archive, "r:gz") as bundle:
        names = bundle.getnames()
    required = {
        "package/NOTICE",
        "package/LICENSE",
        "package/README.md",
        "package/package.json",
        "package/dsh/index.js",
        "package/dsh/cordis.patch.yml",
        "package/server/main.py",
        "package/server/gk_coach/question_quality.py",
        "package/docs/acceptance.md",
        "package/docs/installation.md",
        "package/docs/publishing.md",
    }
    missing = sorted(required.difference(names))
    assert not missing, f"发布包缺少必要文件：{missing}"
    forbidden = []
    for name in names:
        parts = Path(name).parts
        if any(part in {"node_modules", "__pycache__", ".git", ".dsh-acceptance"} for part in parts):
            forbidden.append(name)
        elif name.endswith((".pyc", ".db", ".db-wal", ".db-shm")):
            forbidden.append(name)
        elif name == "package/kimi.plugin.json" or Path(name).name.startswith(".env"):
            forbidden.append(name)
    assert not forbidden, f"发布包包含禁止内容：{forbidden[:5]}"
    print(json.dumps({"package_files": len(names), "notice": True, "forbidden_entries": 0}, ensure_ascii=False))


if __name__ == "__main__":
    main()
