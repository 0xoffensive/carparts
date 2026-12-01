import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api, extractRows } from "../api.js";
import { useAuth } from "../auth.jsx";
import { CheckIcon, Skeleton } from "../ui.jsx";
import CarDraw from "../components/CarDraw.jsx";
import { PartRow, RowSkeletons } from "../components/PartViews.jsx";
import { media } from "../media.js";

export default function Home() {
  const { user } = useAuth();
  const [makers, setMakers] = useState(null); // null = still loading
  const [parts, setParts] = useState(null);

  useEffect(() => {
    api("/manufacturers", { query: { limit: 24 } })
      .then((d) => setMakers(extractRows(d)))
      .catch(() => setMakers([]));
    api("/catalog", { query: { limit: 30 } })
      .then((d) =>
        setParts(
          extractRows(d).map((r) => r.part).filter((p) => p.part_status === "available").slice(0, 8),
        ),
      )
      .catch(() => setParts([]));
  }, []);

  return (
    <>
      <section className="hero">
        <HeroMedia />
        <div className="hero-copy">
          <h1>Which car are you fixing?</h1>
          <p>Pick your car. The list shrinks to parts that fit that exact engine.</p>
        </div>
        <CarPicker />
      </section>

      <section className="band">
        <div className="band-head">
          <h2>Makes</h2>
          <Link to="/browse/manufacturers">Whole catalog</Link>
        </div>
        <div className="makes">
          {makers === null && [120, 90, 170, 110, 130, 90, 120].map((w, i) => <Skeleton key={i} h={36} w={w} />)}
          {makers?.map((m) => (
            <Link key={m.id_Manufacturer} to={`/search?manufacturer=${encodeURIComponent(m.name)}`}>
              {m.name}
            </Link>
          ))}
          {makers?.length === 0 && <p className="muted">Nothing listed yet.</p>}
        </div>
      </section>

      <section className="band">
        <div className="band-head">
          <h2>In stock</h2>
          <Link to="/search">All parts</Link>
        </div>
        {parts === null ? (
          <RowSkeletons n={5} />
        ) : parts.length > 0 ? (
          <div className="plist">{parts.map((p) => <PartRow key={p.id_Part} p={p} />)}</div>
        ) : (
          <p className="muted">Nothing listed yet.</p>
        )}
      </section>

      <section className="sell" style={media.banner ? { backgroundImage: `linear-gradient(90deg, rgba(8,11,16,.9), rgba(8,11,16,.55)), url(${media.banner})` } : undefined}>
        <p>
          <strong>Got parts to sell?</strong> Make an account, pick the car a part fits and list it.
          Change the price whenever, mark it sold when it goes.
        </p>
        {user ? (
          <Link className="btn kraft" to="/browse/manufacturers">Open the catalog</Link>
        ) : (
          <Link className="btn kraft" to="/login?mode=register">Make an account</Link>
        )}
      </section>
    </>
  );
}

// Looping video behind the headline. People who prefer reduced motion get the still.
function HeroMedia() {
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!media.heroVideo && !media.heroPoster) return null;
  return (
    <>
      {still || !media.heroVideo ? (
        media.heroPoster && <img className="hero-media" src={media.heroPoster} alt="" />
      ) : (
        <video className="hero-media" autoPlay muted loop playsInline preload="auto"
          poster={media.heroPoster || undefined} aria-hidden="true">
          <source src={media.heroVideo} type="video/mp4" />
        </video>
      )}
      <div className="hero-shade" />
    </>
  );
}

const ROWS = [
  { key: "m", label: "Make" },
  { key: "mo", label: "Model" },
  { key: "g", label: "Generation" },
  { key: "c", label: "Engine" },
];
const ORDER = ROWS.map((r) => r.key);

// manufacturer → model → generation → car; every choice inks part of the drawing
function CarPicker() {
  const nav = useNavigate();
  const [sel, setSel] = useState({ m: "", mo: "", g: "", c: "" });
  const [opts, setOpts] = useState({ m: [], mo: [], g: [], c: [] });

  const load = (key, path) =>
    api(path, { query: { limit: 100 } })
      .then((d) => setOpts((o) => ({ ...o, [key]: extractRows(d) })))
      .catch(() => setOpts((o) => ({ ...o, [key]: [] })));

  useEffect(() => { load("m", "/manufacturers"); }, []);
  useEffect(() => { if (sel.m) load("mo", `/manufacturers/${sel.m}/models`); }, [sel.m]);
  useEffect(() => { if (sel.mo) load("g", `/manufacturers/${sel.m}/models/${sel.mo}/generations`); }, [sel.mo]);
  useEffect(() => {
    if (sel.g) load("c", `/manufacturers/${sel.m}/models/${sel.mo}/generations/${sel.g}/cars`);
  }, [sel.g]);

  const pick = (level) => (e) => {
    const next = { ...sel };
    ORDER.forEach((k, i) => { if (i > ORDER.indexOf(level)) next[k] = ""; });
    next[level] = e.target.value;
    setSel(next);
  };

  const find = (k, idKey, text) => {
    const it = opts[k].find((x) => String(x[idKey]) === String(sel[k]));
    return it ? text(it) : "";
  };
  const labels = {
    make: find("m", "id_Manufacturer", (x) => x.name),
    model: find("mo", "id_Model", (x) => x.model_name),
    gen: find("g", "id_Generation", (x) => x.code || x.generation_name),
    engine: find("c", "id_Car", (x) => x.modification_name),
  };

  const text = {
    m: (x) => x.name,
    mo: (x) => x.model_name,
    g: (g) => `${g.generation_name} (${g.year_from}–${g.year_to ?? "now"})`,
    c: (c) => `${c.modification_name}, ${c.power_kw} kW, ${c.fuel}`,
  };
  const ids = { m: "id_Manufacturer", mo: "id_Model", g: "id_Generation", c: "id_Car" };

  const go = () =>
    nav(`/browse/manufacturers/${sel.m}/models/${sel.mo}/generations/${sel.g}/cars/${sel.c}/parts`);
  const reset = () => setSel({ m: "", mo: "", g: "", c: "" });

  const seeAll = labels.make
    ? `/search?manufacturer=${encodeURIComponent(labels.make)}${labels.model ? `&model=${encodeURIComponent(labels.model)}` : ""}`
    : null;

  return (
    <div className="fit">
      <div className="draw">
        <CarDraw sel={labels} />
        {!sel.m && (
          <div className="scribble" aria-hidden="true">
            pick a make
            <svg viewBox="0 0 60 56"><path d="M8 4 C 34 6, 50 20, 44 48 M44 48 l-9 -10 M44 48 l11 -7" /></svg>
          </div>
        )}
      </div>
      <div className="block">
        {ROWS.map((r, idx) => {
          const prev = idx === 0 ? true : sel[ORDER[idx - 1]];
          return (
            <label key={r.key} className={`brow ${sel[r.key] ? "done" : ""} ${prev ? "" : "off"}`}>
              <span className="bstep">{idx + 1}</span>
              <span className="blabel">{r.label}</span>
              <select value={sel[r.key]} onChange={pick(r.key)} disabled={!prev} aria-label={r.label}>
                <option value="">Choose {r.label.toLowerCase()}</option>
                {opts[r.key].map((o) => (
                  <option key={o[ids[r.key]]} value={o[ids[r.key]]}>{text[r.key](o)}</option>
                ))}
              </select>
              <span className="bmark">{sel[r.key] && <CheckIcon />}</span>
            </label>
          );
        })}
        <div className="bfoot">
          <button className="btn primary wide" disabled={!sel.c} onClick={go}>
            Show parts
          </button>
          <div className="bfoot-links">
            {seeAll && (
              <Link to={seeAll}>
                See every part for {labels.make}{labels.model ? ` ${labels.model}` : ""}
              </Link>
            )}
            {sel.m && <button className="linkbtn" onClick={reset}>Start over</button>}
          </div>
        </div>
      </div>
    </div>
  );
}
