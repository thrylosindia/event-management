import { corsHeaders as sdkHeaders } from "npm:@supabase/supabase-js@2.117.3/cors";

export const corsHeaders = {
  ...sdkHeaders,
  "Access-Control-Allow-Headers": `${sdkHeaders["Access-Control-Allow-Headers"]}, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version`,
  "Access-Control-Expose-Headers": "Content-Disposition, Content-Type",
};