import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { authenticateSkowlaTeacher } from "./skowla-login.server";

export const loginTeacherSkowla = createServerFn({ method: "POST" })
  .inputValidator((input) => z.object({ email: z.string().trim().email().max(255), password: z.string().min(1).max(255) }).parse(input))
  .handler(async ({ data }) => authenticateSkowlaTeacher(
    process.env["SKOWLA_API_URL"] ?? "https://dev-api.skowla.com/api",
    data.email,
    data.password,
  ));