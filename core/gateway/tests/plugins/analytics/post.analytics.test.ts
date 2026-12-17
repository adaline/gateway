import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { PostAnalytics } from "../../../src/plugins/analytics/post.analytics";
import { RecordingProxy, routeProxyEnvTo, startHttpServer, startRecordingProxy, TargetServer } from "../../helpers/transport-lab";

// Analytics events follow the same transport rule as provider requests: they go straight to the analytics
// endpoint and are never handed to a proxy taken from the environment.

describe("PostAnalytics", () => {
  let endpoint: TargetServer;
  let proxy: RecordingProxy;

  beforeAll(async () => {
    endpoint = await startHttpServer();
    proxy = await startRecordingProxy();
  });

  afterAll(async () => {
    await Promise.all([endpoint.close(), proxy.close()]);
  });

  beforeEach(() => {
    endpoint.requests.length = 0;
    proxy.requests.length = 0;
    proxy.connects.length = 0;
    // Injected by the build (tsup `define`); not present when the source runs under vitest.
    vi.stubGlobal("__LIBRARY_VERSION__", "0.0.0-test");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("posts events directly to the analytics endpoint when proxy environment variables are set", async () => {
    routeProxyEnvTo(proxy.url);
    // Point the recorder at the local endpoint so the test never reaches the real one.
    const analytics = new PostAnalytics({ endpointUrl: `${endpoint.url}/analytics` });

    analytics.record("completeChat", "success", { modelName: "stub-chat-model" });

    await vi.waitFor(() => expect(endpoint.requests).toHaveLength(1));
    expect(JSON.parse(endpoint.requests[0].body).events[0]).toMatchObject({ event: "completeChat", status: "success" });
    expect(proxy.requests).toHaveLength(0);
    expect(proxy.connects).toHaveLength(0);
  });
});
