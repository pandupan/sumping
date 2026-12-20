import koffi from "koffi";

const spooler = koffi.load("winspool.drv");
const documentInfo = koffi.struct("TicketDocumentInfo", {
  name: "str16",
  output: "str16",
  datatype: "str16",
});
const open = spooler.func(
  "int __stdcall OpenPrinterW(str16, _Out_ void **, void *)",
);
const start = spooler.func("__stdcall", "StartDocPrinterW", "uint32", [
  "void *",
  "uint32",
  koffi.pointer(documentInfo),
]);
const write = spooler.func(
  "int __stdcall WritePrinter(void *, const void *, uint32, _Out_ uint32 *)",
);
const startPage = spooler.func("int __stdcall StartPagePrinter(void *)");
const endPage = spooler.func("int __stdcall EndPagePrinter(void *)");
const end = spooler.func("int __stdcall EndDocPrinter(void *)");
const abort = spooler.func("int __stdcall AbortPrinter(void *)");
const close = spooler.func("int __stdcall ClosePrinter(void *)");

function check(result, operation) {
  if (!result) throw new Error(`Printer Windows gagal pada ${operation}.`);
}

// RAW delivers the ESC/POS bytes unchanged. Always release the native handle.
export function submitRaw(printer, title, bytes) {
  const handle = [null];
  check(open(printer, handle, null), "OpenPrinter");
  const device = handle[0];
  try {
    const job = start(device, 1, {
      name: title,
      output: null,
      datatype: "RAW",
    });
    check(job, "StartDocPrinter");
    try {
      check(startPage(device), "StartPagePrinter");
      const written = [0];
      check(write(device, bytes, bytes.length, written), "WritePrinter");
      if (written[0] !== bytes.length)
        throw new Error("Kiriman tiket tidak lengkap.");
      check(endPage(device), "EndPagePrinter");
      check(end(device), "EndDocPrinter");
      return job;
    } catch (error) {
      abort(device);
      throw error;
    }
  } finally {
    close(device);
  }
}
