// Firebase ID token check + best-effort per-user rate limit for AI endpoints.
import { initializeApp, getApps } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import config from "../firebase-applet-config.json" with { type: "json" };

const { projectId } = config;
const hits = new Map(); // per server instance only; use a shared store for a hard quota

export async function authorize(authorization = "") {
  const token = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
  if (!token) return { status: 401, error: "Sign-in required" };
  let uid;
  try {
    if (!getApps().length) initializeApp({ projectId });
    ({ uid } = await getAuth().verifyIdToken(token));
  } catch {
    return { status: 401, error: "Invalid session" };
  }
  const now = Date.now();
  const recent = (hits.get(uid) || []).filter((t) => now - t < 60_000);
  if (recent.length >= 20) return { status: 429, error: "Too many requests" };
  hits.set(uid, [...recent, now]);
  return { status: 200, uid };
}
