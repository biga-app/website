import posthog from "posthog-js";

const apiKey = process.env.NEXT_PUBLIC_POSTHOG_KEY;
const apiHost = process.env.NEXT_PUBLIC_POSTHOG_HOST;

function dashboardHost(host: string): string {
  return host.replace(".i.posthog.com", ".posthog.com");
}

if (apiKey && apiHost) {
  posthog.init(apiKey, {
    api_host: "/relay",
    ui_host: dashboardHost(apiHost),
    capture_exceptions: {
      capture_unhandled_errors: true,
      capture_unhandled_rejections: true,
      capture_console_errors: false,
    },
  });
} else if (process.env.NODE_ENV !== "production") {
  const missingVariable = apiKey
    ? "NEXT_PUBLIC_POSTHOG_HOST"
    : "NEXT_PUBLIC_POSTHOG_KEY";
  throw new Error(
    `${missingVariable} variable required by PostHog is missing or un-configured, this causes events to be silently missed. This error stops appearing once ${missingVariable} is configured`,
  );
}
