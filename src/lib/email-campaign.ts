import { functionCall } from "@/lib/function-call";

export async function campaignCall(action: string, data: Record<string, unknown> = {}) {
  return functionCall("email-campaign", { action, data }, ["stats", "list", "detail", "preview"].includes(action));
}