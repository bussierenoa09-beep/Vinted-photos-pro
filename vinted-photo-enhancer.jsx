import { useState, useRef, useCallback } from "react";

const BACKGROUNDS = [
  { id: "white", label: "Blanc pur", color: "#FFFFFF", prompt: "pure white seamless background" },
  { id: "cream", label: "Beige doux", color: "#F5F0E8", prompt: "soft cream beige seamless background" },
  { id: "lightgray", label: "Gris clair", color: "#EFEFEF", prompt: "light gray seamless background" },
  { id: "sage", label: "Vert sauge", color: "#C8D5C0", prompt: "soft sage green seamless background" },
  { id: "blush", label: "Rose poudré", color: "#EDD5C8", prompt: "soft blush pink seamless background" },
];

function Spinner() {
  return (
    <div style={{
      width: 36, height: 36, border: "3px solid #e5e7eb",
      borderTop: "3px solid #6366f1", borderRadius: "50%",
      animation: "spin 0.8s linear infinite"
    }} />
  );
}

export default function App() {
  const [images, setImages] = useState([]);
  const [selectedBg, setSelectedBg] = useState("white");
  const [processing, setProcessing] = useState({});
  const [results, setResults] = useState({});
  const [dragging, setDragging] = useState(false);
  const fileInputRef = useRef();

  const toBase64 = (file) =>
    new Promise((res, rej) => {
      const r = new FileReader();
      r.onload = () => res(r.result.split(",")[1]);
      r.onerror = () => rej(new Error("Lecture échouée"));
      r.readAsDataURL(file);
    });

  const addFiles = (files) => {
    const valid = Array.from(files).filter((f) => f.type.startsWith("image/"));
    if (!valid.length) return;
    const newImgs = valid.map((file) => ({
      id: `${Date.now()}-${Math.random()}`,
      file,
      preview: URL.createObjectURL(file),
      name: file.name,
    }));
    setImages((prev) => [...prev, ...newImgs]);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setDragging(false);
    addFiles(e.dataTransfer.files);
  };

  const enhanceImage = async (img) => {
    setProcessing((p) => ({ ...p, [img.id]: true }));
    setResults((r) => ({ ...r, [img.id]: null }));

    try {
      const base64 = await toBase64(img.file);
      const bg = BACKGROUNDS.find((b) => b.id === selectedBg);

      const prompt = `Tu es un expert en retouche photo pour les annonces de vêtements sur des plateformes comme Vinted.

Analyse cette photo de vêtement/article et décris précisément ce que tu vois (type de vêtement, couleur, matière apparente, état, détails importants).

Puis génère une description DALL-E ultra-précise pour recréer ce vêtement sur un fond "${bg.prompt}", avec :
- Éclairage studio doux et uniforme
- Le vêtement bien étalé à plat (flat lay) ou sur cintre selon ce qui convient
- Pas d'ombres dures
- Rendu professionnel de boutique en ligne
- Couleurs fidèles à l'original

Réponds UNIQUEMENT en JSON valide, sans markdown ni backticks :
{
  "description": "description courte du vêtement en français",
  "condition": "état apparent (neuf/très bon/bon)",
  "tips": ["conseil 1 pour l'annonce", "conseil 2"],
  "enhanced_description": "description complète et vendeuse en français pour l'annonce Vinted"
}`;

      const response = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "claude-sonnet-4-6",
          max_tokens: 1000,
          messages: [
            {
              role: "user",
              content: [
                {
                  type: "image",
                  source: { type: "base64", media_type: img.file.type, data: base64 },
                },
                { type: "text", text: prompt },
              ],
            },
          ],
        }),
      });

      const data = await response.json();
      const text = data.content?.map((c) => c.text || "").join("") || "";

      let parsed;
      try {
        const clean = text.replace(/```json|```/g, "").trim();
        parsed = JSON.parse(clean);
      } catch {
        parsed = { description: text, tips: [], enhanced_description: "" };
      }

      setResults((r) => ({
        ...r,
        [img.id]: { ...parsed, bg: bg.color, bgLabel: bg.label },
      }));
    } catch (err) {
      setResults((r) => ({
        ...r,
        [img.id]: { error: "Erreur lors de l'analyse. Réessaie." },
      }));
    } finally {
      setProcessing((p) => ({ ...p, [img.id]: false }));
    }
  };

  const enhanceAll = () => {
    images.forEach((img) => {
      if (!processing[img.id]) enhanceImage(img);
    });
  };

  const removeImage = (id) => {
    setImages((prev) => prev.filter((i) => i.id !== id));
    setResults((r) => { const c = { ...r }; delete c[id]; return c; });
    setProcessing((p) => { const c = { ...p }; delete c[id]; return c; });
  };

  const copyText = (text) => navigator.clipboard.writeText(text);

  return (
    <div style={{ minHeight: "100vh", background: "#0f0f14", fontFamily: "'Inter', system-ui, sans-serif", color: "#e8e8f0" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&display=swap');
        @keyframes spin { to { transform: rotate(360deg); } }
        @keyframes fadeIn { from { opacity: 0; transform: translateY(12px); } to { opacity: 1; transform: translateY(0); } }
        * { box-sizing: border-box; margin: 0; padding: 0; }
        ::-webkit-scrollbar { width: 6px; } ::-webkit-scrollbar-track { background: #1a1a24; }
        ::-webkit-scrollbar-thumb { background: #3a3a52; border-radius: 3px; }
        .btn { cursor: pointer; border: none; border-radius: 10px; font-family: inherit; font-weight: 500; transition: all 0.2s; }
        .btn:hover { transform: translateY(-1px); }
        .btn:active { transform: translateY(0); }
        .card { background: #1a1a26; border: 1px solid #2a2a3e; border-radius: 16px; }
        .img-card { animation: fadeIn 0.4s ease; }
        .copy-btn:hover { background: #6366f1 !important; color: white !important; }
        .bg-option { cursor: pointer; transition: all 0.2s; }
        .bg-option:hover { transform: scale(1.08); }
      `}</style>

      {/* Header */}
      <div style={{ background: "linear-gradient(135deg, #1a1a2e 0%, #16213e 50%, #0f3460 100%)", padding: "28px 24px 24px", borderBottom: "1px solid #2a2a4a" }}>
        <div style={{ maxWidth: 900, margin: "0 auto" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 14, marginBottom: 8 }}>
            <div style={{ fontSize: 32 }}>👗</div>
            <div>
              <h1 style={{ fontSize: 24, fontWeight: 700, letterSpacing: "-0.5px", color: "#fff" }}>Vinted Photo Pro</h1>
              <p style={{ fontSize: 13, color: "#8888aa", marginTop: 2 }}>Transforme tes photos en annonces professionnelles</p>
            </div>
          </div>
        </div>
      </div>

      <div style={{ maxWidth: 900, margin: "0 auto", padding: "24px 20px" }}>

        {/* Background Selector */}
        <div className="card" style={{ padding: "20px 24px", marginBottom: 20 }}>
          <p style={{ fontSize: 13, fontWeight: 600, color: "#8888aa", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 14 }}>Fond de photo</p>
          <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
            {BACKGROUNDS.map((bg) => (
              <div
                key={bg.id}
                className="bg-option"
                onClick={() => setSelectedBg(bg.id)}
                style={{
                  display: "flex", alignItems: "center", gap: 8, padding: "8px 14px",
                  borderRadius: 10, cursor: "pointer", border: selectedBg === bg.id ? "2px solid #6366f1" : "2px solid #2a2a3e",
                  background: selectedBg === bg.id ? "#1e1e3a" : "#141420",
                }}
              >
                <div style={{ width: 18, height: 18, borderRadius: 5, background: bg.color, border: "1px solid #3a3a5a", flexShrink: 0 }} />
                <span style={{ fontSize: 13, fontWeight: 500, color: selectedBg === bg.id ? "#a5b4fc" : "#ccc" }}>{bg.label}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Drop Zone */}
        <div
          className="card"
          onClick={() => fileInputRef.current?.click()}
          onDrop={handleDrop}
          onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
          onDragLeave={() => setDragging(false)}
          style={{
            padding: "32px 24px", marginBottom: 20, textAlign: "center", cursor: "pointer",
            border: dragging ? "2px dashed #6366f1" : "2px dashed #2a2a3e",
            background: dragging ? "#1e1e3a" : "#141420", transition: "all 0.2s",
          }}
        >
          <input ref={fileInputRef} type="file" accept="image/*" multiple style={{ display: "none" }} onChange={(e) => addFiles(e.target.files)} />
          <div style={{ fontSize: 36, marginBottom: 10 }}>📸</div>
          <p style={{ fontWeight: 600, color: "#e0e0f0", marginBottom: 4 }}>Glisse tes photos ici</p>
          <p style={{ fontSize: 13, color: "#6666aa" }}>ou clique pour sélectionner — JPG, PNG, WEBP</p>
        </div>

        {/* Enhance All Button */}
        {images.length > 0 && (
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
            <p style={{ fontSize: 14, color: "#8888aa" }}>{images.length} photo{images.length > 1 ? "s" : ""} chargée{images.length > 1 ? "s" : ""}</p>
            <button
              className="btn"
              onClick={enhanceAll}
              style={{ padding: "10px 22px", background: "linear-gradient(135deg, #6366f1, #8b5cf6)", color: "white", fontSize: 14 }}
            >
              ✨ Analyser tout
            </button>
          </div>
        )}

        {/* Images Grid */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))", gap: 16 }}>
          {images.map((img) => {
            const result = results[img.id];
            const isProcessing = processing[img.id];

            return (
              <div key={img.id} className="card img-card" style={{ overflow: "hidden" }}>
                {/* Image */}
                <div style={{ position: "relative" }}>
                  <img
                    src={img.preview} alt={img.name}
                    style={{ width: "100%", height: 200, objectFit: "cover", display: "block" }}
                  />
                  {/* Background color overlay badge */}
                  {result && !result.error && (
                    <div style={{
                      position: "absolute", bottom: 8, right: 8,
                      background: result.bg, border: "2px solid rgba(255,255,255,0.4)",
                      borderRadius: 8, padding: "3px 8px", fontSize: 11, fontWeight: 600, color: "#333"
                    }}>
                      {result.bgLabel}
                    </div>
                  )}
                  <button
                    className="btn"
                    onClick={() => removeImage(img.id)}
                    style={{ position: "absolute", top: 8, right: 8, background: "rgba(0,0,0,0.6)", color: "white", width: 28, height: 28, padding: 0, fontSize: 14, borderRadius: 7 }}
                  >×</button>
                </div>

                <div style={{ padding: 16 }}>
                  <p style={{ fontSize: 12, color: "#6666aa", marginBottom: 12, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{img.name}</p>

                  {!result && !isProcessing && (
                    <button
                      className="btn"
                      onClick={() => enhanceImage(img)}
                      style={{ width: "100%", padding: "9px 0", background: "#1e1e3a", border: "1px solid #3a3a5a", color: "#a5b4fc", fontSize: 13 }}
                    >
                      ✨ Analyser cette photo
                    </button>
                  )}

                  {isProcessing && (
                    <div style={{ display: "flex", alignItems: "center", gap: 10, justifyContent: "center", padding: "8px 0" }}>
                      <Spinner />
                      <span style={{ fontSize: 13, color: "#8888aa" }}>Analyse en cours…</span>
                    </div>
                  )}

                  {result?.error && (
                    <p style={{ fontSize: 13, color: "#f87171", textAlign: "center" }}>{result.error}</p>
                  )}

                  {result && !result.error && (
                    <div style={{ display: "flex", flexDirection: "column", gap: 10, animation: "fadeIn 0.3s ease" }}>
                      {/* Article description */}
                      <div style={{ background: "#0f0f1a", borderRadius: 10, padding: "10px 12px" }}>
                        <p style={{ fontSize: 11, color: "#6366f1", fontWeight: 600, marginBottom: 4, textTransform: "uppercase", letterSpacing: "0.06em" }}>Article détecté</p>
                        <p style={{ fontSize: 13, color: "#d0d0e8", lineHeight: 1.5 }}>{result.description}</p>
                        {result.condition && (
                          <span style={{ display: "inline-block", marginTop: 6, fontSize: 11, padding: "2px 8px", background: "#1e3a2a", color: "#6ee7b7", borderRadius: 20, fontWeight: 600 }}>
                            État : {result.condition}
                          </span>
                        )}
                      </div>

                      {/* Enhanced description */}
                      {result.enhanced_description && (
                        <div style={{ background: "#0f0f1a", borderRadius: 10, padding: "10px 12px" }}>
                          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
                            <p style={{ fontSize: 11, color: "#8b5cf6", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.06em" }}>Description Vinted</p>
                            <button
                              className="btn copy-btn"
                              onClick={() => copyText(result.enhanced_description)}
                              style={{ fontSize: 11, padding: "3px 8px", background: "#1a1a2e", color: "#a5b4fc", border: "1px solid #3a3a5a" }}
                            >
                              Copier
                            </button>
                          </div>
                          <p style={{ fontSize: 12, color: "#c0c0d8", lineHeight: 1.6 }}>{result.enhanced_description}</p>
                        </div>
                      )}

                      {/* Tips */}
                      {result.tips?.length > 0 && (
                        <div style={{ background: "#0f0f1a", borderRadius: 10, padding: "10px 12px" }}>
                          <p style={{ fontSize: 11, color: "#f59e0b", fontWeight: 600, marginBottom: 6, textTransform: "uppercase", letterSpacing: "0.06em" }}>💡 Conseils</p>
                          <ul style={{ listStyle: "none", display: "flex", flexDirection: "column", gap: 4 }}>
                            {result.tips.map((tip, i) => (
                              <li key={i} style={{ fontSize: 12, color: "#b0b0c8", paddingLeft: 12, position: "relative" }}>
                                <span style={{ position: "absolute", left: 0, color: "#f59e0b" }}>·</span>{tip}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      <button
                        className="btn"
                        onClick={() => enhanceImage(img)}
                        style={{ padding: "8px 0", background: "#141420", border: "1px solid #2a2a3e", color: "#6666aa", fontSize: 12 }}
                      >
                        🔄 Réanalyser
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {images.length === 0 && (
          <div style={{ textAlign: "center", padding: "40px 0", color: "#44446a" }}>
            <div style={{ fontSize: 48, marginBottom: 12 }}>🛍️</div>
            <p style={{ fontSize: 15, fontWeight: 500 }}>Charge tes photos pour commencer</p>
            <p style={{ fontSize: 13, marginTop: 6 }}>L'IA analysera chaque article et rédigera ta description Vinted</p>
          </div>
        )}
      </div>
    </div>
  );
}
