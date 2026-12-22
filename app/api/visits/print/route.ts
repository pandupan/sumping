export const POST = () =>
  Response.json(
    { message: "Muat ulang Sumping untuk mencetak lewat penghubung loket." },
    { status: 410 },
  );
