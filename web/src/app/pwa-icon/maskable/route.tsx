import { ImageResponse } from "next/og";

// Ícone adaptativo (maskable) para Android: fundo 100% preenchido e desenho dentro da safe zone central.
export async function GET() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "linear-gradient(135deg, #1E40AF 0%, #1D4ED8 55%, #0F172A 100%)",
        }}
      >
        <svg width="320" height="320" viewBox="0 0 512 512" fill="none">
          <polygon points="256,84 424,172 256,260 88,172" fill="#FBBF24" />
          <polygon points="88,172 256,260 256,436 88,348" fill="#F59E0B" />
          <polygon points="424,172 256,260 256,436 424,348" fill="#D97706" />
          <path
            d="M172 128 L340 216"
            stroke="#FEF3C7"
            strokeWidth="30"
            strokeLinecap="round"
          />
          <circle cx="392" cy="384" r="76" fill="#0F172A" />
          <circle cx="392" cy="384" r="62" fill="#10B981" />
          <path
            d="M362 384 L382 404 L424 362"
            stroke="#FFFFFF"
            strokeWidth="18"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>
    ),
    { width: 512, height: 512 },
  );
}
