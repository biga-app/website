import type { SessionPreflight } from "@biga/types/state";
import {
  decodeSession,
  PROTOBUF_TYPE,
  ROUTE_GET_SESSION_PATH,
  routePath,
} from "@biga/types/wire";
import { after } from "next/server";
import { cache } from "react";

import {
  flushPosthogLogs,
  posthogLogger,
  SeverityNumber,
} from "@/lib/posthog-logger";

const TIMEOUT_MS = 1500;

function serverOrigin(): string | null {
  const configured =
    process.env.BIGA_SERVER_URL ?? process.env.NEXT_PUBLIC_BIGA_API_URL;
  if (configured) return configured.replace(/\/+$/, "");
  return process.env.NODE_ENV === "development"
    ? "http://localhost:8080"
    : null;
}

async function fetchTitle(
  origin: string,
  sessionId: string,
): Promise<SessionPreflight> {
  const response = await fetch(
    `${origin}${routePath(ROUTE_GET_SESSION_PATH, { id: sessionId })}`,
    {
      headers: { Accept: PROTOBUF_TYPE },
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    },
  );
  if (response.status === 404) return { status: "missing" };
  if (!response.ok) return { status: "unknown" };
  const session = decodeSession(new Uint8Array(await response.arrayBuffer()));
  return { status: "found", title: session.title || `Session ${sessionId}` };
}

export const preflightSession = cache(
  async (sessionId: string): Promise<SessionPreflight> => {
    after(flushPosthogLogs);
    const origin = serverOrigin();
    if (!origin) {
      posthogLogger?.emit({
        body: "Session preflight skipped because the viewer API is unavailable",
        severityNumber: SeverityNumber.WARN,
        attributes: { outcome: "viewer_api_unavailable" },
      });
      return { status: "unknown" };
    }

    try {
      const result = await fetchTitle(origin, sessionId);
      posthogLogger?.emit({
        body: "Session preflight completed",
        severityNumber: SeverityNumber.INFO,
        attributes: { outcome: result.status },
      });
      return result;
    } catch {
      posthogLogger?.emit({
        body: "Session preflight request failed",
        severityNumber: SeverityNumber.WARN,
        attributes: { outcome: "request_failed" },
      });
      return { status: "unknown" };
    }
  },
);
