"""Render at the native 384-dot width and submit a single Windows RAW job."""
import ctypes
from ctypes import wintypes as wt
import json
import os
from pathlib import Path
import sys
import textwrap

from PIL import Image, ImageDraw, ImageFont, ImageOps

WIDTH = 384
MEDIA = Path(__file__).resolve().parents[1] / "public" / "media"
FONTS = Path(os.environ["WINDIR"]) / "Fonts"


def raster(ticket):
    image = Image.new("L", (WIDTH, 1400), 255)
    draw = ImageDraw.Draw(image)

    def line(value, top, size, bold=False):
        font = ImageFont.truetype(str(FONTS / ("arialbd.ttf" if bold else "arial.ttf")), size)
        left, ascent, right, bottom = draw.textbbox((0, 0), value, font=font)
        draw.text(((WIDTH - right + left) // 2 - left, top - ascent), value, font=font, fill=0)
        return top + bottom - ascent

    for name, x, width in [("bps-tasikmalaya", 6, 195), ("berakhlak", 215, 76),
                            ("bangga-melayani-bangsa", 302, 75)]:
        with Image.open(MEDIA / (name + ".webp")) as logo:
            logo = logo.convert("RGBA")
            logo.thumbnail((width, 40), Image.Resampling.LANCZOS)
            white = Image.new("RGBA", logo.size, "white")
            white.alpha_composite(logo)
            ink = ImageOps.grayscale(white).point(lambda p: 0 if p < 213 else 255)
            image.paste(ink, (x + (width - ink.width) // 2, 27 + (40 - ink.height) // 2))

    def divider(y):
        for x in range(6, WIDTH - 6, 11):
            draw.line((x, y, x + 6, y), fill=0, width=2)

    divider(92)
    line("Nomor antrean Anda", 117, 22, True)
    draw.rounded_rectangle((6, 157, WIDTH - 7, 275), radius=8, outline=0, width=3)
    number = ticket["code"]
    line(number, 186, min(76, 545 // len(number)), True)
    line(ticket["time"], 304, 21)
    line("Petugas pelayanan", 356, 21)
    y = 401
    for part in textwrap.wrap(ticket["name"], width=17) or ["Belum ditugaskan"]:
        y = line(part, y, 22, True) + 8
    divider(y + 20)
    y += 52
    for value in ["PELAYANAN PUBLIK PRIMA!", "BERSIH DALAM MELAYANI!", "BEBAS PUNGUTAN!"]:
        y = line(value, y, 21) + 17
    image = image.crop((0, 0, WIDTH, y + 28))
    # ESC/POS uses a set bit for a heated dot, MSB first.
    return ImageOps.invert(image).point(lambda p: 255 if p >= 96 else 0, mode="1")


def encode(bitmap):
    # ESC * mode 33 sends 24 vertical dots per column. On POS58 the line
    # spacing in dots must match the band height to join consecutive strips.
    data = bytearray(b"\x1b@\x1b3\x18")
    pixels = bitmap.load()
    for top in range(0, bitmap.height, 24):
        data.extend(b"\x1b*\x21" + WIDTH.to_bytes(2, "little"))
        for x in range(WIDTH):
            for start in (top, top + 8, top + 16):
                column = 0
                for bit in range(min(8, max(0, bitmap.height - start))):
                    if pixels[x, start + bit]:
                        column |= 0x80 >> bit
                data.append(column)
        data.append(0x0a)
    return bytes(data) + b"\x1b2\x1bd\x03"


def spool(printer, title, data):
    win = ctypes.WinDLL("winspool.drv", use_last_error=True)

    class Doc(ctypes.Structure):
        _fields_ = [(key, wt.LPWSTR) for key in ("name", "output", "datatype")]

    handle = wt.HANDLE()
    win.OpenPrinterW.argtypes = [wt.LPWSTR, ctypes.POINTER(wt.HANDLE), wt.LPVOID]
    win.StartDocPrinterW.argtypes = [wt.HANDLE, wt.DWORD, ctypes.POINTER(Doc)]
    win.WritePrinter.argtypes = [wt.HANDLE, ctypes.c_void_p, wt.DWORD, ctypes.POINTER(wt.DWORD)]
    for name in ["StartPagePrinter", "EndPagePrinter", "EndDocPrinter", "AbortPrinter", "ClosePrinter"]:
        getattr(win, name).argtypes = [wt.HANDLE]

    def check(result):
        if not result:
            raise ctypes.WinError(ctypes.get_last_error())
        return result

    check(win.OpenPrinterW(printer, ctypes.byref(handle), None))
    try:
        job = check(win.StartDocPrinterW(handle, 1, ctypes.byref(Doc(title, None, "RAW"))))
        try:
            check(win.StartPagePrinter(handle))
            written = wt.DWORD()
            check(win.WritePrinter(handle, data, len(data), ctypes.byref(written)))
            if written.value != len(data):
                raise IOError("Kiriman ke printer tidak lengkap")
            check(win.EndPagePrinter(handle))
            check(win.EndDocPrinter(handle))
        except BaseException:
            win.AbortPrinter(handle)
            raise
        return job
    finally:
        win.ClosePrinter(handle)


if __name__ == "__main__":
    ticket = json.loads(sys.stdin.buffer.read())
    data = encode(raster(ticket))
    if len(sys.argv) == 3 and sys.argv[1] == "--capture":
        Path(sys.argv[2]).write_bytes(data)
    else:
        job = spool(os.environ.get("SUMPING_PRINTER_NAME", "Xprinter XP-58"), "Sumping " + ticket["code"], data)
        print("Windows job", job, "bytes", len(data))

