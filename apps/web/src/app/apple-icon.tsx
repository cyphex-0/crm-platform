import { ImageResponse } from "next/og";

export const size = {
  width: 180,
  height: 180,
};

export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "#1456DB",
        borderRadius: 36,
      }}
    >
      <svg viewBox="0 0 24 24" width="120" height="120" fill="none">
        <rect x="3" y="5" width="7" height="14" rx="1.5" fill="#F8FAFC" opacity="0.55" />
        <rect x="12" y="5" width="9" height="6" rx="1.5" fill="#F8FAFC" />
        <rect x="12" y="13" width="6" height="6" rx="1.5" fill="#F8FAFC" opacity="0.8" />
      </svg>
    </div>,
    {
      ...size,
    },
  );
}
