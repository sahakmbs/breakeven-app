import { ImageResponse } from "next/og";

export const alt = "Breakeven Events: Get sponsors for your event. Break even.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OgImage() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "center", padding: 80, background: "linear-gradient(135deg,#f0fdfa,#ffffff)", fontFamily: "sans-serif" }}>
        <div style={{ fontSize: 34, color: "#0f766e", fontWeight: 700 }}>Breakeven Events</div>
        <div style={{ fontSize: 76, fontWeight: 800, color: "#0f172a", marginTop: 24, lineHeight: 1.1 }}>Get sponsors for your event.</div>
        <div style={{ fontSize: 38, color: "#475569", marginTop: 28 }}>We find brands that fit. You approve. We send.</div>
      </div>
    ),
    size,
  );
}
