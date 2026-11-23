import { SeverityNumber } from "@opentelemetry/api-logs";
import { OTLPLogExporter } from "@opentelemetry/exporter-logs-otlp-http";
import { resourceFromAttributes } from "@opentelemetry/resources";
import {
  BatchLogRecordProcessor,
  LoggerProvider,
} from "@opentelemetry/sdk-logs";

const posthogKey = process.env.NEXT_PUBLIC_POSTHOG_KEY;
const posthogHost = process.env.NEXT_PUBLIC_POSTHOG_HOST;

function warnAboutMissingConfiguration(variableName: string): void {
  if (process.env.NODE_ENV !== "production") {
    console.warn(
      `${variableName} variable required by PostHog is missing or un-configured, this causes events to be silently missed. This error stops appearing once ${variableName} is configured`,
    );
  }
}

if (!posthogKey) warnAboutMissingConfiguration("NEXT_PUBLIC_POSTHOG_KEY");
if (!posthogHost) warnAboutMissingConfiguration("NEXT_PUBLIC_POSTHOG_HOST");

const posthogLoggerProvider =
  posthogKey && posthogHost
    ? new LoggerProvider({
        resource: resourceFromAttributes({ "service.name": "biga-web" }),
        processors: [
          new BatchLogRecordProcessor({
            exporter: new OTLPLogExporter({
              url: `${posthogHost.replace(/\/+$/, "")}/i/v1/logs`,
              headers: {
                Authorization: `Bearer ${posthogKey}`,
                "Content-Type": "application/json",
              },
            }),
          }),
        ],
      })
    : null;

export const posthogLogger =
  posthogLoggerProvider?.getLogger("biga-posthog-logs");

export async function flushPosthogLogs(): Promise<void> {
  await posthogLoggerProvider?.forceFlush();
}

export { SeverityNumber };
