// Preserve the v10 collection and tracing defaults while using Sentry v11.
// In particular, do not opt users into cookie, body or AI content collection.
export const sentryCompatibilityOptions = {
  traceLifecycle: "static" as const,
  attachStacktrace: false,
  beforeSendLog: () => null,
  beforeSendMetric: () => null,
  dataCollection: {
    userInfo: false,
    cookies: false,
    httpHeaders: {
      request: { deny: ["forwarded", "-ip", "remote-", "via", "-user"] },
      response: { deny: ["forwarded", "-ip", "remote-", "via", "-user"] },
    },
    httpBodies: [],
    urlQueryParams: { deny: ["forwarded", "-ip", "remote-", "via", "-user"] },
    genAI: { inputs: false, outputs: false },
    databaseQueryData: false,
    graphQL: { document: false, variables: false },
    frameContextLines: 7,
  },
};
