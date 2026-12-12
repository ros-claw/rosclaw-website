import { ImageResponse } from "next/og";
import path from "node:path";
import sharp from "sharp";

export const alt = "ROSClaw | Physical AI Infrastructure";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image() {
  const arm = await sharp(path.join(process.cwd(), "public/brand/robot-arm.webp"))
    .resize(1000).jpeg({ quality: 92 }).toBuffer();
  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", background: "#030405", color: "white" }}>
      <img width={885} height={590} alt="" src={`data:image/jpeg;base64,${arm.toString("base64")}`}
        style={{ position: "absolute", right: -105, top: 20 }} />
      <div style={{ position: "absolute", display: "flex", left: 418, top: 0, width: 220, height: 630, background: "linear-gradient(90deg, #030405, rgba(3,4,5,0))" }} />
      <div style={{ display: "flex", flexDirection: "column", padding: "65px 58px", lineHeight: 1.05, fontSize: 76, letterSpacing: -4, fontWeight: 700 }}>
        <span style={{ fontSize: 44, letterSpacing: -2, color: "#ff793e", marginBottom: 106 }}>ROSClaw</span>
        <span>Physical AI</span>
        <div style={{ display: "flex" }}><span>Infrastructure</span><span style={{ color: "#ff793e", marginLeft: -18 }}>.</span></div>
        <span style={{ fontSize: 25, color: "#c4c5c7", letterSpacing: 0, fontWeight: 400, marginTop: 136 }}>www.rosclaw.io</span>
      </div>
    </div>, size
  );
}
