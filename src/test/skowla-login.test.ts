import { describe, expect, it, vi } from "vitest";
import { authenticateSkowlaTeacher } from "@/lib/skowla-login.server";

function mockLogin(dashboard: string, loginStatus = 200) {
  return vi.fn<typeof fetch>()
    .mockResolvedValueOnce(new Response('<input name="_token" value="test-csrf">', { headers: { "set-cookie": "school_session=test; HttpOnly" } }))
    .mockResolvedValueOnce(new Response(JSON.stringify({ two_factor: false }), { status: loginStatus, headers: { "set-cookie": "school_session=authenticated; HttpOnly" } }))
    .mockResolvedValueOnce(new Response(dashboard));
}

describe("Skowla-only teacher authentication", () => {
  it("uses only Skowla and returns the authenticated teacher, without CBS or upstream cookies", async () => {
    const request = mockLogin('Papan Pemuka Guru <!--begin::Username--><div class="fw-bold">Roziah Binti Mahmud</div><!--end::Username-->');
    const result = await authenticateSkowlaTeacher("https://dev-api.skowla.com/api", "teacherTCH060@example.com", "test-password", request);
    expect(result).toEqual({ ok: true, teacher: { email: "teacherTCH060@example.com", name: "Roziah Binti Mahmud", shortName: "Cikgu Roziah" } });
    expect(request.mock.calls.map(([url]) => url)).toEqual([
      "https://dev-api.skowla.com/login", "https://dev-api.skowla.com/login", "https://dev-api.skowla.com/",
    ]);
    expect(request.mock.calls[1]?.[1]?.headers).toMatchObject({ Cookie: "school_session=test", "X-CSRF-TOKEN": "test-csrf" });
    expect(request.mock.calls[2]?.[1]?.headers).toEqual({ Cookie: "school_session=authenticated" });
  });

  it("rejects invalid teacher credentials", async () => {
    const request = mockLogin("", 422);
    expect(await authenticateSkowlaTeacher("https://dev-api.skowla.com/api", "teacherTCH060@example.com", "invalid", request)).toEqual({ ok: false, error: "Incorrect teacher email or password." });
    expect(request).toHaveBeenCalledTimes(2);
  });

  it("does not give teacher access to a non-teacher school account", async () => {
    const request = mockLogin("Parent Dashboard");
    const result = await authenticateSkowlaTeacher("https://dev-api.skowla.com/api", "parent@example.com", "test-password", request);
    expect(result.ok).toBe(false);
  });
});