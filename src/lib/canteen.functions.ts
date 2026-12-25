import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

export interface CanteenProduct {
  product_id: number;
  product_template_id: number;
  name: string;
  price: number;
  image?: string | null;
  stock_quantity: number;
  reserved_quantity: number;
  available_quantity: number;
  is_available: boolean;
}

export interface CanteenInfo {
  id: number;
  name: string;
  code: string;
  opening_time: string | null;
  closing_time: string | null;
  preorder_cutoff_time: string | null;
  preorder_enabled: boolean;
}

export interface CanteenMenuResult {
  success: boolean;
  message?: string;
  student?: {
    id: number;
    name: string;
    school_id: number;
  };
  canteen?: CanteenInfo;
  products?: CanteenProduct[];
}

export const getCanteenMenu = createServerFn({
  method: "POST",
})
  .inputValidator((d) =>
    z.object({
      token: z.string().min(1).max(4000),
      childId: z.string().min(1).max(100),
    }).parse(d),
  )
  .handler(async ({ data }): Promise<CanteenMenuResult> => {
    const baseUrl = (
      process.env["SKOWLA_CANTEEN_API_URL"] ??
      process.env["SKOWLA_API_URL"] ??
      "https://dev-api.skowla.com/api"
    ).replace(/\/+$/, "");

    try {
      const response = await fetch(
        `${baseUrl}/ewallet/canteen/menu?child_id=${encodeURIComponent(data.childId)}`,
        {
          method: "GET",
          headers: {
            Accept: "application/json",
            Authorization: `Bearer ${data.token}`,
          },
        },
      );

      const result = await response.json().catch(() => null);

      if (!response.ok || !result?.success) {
        return {
          success: false,
          message:
            result?.message ??
            `Unable to retrieve canteen menu (${response.status}).`,
        };
      }

      return result as CanteenMenuResult;
    } catch {
      return {
        success: false,
        message: "Unable to connect to the canteen service.",
      };
    }
  });