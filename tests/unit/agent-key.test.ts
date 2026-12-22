import { afterEach, describe, expect, it, vi } from "vitest";
import { isAgentRequest } from "@/lib/agent/api-key";

const request = (authorization?: string) => new Request("http://localhost/api/agent/applications", { headers: authorization ? { authorization } : {} });

describe("ключ агента", () => {
  afterEach(() => { vi.unstubAllEnvs(); });
  it.each(["old-agent-key-0123456789abcdef", "new-agent-key-0123456789abcdef"])("при смене работают оба: %s", (key) => expect(isAgentRequest(request(`Bearer ${key}`))).toBe(true));
  it.each([undefined, "Bearer wrong", "Bearer ", "Basic old-agent-key-0123456789abcdef", "Bearer old-agent-key-0123456789abcdef,new-agent-key-0123456789abcdef"])("чужой запрос: %s", (header) => expect(isAgentRequest(request(header))).toBe(false));
  it("короткий ключ не принимается", () => { vi.stubEnv("AGENT_API_KEY", "short"); expect(isAgentRequest(request("Bearer short"))).toBe(false); });
  it("без ключа в окружении закрыто для всех", () => { vi.stubEnv("AGENT_API_KEY", ""); expect(isAgentRequest(request("Bearer old-agent-key-0123456789abcdef"))).toBe(false); });
});
