"use client";

import { useRef, useState } from "react";

const categories = ["Album", "TV show", "Film", "Book"];
const examples = ["In Rainbows", "Severance", "Moonlight", "The Left Hand of Darkness", "Hades"];
const colors = ["#ff7046", "#a39aff", "#e3fb74", "#69dac4", "#ffa7cb"];

export default function Home() {
  const [mode, setMode] = useState("Canon");
  const [wild, setWild] = useState("Video game");
  const [titles, setTitles] = useState(examples.map(() => ""));
  const [error, setError] = useState(false);
  const preview = useRef<SVGSVGElement>(null);
  const count = titles.slice(0, 4).filter(t => t.trim()).length;
  const labels = [...categories, wild];

  async function download() {
    if (!preview.current || count < 4) return;
    setError(false);
    const svg = new XMLSerializer().serializeToString(preview.current);
    const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
    try {
      const image = new Image();
      image.src = url;
      await image.decode();
      const canvas = document.createElement("canvas");
      canvas.width = 1200;
      canvas.height = 1500;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error();
      ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
      const link = document.createElement("a");
      link.href = canvas.toDataURL();
      link.download = "canonfive-" + mode.toLowerCase() + ".png";
      link.click();
    } catch {
      setError(true);
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  return (
    <main>
      <header><strong>CanonFive<span>✳</span></strong> TASTE CARD STUDIO</header>
      <section>
        <div>
          <h1>Pick your five<span>.</span></h1>
          <p>Four essentials and an optional wildcard. No account needed.</p>
          <div className="tabs">
            {["Canon", "Now"].map((name, i) => (
              <button key={name} aria-pressed={mode === name} onClick={() => setMode(name)}>
                {i ? "Now · This month" : "Canon · All time"}
              </button>
            ))}
          </div>
          {labels.map((label, i) => (
            <div className="pick" key={i}>
              {i === 4 ? (
                <select aria-label="Optional wildcard category" value={wild} onChange={e => {
                  setWild(e.target.value);
                  setTitles([...titles.slice(0, 4), ""]);
                }}>
                  <option>Video game</option><option>Anime / Manga</option>
                </select>
              ) : <label htmlFor={"pick"+i}>{label}</label>}
              <input id={"pick"+i} aria-label={label} required={i < 4} maxLength={48}
                placeholder={i === 4 ? "Optional" : examples[i]} value={titles[i]}
                onChange={e => setTitles(titles.map((t,j) => j === i ? e.target.value : t))} />
            </div>
          ))}
          <footer>
            <button onClick={() => setTitles([...examples.slice(0,4), wild === "Video game" ? "Hades" : "Akira"])}>Try an example</button>
            <button onClick={() => setTitles(examples.map(() => ""))}>Clear picks</button>
          </footer>
        </div>
        <div className="preview">
          <svg ref={preview} viewBox="0 0 400 500" width="400" height="500" role="img" aria-label="Taste card preview" fontFamily="Arial, sans-serif">
            <rect width="400" height="500" fill="#f6f2e7"/>
            {colors.map((c,i) => <circle key={c} cx={299+i*15} cy="51" r="19" fill={c} stroke="#171715" strokeWidth="1.5"/>)}
            <text x="24" y="66" fontSize="46" fontWeight="900">My {mode}</text>
            {labels.map((label,i) => {
              const title = titles[i].trim();
              return <g key={i} transform={"translate(24 "+(96+i*69)+")"}>
                <path d="M0 0H352" stroke="#aaa79e"/>
                <rect y="15" width="38" height="38" rx={i%2 ? 4 : 19} fill={colors[i]}/>
                <text x="19" y="39" textAnchor="middle" fontSize="14" fontWeight="bold">0{i+1}</text>
                <text x="54" y="24" fontSize="10" letterSpacing="2">{label.toUpperCase()}</text>
                <text x="54" y="51" fontWeight="bold" fill={title ? "#171715" : "#817d74"}
                  fontSize={title.length > 30 ? 15 : 22}
                  textLength={title.length > 20 ? 296 : undefined} lengthAdjust="spacingAndGlyphs">
                  {title || (i === 4 ? "Wildcard" : "Your pick")}
                </text>
              </g>;
            })}
            <path d="M24 441H376" stroke="black"/>
            <text x="24" y="477" fontWeight="900" fontSize="20">CanonFive</text>
            <text x="376" y="476" textAnchor="end" fontSize="12">Compare with me ↗</text>
          </svg>
          <button className="download" disabled={count < 4} onClick={download}>
            {count < 4 ? count + " / 4 essentials selected" : "Download PNG ↓"}
          </button>
          {error && <p role="alert">Download failed. Please try again.</p>}
        </div>
      </section>
    </main>
  );
}
