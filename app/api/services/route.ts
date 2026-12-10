import { asc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { services } from "@/lib/schema";
import { respond } from "@/lib/http";
export const GET = () =>
  respond(() =>
    db
      .select()
      .from(services)
      .where(eq(services.active, true))
      .orderBy(asc(services.id)),
  );
