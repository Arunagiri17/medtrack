"""Build build/medtrack.zip for Lambda (Python 3.14, x86_64). Works on any OS.

Usage: python scripts/build_lambda.py <version>
"""

import shutil
import subprocess
import sys
from pathlib import Path

root = Path(__file__).resolve().parent.parent
package = root / "build" / "package"
version = sys.argv[1] if len(sys.argv) > 1 else "dev"

shutil.rmtree(package, ignore_errors=True)
package.mkdir(parents=True)
subprocess.run(  # noqa: S603
    [
        *(sys.executable, "-m", "pip", "install", "--quiet", "--no-compile"),
        *("--only-binary=:all:", "--implementation", "cp", "--python-version", "3.14"),
        *("--platform", "manylinux_2_28_x86_64", "--platform", "manylinux2014_x86_64"),
        *("--target", str(package), "-r", str(root / "requirements.txt")),
    ],
    check=True,
)
shutil.copytree(root / "app", package / "app", ignore=shutil.ignore_patterns("__pycache__"))
(package / "app" / "VERSION").write_text(version)
archive = Path(shutil.make_archive(str(root / "build" / "medtrack"), "zip", package))
print(f"{archive} {archive.stat().st_size / 1e6:.1f} MB")
