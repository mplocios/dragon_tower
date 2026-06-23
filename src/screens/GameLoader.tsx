import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

const API_URL = import.meta.env.VITE_API_URL as string;

export const GameLoader = () => {
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    fetch(`${API_URL}/get_session_id`)
      .then((res) => {
        if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
        return res.json();
      })
      .then((data) => {
        if (cancelled) return;
        const token = typeof data === "string"
          ? data
          : data?.session_id ?? data?.sessionId ?? data?.gameToken ?? data?.token;
        if (!token) {
          setError("Failed to get session. Please try again.");
          return;
        }
        navigate(`/?gameToken=${encodeURIComponent(token)}`, { replace: true });
      })
      .catch(() => {
        if (!cancelled) setError("Unable to connect. Please try again.");
      });

    return () => { cancelled = true; };
  }, [navigate]);

  return (
    <div
      style={{
        width: "100vw",
        height: "100vh",
        background: "#02131b",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        flexDirection: "column",
        fontFamily: "Poppins, sans-serif",
        gap: 16,
      }}
    >
      {error ? (
        <>
          <p style={{ color: "#EAFF00", fontSize: 16, fontWeight: 600 }}>{error}</p>
          <button
            onClick={() => window.location.reload()}
            style={{
              padding: "10px 36px",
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
            }}
          >
            Retry
          </button>
        </>
      ) : (
        <p style={{ color: "#e2e8f0", fontSize: 16 }}>Loading...</p>
      )}
    </div>
  );
};
