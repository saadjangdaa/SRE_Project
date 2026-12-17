"use client";
import { useState } from "react";

type Result = { face_shape: string; suggestions: { style: string; why: string; service_keyword: string }[]; note?: string };
const SHAPES = ["oval", "round", "square", "oblong", "heart", "diamond"];

async function toJpeg(file: File): Promise<string> {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, 768 / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = bmp.width * scale; c.height = bmp.height * scale;
  c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
  return c.toDataURL("image/jpeg", 0.8).split(",")[1];
}

export default function StyleAssistant() {
  const [consent, setConsent] = useState(false);
  const [shape, setShape] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [res, setRes] = useState<Result | null>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  async function go() {
    setBusy(true); setErr(""); setRes(null);
    try {
      const body = file ? { image: await toJpeg(file), media_type: "image/jpeg" } : { face_shape: shape };
      const r = await fetch("/api/ai/style", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error);
      setRes(j);
    } catch (e) { setErr(e instanceof Error ? e.message : "Something went wrong"); }
    setBusy(false);
  }
  return (
    <div className="space-y-4">
      <div className="card space-y-3">
        <div><label className="label">Upload a front-facing photo</label><input type="file" accept="image/jpeg,image/png" onChange={(e) => { setFile(e.target.files?.[0] ?? null); setShape(""); }} /></div>
        <label className="flex items-start gap-2 text-xs text-slate-600"><input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />I agree to send this photo to the AI service for analysis. It is not stored by Trimly AI.</label>
        <p className="text-center text-xs text-slate-400">— or —</p>
        <div><label className="label">Choose your face shape</label>
          <select className="input max-w-xs" value={shape} onChange={(e) => { setShape(e.target.value); setFile(null); }}><option value="">Select…</option>{SHAPES.map((s) => <option key={s}>{s}</option>)}</select></div>
        <button className="btn-primary" disabled={busy || (file ? !consent : !shape)} onClick={go}>{busy ? "Thinking…" : "Suggest styles"}</button>
        {err && <p role="alert" className="text-sm text-red-600">{err}</p>}
      </div>
      {res && (
        <div className="card space-y-3">
          <p>Face shape: <b>{res.face_shape}</b></p>
          {res.note && <p className="text-sm text-slate-500">{res.note}</p>}
          {res.suggestions.map((s) => (<div key={s.style} className="rounded-lg bg-slate-50 p-3"><b>{s.style}</b><p className="text-sm text-slate-600">{s.why}</p></div>))}
          <a className="btn-primary" href="/customer">Find a barber for this</a>
        </div>
      )}
    </div>
  );
}
