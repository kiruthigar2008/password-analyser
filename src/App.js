import { useState, useEffect, useCallback } from "react";

// ── Strength Analysis Engine ─────────────────────────────────────
function analyzePassword(pwd) {
  if (!pwd) return null;

  const checks = {
    length: pwd.length >= 12,
    longLength: pwd.length >= 16,
    uppercase: /[A-Z]/.test(pwd),
    lowercase: /[a-z]/.test(pwd),
    digits: /[0-9]/.test(pwd),
    symbols: /[^A-Za-z0-9]/.test(pwd),
    noRepeats: !/(.)\1{2,}/.test(pwd),
    noCommonSeq: !/(?:012|123|234|345|456|567|678|789|890|abc|bcd|cde|qwerty|asdf)/i.test(pwd),
  };

  const commonPasswords = ["password","123456","qwerty","letmein","admin","welcome","monkey","dragon","iloveyou","sunshine"];
  const isCommon = commonPasswords.some(p => pwd.toLowerCase().includes(p));

  // Entropy calculation
  let charsetSize = 0;
  if (/[a-z]/.test(pwd)) charsetSize += 26;
  if (/[A-Z]/.test(pwd)) charsetSize += 26;
  if (/[0-9]/.test(pwd)) charsetSize += 10;
  if (/[^A-Za-z0-9]/.test(pwd)) charsetSize += 32;
  const entropy = charsetSize > 0 ? Math.round(pwd.length * Math.log2(charsetSize)) : 0;

  // Score
  let score = 0;
  if (checks.length) score += 20;
  if (checks.longLength) score += 10;
  if (checks.uppercase) score += 15;
  if (checks.lowercase) score += 15;
  if (checks.digits) score += 15;
  if (checks.symbols) score += 20;
  if (checks.noRepeats) score += 5;
  if (checks.noCommonSeq) score += 5;
  if (isCommon) score = Math.min(score, 20);
  if (pwd.length < 6) score = Math.min(score, 10);

  score = Math.min(score, 100);

  let label, color, bg;
  if (score < 25) { label = "CRITICAL"; color = "#ff2d2d"; bg = "rgba(255,45,45,0.08)"; }
  else if (score < 50) { label = "WEAK"; color = "#ff8c00"; bg = "rgba(255,140,0,0.08)"; }
  else if (score < 75) { label = "MODERATE"; color = "#ffd700"; bg = "rgba(255,215,0,0.08)"; }
  else if (score < 90) { label = "STRONG"; color = "#00e676"; bg = "rgba(0,230,118,0.08)"; }
  else { label = "FORTRESS"; color = "#00e5ff"; bg = "rgba(0,229,255,0.08)"; }

  // Crack time estimate
  const guessesPerSec = 1e10;
  const combinations = Math.pow(charsetSize, pwd.length);
  const seconds = combinations / guessesPerSec / 2;
  let crackTime;
  if (seconds < 1) crackTime = "instantly";
  else if (seconds < 60) crackTime = `${Math.round(seconds)}s`;
  else if (seconds < 3600) crackTime = `${Math.round(seconds/60)} min`;
  else if (seconds < 86400) crackTime = `${Math.round(seconds/3600)} hrs`;
  else if (seconds < 31536000) crackTime = `${Math.round(seconds/86400)} days`;
  else if (seconds < 31536000*100) crackTime = `${Math.round(seconds/31536000)} yrs`;
  else crackTime = "centuries";

  const missing = [];
  if (!checks.length) missing.push("12+ characters");
  if (!checks.uppercase) missing.push("uppercase letter");
  if (!checks.lowercase) missing.push("lowercase letter");
  if (!checks.digits) missing.push("number");
  if (!checks.symbols) missing.push("symbol (!@#$...)");
  if (isCommon) missing.push("avoid common words");

  return { score, label, color, bg, entropy, crackTime, checks, missing, isCommon, charsetSize };
}

// ── Password Generator ───────────────────────────────────────────
function generatePassword(length = 16) {
  const upper = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  const lower = "abcdefghijklmnopqrstuvwxyz";
  const digits = "0123456789";
  const syms = "!@#$%^&*()-_=+[]{}|;:,.<>?";
  const all = upper + lower + digits + syms;
  let pwd = [
    upper[Math.floor(Math.random() * upper.length)],
    lower[Math.floor(Math.random() * lower.length)],
    digits[Math.floor(Math.random() * digits.length)],
    syms[Math.floor(Math.random() * syms.length)],
  ];
  for (let i = 4; i < length; i++) {
    pwd.push(all[Math.floor(Math.random() * all.length)]);
  }
  return pwd.sort(() => Math.random() - 0.5).join("");
}

// ── Main Component ───────────────────────────────────────────────
export default function PasswordAnalyzer() {
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [analysis, setAnalysis] = useState(null);
  const [suggestions, setSuggestions] = useState([]);
  const [copied, setCopied] = useState(null);
  const [history, setHistory] = useState([]);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [genLength, setGenLength] = useState(16);
  const [tick, setTick] = useState(0);

  // Blinking cursor effect
  useEffect(() => {
    const t = setInterval(() => setTick(x => x + 1), 530);
    return () => clearInterval(t);
  }, []);

  // Load history from storage
  useEffect(() => {
    (async () => {
      try {
        const r = await window.storage.get("pwd_history");
        if (r) setHistory(JSON.parse(r.value));
      } catch {}
    })();
  }, []);

  useEffect(() => {
    setAnalysis(analyzePassword(password));
  }, [password]);

  const handleGenerate = useCallback(() => {
    const variants = Array.from({ length: 4 }, () => generatePassword(genLength));
    setSuggestions(variants);
  }, [genLength]);

  const saveToHistory = useCallback(async (pwd) => {
    if (!pwd || pwd.length < 4) return;
    const entry = { pwd: pwd.slice(0, 3) + "*".repeat(Math.max(0, pwd.length - 3)), time: new Date().toLocaleTimeString(), score: analyzePassword(pwd)?.score ?? 0 };
    const updated = [entry, ...history].slice(0, 8);
    setHistory(updated);
    try { await window.storage.set("pwd_history", JSON.stringify(updated)); } catch {}
  }, [history]);

  const copyToClipboard = useCallback(async (text, id) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(id);
      setTimeout(() => setCopied(null), 1500);
    } catch {}
  }, []);

  const useSuggestion = (s) => {
    setPassword(s);
    setSuggestions([]);
    saveToHistory(s);
  };

  const scoreColor = analysis?.color ?? "#444";
  const scoreVal = analysis?.score ?? 0;

  return (
    <div style={{
      minHeight: "100vh", background: "#0a0c0f",
      fontFamily: "'JetBrains Mono', 'Fira Code', 'Courier New', monospace",
      color: "#c9d1d9", display: "flex", flexDirection: "column", alignItems: "center",
      padding: "2rem 1rem", boxSizing: "border-box",
    }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@300;400;600;700&display=swap');
        * { box-sizing: border-box; }
        ::-webkit-scrollbar { width: 4px; }
        ::-webkit-scrollbar-track { background: #0a0c0f; }
        ::-webkit-scrollbar-thumb { background: #30363d; border-radius: 2px; }
        .glow { text-shadow: 0 0 12px currentColor; }
        .card {
          background: #0d1117;
          border: 1px solid #21262d;
          border-radius: 8px;
          padding: 1.5rem;
          width: 100%;
          max-width: 600px;
          margin-bottom: 1rem;
          position: relative;
          overflow: hidden;
        }
        .card::before {
          content: '';
          position: absolute;
          top: 0; left: 0; right: 0;
          height: 1px;
          background: linear-gradient(90deg, transparent, #00e5ff33, transparent);
        }
        .input-field {
          width: 100%;
          background: #010409;
          border: 1px solid #30363d;
          border-radius: 6px;
          color: #00e5ff;
          font-family: inherit;
          font-size: 1rem;
          padding: 0.75rem 3rem 0.75rem 1rem;
          outline: none;
          letter-spacing: 0.08em;
          transition: border-color 0.2s;
        }
        .input-field:focus { border-color: #00e5ff55; box-shadow: 0 0 0 2px #00e5ff11; }
        .btn {
          background: transparent;
          border: 1px solid #30363d;
          border-radius: 6px;
          color: #8b949e;
          font-family: inherit;
          font-size: 0.75rem;
          padding: 0.4rem 0.9rem;
          cursor: pointer;
          transition: all 0.2s;
          letter-spacing: 0.05em;
        }
        .btn:hover { border-color: #00e5ff55; color: #00e5ff; background: #00e5ff08; }
        .btn-accent {
          border-color: #00e5ff44;
          color: #00e5ff;
          background: #00e5ff0a;
        }
        .btn-accent:hover { background: #00e5ff18; box-shadow: 0 0 12px #00e5ff22; }
        .check-row { display: flex; align-items: center; gap: 0.5rem; margin: 0.3rem 0; font-size: 0.78rem; }
        .check-icon { font-size: 0.9rem; width: 1.2rem; }
        .suggestion-card {
          background: #010409;
          border: 1px solid #21262d;
          border-radius: 6px;
          padding: 0.65rem 1rem;
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin: 0.4rem 0;
          cursor: pointer;
          transition: all 0.2s;
          font-size: 0.82rem;
        }
        .suggestion-card:hover { border-color: #00e5ff44; background: #00e5ff06; }
        .bar-segment {
          height: 4px;
          border-radius: 2px;
          transition: background 0.4s, width 0.6s;
        }
        .history-row {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 0.4rem 0;
          border-bottom: 1px solid #21262d;
          font-size: 0.75rem;
        }
        .history-row:last-child { border-bottom: none; }
        .tag {
          font-size: 0.65rem;
          padding: 0.15rem 0.5rem;
          border-radius: 3px;
          letter-spacing: 0.07em;
          font-weight: 600;
        }
        input[type=range] {
          -webkit-appearance: none;
          width: 100%;
          height: 4px;
          border-radius: 2px;
          background: #21262d;
          outline: none;
        }
        input[type=range]::-webkit-slider-thumb {
          -webkit-appearance: none;
          width: 14px; height: 14px;
          border-radius: 50%;
          background: #00e5ff;
          cursor: pointer;
          box-shadow: 0 0 8px #00e5ff66;
        }
      `}</style>

      {/* Header */}
      <div style={{ textAlign: "center", marginBottom: "1.5rem", maxWidth: 600, width: "100%" }}>
        <div style={{ fontSize: "0.7rem", color: "#00e5ff", letterSpacing: "0.3em", marginBottom: "0.4rem", opacity: 0.7 }}>
          SECURITY TOOLKIT v2.4.1
        </div>
        <h1 style={{ margin: 0, fontSize: "clamp(1.4rem, 4vw, 2rem)", fontWeight: 700, color: "#e6edf3", letterSpacing: "-0.02em" }}>
          PASSWORD <span style={{ color: "#00e5ff" }} className="glow">ANALYZER</span>
        </h1>
        <div style={{ marginTop: "0.4rem", fontSize: "0.72rem", color: "#484f58", letterSpacing: "0.1em" }}>
          EVALUATE · STRENGTHEN · PROTECT
        </div>
      </div>

      {/* Input Card */}
      <div className="card">
        <div style={{ fontSize: "0.65rem", color: "#484f58", letterSpacing: "0.15em", marginBottom: "0.75rem" }}>
          ▸ ENTER PASSWORD FOR ANALYSIS
        </div>
        <div style={{ position: "relative" }}>
          <input
            className="input-field"
            type={show ? "text" : "password"}
            value={password}
            onChange={e => setPassword(e.target.value)}
            placeholder={`type here${tick % 2 === 0 ? "▊" : " "}`}
            spellCheck={false}
            autoComplete="off"
          />
          <button
            onClick={() => setShow(s => !s)}
            style={{
              position: "absolute", right: "0.75rem", top: "50%",
              transform: "translateY(-50%)",
              background: "none", border: "none", cursor: "pointer",
              color: "#484f58", fontSize: "1rem", padding: 0,
              transition: "color 0.2s"
            }}
            title={show ? "Hide" : "Show"}
          >
            {show ? "◉" : "○"}
          </button>
        </div>

        {/* Strength Bar */}
        {password && (
          <div style={{ marginTop: "1rem" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.4rem" }}>
              <span style={{ fontSize: "0.7rem", color: "#484f58", letterSpacing: "0.1em" }}>STRENGTH</span>
              <span style={{ fontSize: "0.75rem", fontWeight: 700, color: scoreColor, letterSpacing: "0.12em" }} className="glow">
                {analysis?.label}
              </span>
            </div>
            <div style={{ display: "flex", gap: "3px" }}>
              {[20, 40, 60, 80, 100].map((threshold, i) => (
                <div key={i} style={{ flex: 1, height: 4, borderRadius: 2, background: scoreVal >= threshold ? scoreColor : "#21262d", transition: "background 0.4s", boxShadow: scoreVal >= threshold ? `0 0 6px ${scoreColor}66` : "none" }} />
              ))}
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", marginTop: "0.5rem" }}>
              <span style={{ fontSize: "0.68rem", color: "#484f58" }}>Score: <span style={{ color: scoreColor }}>{scoreVal}/100</span></span>
              <span style={{ fontSize: "0.68rem", color: "#484f58" }}>Entropy: <span style={{ color: "#8b949e" }}>{analysis?.entropy} bits</span></span>
              <span style={{ fontSize: "0.68rem", color: "#484f58" }}>Crack: <span style={{ color: scoreVal < 50 ? "#ff2d2d" : "#8b949e" }}>{analysis?.crackTime}</span></span>
            </div>
          </div>
        )}

        {password && analysis?.missing?.length > 0 && (
          <div style={{ marginTop: "1rem", background: "#010409", border: "1px solid #21262d", borderRadius: 6, padding: "0.75rem" }}>
            <div style={{ fontSize: "0.65rem", color: "#484f58", letterSpacing: "0.12em", marginBottom: "0.5rem" }}>▸ MISSING REQUIREMENTS</div>
            {analysis.missing.map((m, i) => (
              <div key={i} className="check-row">
                <span style={{ color: "#ff2d2d" }}>✗</span>
                <span style={{ color: "#8b949e", fontSize: "0.78rem" }}>Add {m}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Checklist Card */}
      {analysis && (
        <div className="card">
          <div style={{ fontSize: "0.65rem", color: "#484f58", letterSpacing: "0.15em", marginBottom: "0.75rem" }}>▸ SECURITY CHECKLIST</div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.1rem" }}>
            {[
              ["length", "12+ characters"],
              ["longLength", "16+ characters"],
              ["uppercase", "Uppercase (A-Z)"],
              ["lowercase", "Lowercase (a-z)"],
              ["digits", "Digits (0-9)"],
              ["symbols", "Symbols (!@#...)"],
              ["noRepeats", "No repetition"],
              ["noCommonSeq", "No sequences"],
            ].map(([key, label]) => {
              const pass = analysis.checks[key];
              return (
                <div key={key} className="check-row">
                  <span className="check-icon" style={{ color: pass ? "#00e676" : "#ff2d2d" }}>
                    {pass ? "✓" : "✗"}
                  </span>
                  <span style={{ color: pass ? "#c9d1d9" : "#484f58", fontSize: "0.76rem" }}>{label}</span>
                </div>
              );
            })}
          </div>
          {analysis.isCommon && (
            <div style={{ marginTop: "0.75rem", padding: "0.5rem 0.75rem", background: "#ff2d2d0d", border: "1px solid #ff2d2d33", borderRadius: 5, fontSize: "0.72rem", color: "#ff2d2d" }}>
              ⚠ Contains a commonly used password pattern — highly vulnerable!
            </div>
          )}
        </div>
      )}

      {/* Generator Card */}
      <div className="card">
        <div style={{ fontSize: "0.65rem", color: "#484f58", letterSpacing: "0.15em", marginBottom: "0.75rem" }}>▸ SECURE PASSWORD GENERATOR</div>
        <div style={{ display: "flex", alignItems: "center", gap: "1rem", marginBottom: "0.75rem" }}>
          <span style={{ fontSize: "0.72rem", color: "#8b949e", whiteSpace: "nowrap" }}>Length: <span style={{ color: "#00e5ff" }}>{genLength}</span></span>
          <input type="range" min="8" max="32" value={genLength} onChange={e => setGenLength(Number(e.target.value))} style={{ flex: 1 }} />
          <button className="btn btn-accent" onClick={handleGenerate}>GENERATE</button>
        </div>

        {suggestions.length > 0 && (
          <div>
            <div style={{ fontSize: "0.65rem", color: "#484f58", letterSpacing: "0.1em", marginBottom: "0.4rem" }}>
              Click to use · Copy icon to clipboard
            </div>
            {suggestions.map((s, i) => (
              <div key={i} className="suggestion-card" onClick={() => useSuggestion(s)}>
                <span style={{ color: "#c9d1d9", letterSpacing: "0.06em", fontSize: "0.8rem" }}>{s}</span>
                <div style={{ display: "flex", gap: "0.4rem" }}>
                  <button className="btn" style={{ padding: "0.25rem 0.5rem", fontSize: "0.7rem" }}
                    onClick={e => { e.stopPropagation(); copyToClipboard(s, i); }}>
                    {copied === i ? "✓" : "⎘"}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* History Card */}
      <div className="card">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", cursor: "pointer" }} onClick={() => setHistoryOpen(o => !o)}>
          <div style={{ fontSize: "0.65rem", color: "#484f58", letterSpacing: "0.15em" }}>▸ PASSWORD HISTORY ({history.length})</div>
          <span style={{ color: "#484f58", fontSize: "0.7rem" }}>{historyOpen ? "▲" : "▼"}</span>
        </div>
        {historyOpen && (
          <div style={{ marginTop: "0.75rem" }}>
            {history.length === 0 && (
              <div style={{ fontSize: "0.75rem", color: "#484f58", textAlign: "center", padding: "0.5rem 0" }}>
                No history yet. Analyze passwords to track them.
              </div>
            )}
            {history.map((h, i) => (
              <div key={i} className="history-row">
                <span style={{ color: "#8b949e", fontFamily: "inherit", fontSize: "0.78rem" }}>{h.pwd}</span>
                <div style={{ display: "flex", gap: "0.5rem", alignItems: "center" }}>
                  <span className="tag" style={{
                    background: h.score >= 75 ? "#00e67611" : h.score >= 50 ? "#ffd70011" : "#ff2d2d11",
                    color: h.score >= 75 ? "#00e676" : h.score >= 50 ? "#ffd700" : "#ff2d2d",
                    border: `1px solid ${h.score >= 75 ? "#00e67633" : h.score >= 50 ? "#ffd70033" : "#ff2d2d33"}`
                  }}>{h.score}</span>
                  <span style={{ color: "#30363d", fontSize: "0.68rem" }}>{h.time}</span>
                </div>
              </div>
            ))}
            {history.length > 0 && (
              <button className="btn" style={{ marginTop: "0.5rem", fontSize: "0.65rem" }}
                onClick={async () => { setHistory([]); try { await window.storage.delete("pwd_history"); } catch {} }}>
                CLEAR HISTORY
              </button>
            )}
          </div>
        )}
        {!historyOpen && password.length > 3 && (
          <button className="btn btn-accent" style={{ marginTop: "0.75rem", fontSize: "0.7rem", width: "100%" }}
            onClick={() => saveToHistory(password)}>
            SAVE CURRENT TO HISTORY
          </button>
        )}
      </div>

      {/* Tips */}
      <div className="card" style={{ marginBottom: 0 }}>
        <div style={{ fontSize: "0.65rem", color: "#484f58", letterSpacing: "0.15em", marginBottom: "0.75rem" }}>▸ CRYPTOGRAPHY INSIGHTS</div>
        <div style={{ display: "grid", gap: "0.6rem" }}>
          {[
            ["Entropy", "Higher entropy = harder to crack. 80+ bits is considered strong."],
            ["Salting", "Passwords are hashed with a random salt to prevent rainbow table attacks."],
            ["bcrypt/Argon2", "Modern password hashing algorithms intentionally slow down brute-force attempts."],
            ["2FA", "Even a strong password benefits from two-factor authentication."],
          ].map(([term, def]) => (
            <div key={term} style={{ fontSize: "0.75rem", lineHeight: 1.5 }}>
              <span style={{ color: "#00e5ff", fontWeight: 600 }}>{term}: </span>
              <span style={{ color: "#8b949e" }}>{def}</span>
            </div>
          ))}
        </div>
      </div>

      <div style={{ marginTop: "1.5rem", fontSize: "0.62rem", color: "#21262d", letterSpacing: "0.1em", textAlign: "center" }}>
        PASSWORDS NEVER LEAVE YOUR DEVICE · LOCAL ANALYSIS ONLY
      </div>
    </div>
  );
}
