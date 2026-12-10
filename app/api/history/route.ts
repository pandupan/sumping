import { history, historyParams } from "@/lib/history";
import { respond } from "@/lib/http";
export const GET = (req: Request) =>
  respond(() =>
    history(
      historyParams.parse(Object.fromEntries(new URL(req.url).searchParams)),
    ),
  );
