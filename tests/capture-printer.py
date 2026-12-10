import json
import os
from pathlib import Path
import runpy
import sys

printer = runpy.run_path(sys.argv[1])
ticket = json.loads(sys.stdin.buffer.read())
folder = Path(os.environ["SUMPING_QA_PRINT_DIR"])
name = ticket["code"]
if name == "A-002" and not (folder / "failed-once").exists():
    (folder / "failed-once").touch()
    raise IOError("Printer uji terputus")
with (folder / (name + ".bin")).open("xb") as output:
    output.write(printer["encode"](printer["raster"](ticket)))

