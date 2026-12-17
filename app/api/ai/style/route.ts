import { NextResponse } from "next/server";
import { z } from "zod";
import { askStructured } from "@/lib/ai";
import { createClient } from "@/lib/supabase/server";

const Result = z.object({
  face_shape: z.enum(["oval", "round", "square", "oblong", "heart", "diamond", "unknown"]),
  suggestions: z.array(z.object({ style: z.string(), why: z.string(), service_keyword: z.string() })).min(1).max(4),
  note: z.string().optional(),
});
const Body = z.object({
  image: z.string().max(4_000_000).optional(),       // base64 JPEG/PNG, not stored
  media_type: z.enum(["image/jpeg", "image/png"]).optional(),
  face_shape: z.enum(["oval", "round", "square", "oblong", "heart", "diamond"]).optional(),
  hair: z.string().max(100).optional(),
});

export async function POST(req: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  const body = Body.safeParse(await req.json().catch(() => null));
  if (!body.success || (!body.data.image && !body.data.face_shape)) return NextResponse.json({ error: "Send a photo or choose a face shape" }, { status: 400 });

  const content: unknown[] = [];
  if (body.data.image) content.push({ type: "image", source: { type: "base64", media_type: body.data.media_type ?? "image/jpeg", data: body.data.image } });
  content.push({ type: "text", text: body.data.image
    ? `Look at the face in the photo, decide the face shape and suggest haircut/beard styles.${body.data.hair ? ` Hair: ${body.data.hair}.` : ""} If no clear face is visible, use face_shape "unknown" and explain in note.`
    : `Face shape: ${body.data.face_shape}.${body.data.hair ? ` Hair: ${body.data.hair}.` : ""} Suggest haircut/beard styles.` });
  try {
    const out = await askStructured({
      system: "You are a barber style advisor. Be practical and kind. Never comment on attractiveness, age, ethnicity or health. service_keyword is one short word a barber menu would use (haircut, fade, beard, trim, shave).",
      content, toolName: "style_advice", schema: Result,
      inputSchema: {
        type: "object", required: ["face_shape", "suggestions"],
        properties: {
          face_shape: { type: "string", enum: ["oval", "round", "square", "oblong", "heart", "diamond", "unknown"] },
          suggestions: { type: "array", items: { type: "object", required: ["style", "why", "service_keyword"], properties: { style: { type: "string" }, why: { type: "string" }, service_keyword: { type: "string" } } } },
          note: { type: "string" },
        },
      },
    });
    return NextResponse.json(out);
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "AI failed" }, { status: 502 });
  }
}
