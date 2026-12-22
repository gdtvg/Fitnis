import type { Config } from "@netlify/functions";
import { handleWithExpress } from "../../server/netlify-handler.ts";

export default handleWithExpress;

export const config: Config = {
  path: "/api/gemini/*",
  method: "POST",
  // Function instances don't share memory, so the per-IP limit is enforced by Netlify too.
  rateLimit: {
    windowLimit: 24,
    windowSize: 60,
    aggregateBy: ["ip", "domain"],
  },
};
