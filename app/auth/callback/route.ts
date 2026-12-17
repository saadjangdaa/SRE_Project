import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

/** Email confirmation lands here with ?code=...; exchange it for a session. */
export async function GET(request: NextRequest) {
  const { origin, searchParams } = request.nextUrl;
  const code = searchParams.get("code");
  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(`${origin}/customer`);
  }
  // Link opened in another browser/device or already used: the email is confirmed, so just log in.
  return NextResponse.redirect(`${origin}/login?confirmed=1`);
}
