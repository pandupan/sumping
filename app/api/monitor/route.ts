import { monitorState } from "@/lib/queue";
import { respond } from "@/lib/http";
export const GET = () => respond(monitorState);
