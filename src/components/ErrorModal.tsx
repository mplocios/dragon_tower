import React from "react";

interface ErrorModalProps {
  message: string;
}

const BASE = import.meta.env.BASE_URL;
const BG_IMAGE = `${BASE}assets/dragontower/images/result_background_1.png`;

const ErrorModal: React.FC<ErrorModalProps> = ({ message }) => (
  <div
    style={{
      position: "absolute",
      inset: 0,
      zIndex: 9999,
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      background: "rgba(0,0,0,0.85)",
      borderRadius: 12,
    }}
  >
    <div
      style={{
        position: "relative",
        width: 340,
        minHeight: 340,
        backgroundImage: `url("${BG_IMAGE}")`,
        backgroundSize: "100% 100%",
        backgroundRepeat: "no-repeat",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        padding: "36px 32px",
        fontFamily: "Poppins, sans-serif",
      }}
    >
      <p
        style={{
          margin: "0 0 10px",
          fontSize: 24,
          fontWeight: 800,
          color: "#e89010",
          textTransform: "uppercase",
          letterSpacing: 1.5,
        }}
      >
        Error
      </p>
      <div
        style={{
          width: "70%",
          height: 1,
          background: "linear-gradient(90deg, transparent, rgba(232,144,16,0.4), transparent)",
          marginBottom: 16,
        }}
      />
      <p
        style={{
          margin: "0 0 28px",
          fontSize: 16,
          fontWeight: 500,
          color: "#b0b8c4",
          textAlign: "center",
          wordBreak: "break-word",
          overflowWrap: "break-word",
          lineHeight: 1.5,
          maxWidth: "100%",
        }}
      >
        {message}
      </p>
      <button
        onClick={() => window.location.reload()}
        style={{
          padding: "10px 44px",
          borderRadius: 6,
          border: "1px solid rgba(232,144,16,0.5)",
          background: "linear-gradient(180deg, rgba(232,144,16,0.25) 0%, rgba(180,100,10,0.15) 100%)",
          color: "#e89010",
          fontFamily: "Poppins, sans-serif",
          fontWeight: 700,
          fontSize: 15,
          cursor: "pointer",
          textTransform: "uppercase",
          letterSpacing: 0.5,
        }}
      >
        Refresh
      </button>
    </div>
  </div>
);

export default ErrorModal;
