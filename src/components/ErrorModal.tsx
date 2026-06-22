import React from "react";

import {
  ERROR_DRAGON_WIDTH,
  ERROR_DRAGON_TOP,
  ERROR_DRAGON_LEFT,
} from "../games/dragontower/constants";

interface ErrorModalProps {
  message: string;
}

const BASE = import.meta.env.BASE_URL;
const DRAGON_IMAGE = `${BASE}assets/dragontower/images/dragon-top.png`;

const ErrorModal: React.FC<ErrorModalProps> = ({ message }) => (
  <div
    style={{
      position: "absolute",
      inset: 0,
      zIndex: 9999,
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      background: "rgba(2, 12, 17, 0.9)",
      backdropFilter: "blur(6px)",
      borderRadius: 12,
    }}
  >
    <div
      style={{
        position: "relative",
        width: 290,
        marginTop: 80,
        background: "linear-gradient(170deg, #0d1f2b 0%, #091519 100%)",
        border: "1px solid rgba(234, 255, 0, 0.12)",
        borderRadius: 14,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        padding: "52px 28px 28px",
        fontFamily: "Poppins, sans-serif",
        boxShadow:
          "0 8px 48px rgba(0, 0, 0, 0.6), inset 0 1px 0 rgba(255,255,255,0.03)",
      }}
    >
      {/* Dragon */}
      <img
        src={DRAGON_IMAGE}
        alt=""
        style={{
          position: "absolute",
          top: ERROR_DRAGON_TOP,
          left: ERROR_DRAGON_LEFT,
          transform: "translateX(-50%)",
          width: ERROR_DRAGON_WIDTH,
          height: "auto",
          pointerEvents: "none",
        }}
      />

      {/* Title */}
      <p
        style={{
          margin: "0 0 6px",
          fontSize: 18,
          fontWeight: 700,
          color: "#EAFF00",
          textTransform: "uppercase",
          letterSpacing: 1.5,
        }}
      >
        Error
      </p>

      {/* Divider */}
      <div
        style={{
          width: "50%",
          height: 1,
          background:
            "linear-gradient(90deg, transparent, rgba(234,255,0,0.2), transparent)",
          marginBottom: 16,
        }}
      />

      {/* Message */}
      <p
        style={{
          margin: "0 0 24px",
          fontSize: 14,
          fontWeight: 500,
          color: "#8a9bae",
          textAlign: "center",
          wordBreak: "break-word",
          overflowWrap: "break-word",
          lineHeight: 1.55,
          maxWidth: "100%",
        }}
      >
        {message}
      </p>

      {/* Refresh button */}
      <button
        onClick={() => window.location.reload()}
        style={{
          padding: "10px 44px",
          borderRadius: 8,
          border: "none",
          background: "linear-gradient(135deg, #EAFF00, #c8d900)",
          color: "#0a1a10",
          fontFamily: "Poppins, sans-serif",
          fontWeight: 700,
          fontSize: 13,
          cursor: "pointer",
          textTransform: "uppercase",
          letterSpacing: 0.5,
          transition: "filter 0.15s",
        }}
        onMouseEnter={(e) => {
          e.currentTarget.style.filter = "brightness(1.1)";
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.filter = "none";
        }}
      >
        Retry
      </button>
    </div>
  </div>
);

export default ErrorModal;
