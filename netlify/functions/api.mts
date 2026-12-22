import type { Config } from "@netlify/functions";
import { handleWithExpress } from "../../server/netlify-handler.ts";

export default handleWithExpress;

export const config: Config = {
  path: ["/api/health", "/api/leaderboard"],
};
