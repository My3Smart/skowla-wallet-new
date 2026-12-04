export type TeacherLoginResult =
  | { ok: true; teacher: { email: string; name: string; shortName: string } }
  | { ok: false; error: string };

/** Cookies stay within this login attempt; never return upstream sessions to the browser. */
export async function authenticateSkowlaTeacher(
  base: string,
  email: string,
  password: string,
  request: typeof fetch = fetch,
): Promise<TeacherLoginResult> {
  const origin = new URL(base).origin;
  if (!origin.startsWith("https://")) return { ok: false, error: "Teacher login service is not configured." };
  const cookies = new Map<string, string>();
  function captureCookies(headers: Headers) {
    const entries = headers.getSetCookie?.() ?? (headers.get("set-cookie")?.split(/,(?=\s*[^;,=]+=[^;,]*)/) ?? []);
    for (const entry of entries) {
      const pair = entry.split(";")[0]?.trim();
      const separator = pair?.indexOf("=") ?? -1;
      if (pair && separator > 0) cookies.set(pair.slice(0, separator), pair);
    }
  }
  const cookieHeader = () => Array.from(cookies.values()).join("; ");
  const unavailable = { ok: false as const, error: "Unable to connect to Skowla. Please try again." };
  try {
    const page = await request(`${origin}/login`, { redirect: "manual", signal: AbortSignal.timeout(15000) });
    if (!page.ok) return unavailable;
    captureCookies(page.headers);
    const html = await page.text();
    const input = html.match(/<input\b[^>]*\bname=["']_token["'][^>]*>/i)?.[0];
    const csrf = input?.match(/\bvalue=["']([^"']+)["']/i)?.[1];
    if (!csrf || !cookies.size) return unavailable;
    const login = await request(`${origin}/login`, {
      method: "POST",
      redirect: "manual",
      signal: AbortSignal.timeout(15000),
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        "X-Requested-With": "XMLHttpRequest",
        "X-CSRF-TOKEN": csrf,
        Cookie: cookieHeader(),
        Origin: origin,
      },
      body: JSON.stringify({ email: email.trim(), password, _token: csrf }),
    });
    if (login.status === 422 || login.status === 401) return { ok: false, error: "Incorrect teacher email or password." };
    if (login.status === 429) return { ok: false, error: "Too many login attempts. Please wait before trying again." };
    if (!login.ok) return unavailable;
    const result = await login.json() as { two_factor?: boolean };
    if (result.two_factor !== false) return { ok: false, error: "This account requires additional verification on Skowla." };
    captureCookies(login.headers);
    const profile = await request(`${origin}/`, {
      redirect: "manual",
      headers: { Cookie: cookieHeader() },
      signal: AbortSignal.timeout(15000),
    });
    if (!profile.ok) return unavailable;
    const dashboard = await profile.text();
    // A successful school login alone is insufficient: require the teacher dashboard.
    if (!/Papan Pemuka Guru|Teacher Dashboard/i.test(dashboard)) return { ok: false, error: "This account is not registered as a Skowla teacher." };
    const section = dashboard.match(/<!--begin::Username-->([\s\S]*?)<!--end::Username-->/)?.[1];
    const name = section?.match(/<div\b[^>]*class=["'][^"']*fw-bold[^"']*["'][^>]*>([^<]+)/)?.[1]?.trim();
    if (!name) return unavailable;
    return { ok: true, teacher: { email: email.trim(), name, shortName: `Cikgu ${name.split(/\s+/)[0] ?? name}` } };
  } catch {
    return unavailable;
  }
}