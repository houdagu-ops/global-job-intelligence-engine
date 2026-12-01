
import React, { useMemo, useState } from "react";
import {
  Search, Globe2, SlidersHorizontal, Bookmark, Clock3,
  Sparkles, BriefcaseBusiness, MapPin, ArrowUpRight,
  Settings2, ShieldCheck, ChevronDown, RefreshCw
} from "lucide-react";

const initial = {
  keywords: "Product Manager",
  location: "Europe + Asia",
  workMode: "Any arrangement",
  seniority: "Any seniority",
  date: "Any time",
  contract: "Any contract",
  salary: ""
};

const rolePattern =
  /\b(product manager|product owner|technical product owner|senior product manager|junior product manager|associate product manager|lead product manager|principal product manager|product director|head of product|chief product officer|cpo|vp of product|vp product)\b/i;

const europe = [
  "europe", "france", "germany", "spain", "italy", "portugal",
  "netherlands", "belgium", "switzerland", "austria", "ireland",
  "united kingdom", "uk", "poland", "sweden", "norway", "denmark",
  "finland", "greece", "romania", "czech", "hungary", "ukraine",
  "bulgaria", "croatia", "serbia", "slovakia", "slovenia",
  "estonia", "latvia", "lithuania", "luxembourg", "iceland"
];

const asia = [
  "asia", "singapore", "india", "japan", "china", "south korea",
  "korea", "hong kong", "taiwan", "thailand", "vietnam",
  "indonesia", "malaysia", "philippines", "pakistan",
  "bangladesh", "sri lanka", "nepal", "uae", "united arab emirates",
  "saudi arabia", "qatar", "israel", "turkey"
];

// Sources asiatiques identifiées pour intégration ultérieure.
// Elles restent désactivées tant qu'un flux de données autorisé et fonctionnel n'est pas disponible.
const plannedSources = [
  "Foundit",
  "SEEK / JobStreet / JobsDB",
  "MyCareersFuture",
  "Doda / Rikunabi",
  "MHLW Hello Work",
  "JobKorea",
  "Saramin",
  "Naukri",
  "VietnamWorks / TopCV",
  "104 Job Bank / CakeResume",
  "Glints / Kalibrr",
  "Liepin / BOSS Zhipin"
];

// Convertit les dates ISO, timestamps en secondes ou millisecondes.
function parseJobDate(value) {
  if (value === null || value === undefined || value === "") return "";

  let timestamp;

  if (typeof value === "number" || /^\d+$/.test(String(value).trim())) {
    const number = Number(value);
    timestamp = number < 100000000000 ? number * 1000 : number;
  } else {
    timestamp = Date.parse(value);
  }

  if (!Number.isFinite(timestamp)) return "";

  const date = new Date(timestamp);

  // Évite les dates manifestement aberrantes, notamment janvier 1970.
  if (date.getFullYear() < 2000 || date.getFullYear() > 2100) return "";

  return date.toISOString();
}

function toBoolean(value) {
  if (value === true || value === 1) return true;
  if (typeof value === "string") {
    return ["true", "yes", "1", "remote"].includes(value.toLowerCase());
  }
  return false;
}

function normalize(job) {
  return {
    id: String(job.id || job.url || `${job.company}-${job.title}`),
    title: job.title || "Untitled role",
    company: job.company || "Company not specified",
    location: job.location || "Location not specified",
    url: job.url || "",
    date: parseJobDate(job.date),
    type: Array.isArray(job.type) ? job.type.join(", ") : (job.type || "Not specified"),
    remote: toBoolean(job.remote),
    source: job.source || "Unknown",
    description: job.description || ""
  };
}

function isProductRole(job) {
  return rolePattern.test(job.title);
}

// Tous les mots saisis doivent être présents dans le titre ou la description.
function matchesKeywords(job, query) {
  const words = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
  if (!words.length) return true;

  const content = `${job.title} ${job.description}`.toLowerCase();
  return words.every(word => content.includes(word));
}

function matchesSeniority(job, level) {
  if (level === "Any seniority") return true;

  const title = job.title.toLowerCase();

  const patterns = {
    "Entry level": /\b(junior|entry.level|associate|graduate)\b/,
    "Mid-level": /\b(mid|middle|intermediate)\b/,
    "Senior": /\b(senior|sr\.?)\b/,
    "Lead": /\b(lead|principal)\b/,
    "Director": /\b(director|head of product)\b/,
    "VP": /\b(vp|vice president)\b/,
    "C-level": /\b(chief|cpo|cxo)\b/
  };

  return patterns[level] ? patterns[level].test(title) : true;
}

function isRecent(date, range) {
  if (range === "Any time") return true;
  if (!date) return false;

  const timestamp = new Date(date).getTime();
  if (!Number.isFinite(timestamp)) return false;

  const age = Date.now() - timestamp;
  const days = range === "Past 24 hours" ? 1 :
    range === "Past 7 days" ? 7 : 30;

  return age >= -86400000 && age <= days * 86400000;
}

function isRegionMatch(job, region) {
  if (region === "Worldwide") return true;

  const place = job.location.toLowerCase();

  if (place === "location not specified") return false;

  if (
    place.includes("remote") &&
    (place.includes("worldwide") || place.includes("anywhere"))
  ) return true;

  if (region === "Europe") {
    return europe.some(country => place.includes(country));
  }

  if (region === "Asia") {
    return asia.some(country => place.includes(country));
  }

  return europe.some(c => place.includes(c)) ||
    asia.some(c => place.includes(c));
}

async function getRemotive() {
  const queries = ["product manager", "product owner"];

  const results = await Promise.all(
    queries.map(async query => {
      const response = await fetch(
        "https://remotive.com/api/remote-jobs?search=" +
        encodeURIComponent(query)
      );

      if (!response.ok) throw new Error("Remotive HTTP " + response.status);

      const data = await response.json();

      return (data.jobs || []).map(j => normalize({
        id: "remotive-" + j.id,
        title: j.title,
        company: j.company_name,
        location: j.candidate_required_location,
        url: j.url,
        date: j.publication_date,
        type: j.job_type,
        remote: true,
        source: "Remotive",
        description: j.description
      }));
    })
  );

  return results.flat();
}

async function getArbeitnow() {
  const response = await fetch(
    "https://www.arbeitnow.com/api/job-board-api"
  );

  if (!response.ok) throw new Error("Arbeitnow HTTP " + response.status);

  const data = await response.json();

  return (data.data || []).map(j => normalize({
    id: "arbeitnow-" + (j.slug || j.url),
    title: j.title,
    company: j.company_name,
    location: j.location,
    url: j.url,
    date: j.created_at,
    type: j.job_types || [],
    remote: j.remote,
    source: "Arbeitnow",
    description: j.description
  }));
}

async function getJobicy() {
  const response = await fetch(
    "https://jobicy.com/api/v2/remote-jobs?count=50&tag=product-management"
  );

  if (!response.ok) throw new Error("Jobicy HTTP " + response.status);

  const data = await response.json();

  return (data.jobs || []).map(j => normalize({
    id: "jobicy-" + j.id,
    title: j.jobTitle,
    company: j.companyName,
    location: j.jobGeo,
    url: j.url,
    date: j.pubDate,
    type: j.jobType || [],
    remote: true,
    source: "Jobicy",
    description: j.jobDescription
  }));
}

export default function App() {
  const [filters, setFilters] = useState(initial);
  const [saved, setSaved] = useState([]);
  const [jobs, setJobs] = useState([]);
  const [searched, setSearched] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [sourceStatus, setSourceStatus] = useState({});
  const [sources, setSources] = useState({
    Remotive: true,
    Arbeitnow: true,
    Jobicy: true
  });

  const update = (key, value) =>
    setFilters(v => ({ ...v, [key]: value }));

  const activeCount = useMemo(
    () => Object.entries(filters).filter(([k, v]) => v && v !== initial[k]).length,
    [filters]
  );

  const runSearch = async e => {
    e.preventDefault();

    setLoading(true);
    setSearched(true);
    setError("");
    setJobs([]);
    setSourceStatus({});

    const tasks = {
      Remotive: getRemotive,
      Arbeitnow: getArbeitnow,
      Jobicy: getJobicy
    };

    const enabled = Object.keys(tasks).filter(name => sources[name]);

    if (!enabled.length) {
      setError("Select at least one job source.");
      setLoading(false);
      return;
    }

    const results = await Promise.allSettled(
      enabled.map(name => tasks[name]())
    );

    let collected = [];
    const statuses = {};

    results.forEach((result, index) => {
      const name = enabled[index];

      if (result.status === "fulfilled") {
        collected = collected.concat(result.value);
        statuses[name] = `Connected · ${result.value.length} offers received`;
      } else {
        statuses[name] = "Unavailable: " +
          (result.reason?.message || "Unknown error");
      }
    });

    const unique = new Map();

    collected.filter(isProductRole).forEach(job => {
      const key = (
        job.company + "|" + job.title + "|" + job.location
      ).toLowerCase().replace(/\s+/g, " ").trim();

      if (!unique.has(key)) unique.set(key, job);
    });

    setJobs([...unique.values()]);
    setSourceStatus(statuses);
    setLoading(false);

    if (!results.some(r => r.status === "fulfilled")) {
      setError("No source could be reached. Check the connection or try again later.");
    }
  };

  const filteredJobs = jobs.filter(job => {
    if (!isRegionMatch(job, filters.location)) return false;

    if (filters.workMode === "Remote" && !job.remote) return false;

    if (filters.workMode === "On-site" &&
      (job.remote || /remote/i.test(job.location))) return false;

    if (filters.workMode === "Hybrid" &&
      !/hybrid/i.test(job.location + " " + job.description)) return false;

    if (!isRecent(job.date, filters.date)) return false;

    if (filters.contract !== "Any contract" &&
      !job.type.toLowerCase().includes(filters.contract.toLowerCase())) {
      return false;
    }

    if (!matchesKeywords(job, filters.keywords)) return false;

    if (!matchesSeniority(job, filters.seniority)) return false;

    return true;
  });

  const toggleSave = job =>
    setSaved(current =>
      current.some(j => j.id === job.id)
        ? current.filter(j => j.id !== job.id)
        : [...current, job]
    );

  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brandmark"><Globe2 size={19}/></div>
          <div><b>PRODUCT JOBS</b><span>INTELLIGENCE ENGINE</span></div>
        </div>

        <div className="side-label">WORKSPACE</div>
        <button className="nav active"><Search size={17}/> Job discovery</button>
        <button className="nav" onClick={() => alert(saved.map(j => j.title).join("\n") || "No saved jobs yet.")}>
          <Bookmark size={17}/> Saved jobs <span className="count">{saved.length}</span>
        </button>
        <button className="nav" onClick={() => alert("Search history is not available yet.")}>
          <Clock3 size={17}/> Search history
        </button>

        <div className="side-label sources-label">LIVE DATA SOURCES</div>
        {Object.entries(sources).map(([name, on]) => (
          <label className="source" key={name}>
            <span className={"dot " + (on ? "on" : "")}></span>
            <span>{name}</span>
            <input type="checkbox" checked={on}
              onChange={e => setSources(s => ({ ...s, [name]: e.target.checked }))}/>
          </label>
        ))}
        {plannedSources.map(name => (
          <label className="source" key={name} title="Not connected: a permitted, working data feed is still required">
            <span className="dot"></span>
            <span>{name} <small style={{opacity:0.6, marginLeft:4}}>Planned</small></span>
            <input type="checkbox" disabled aria-label={name + " not connected yet"}/>
          </label>
        ))}

        <div className="sidebar-bottom">
          <div className="private">
            <ShieldCheck size={16}/>
            <div><b>Public demo</b><small>Real listings only</small></div>
          </div>
          <button className="nav" onClick={() => alert("Source status is shown after a search.")}>
            <Settings2 size={17}/> Source status
          </button>
        </div>
      </aside>

      <main className="main">
        <header className="topbar">
          <div className="crumb">Workspace <span>/</span> Product jobs</div>
          <div className="topright">
            <span className="status"><i/> Live search</span>
            <div className="avatar">PJ</div>
          </div>
        </header>

        <section className="intro">
          <div className="eyebrow"><Sparkles size={14}/> PRODUCT CAREER RADAR</div>
          <h1>Find your next<br/><em>product opportunity.</em></h1>
          <p>Search real Product Manager and Product Owner vacancies across Europe and Asia.</p>
        </section>

        <form className="search-card" onSubmit={runSearch}>
          <div className="search-heading">
            <div><span className="section-kicker">01 / DISCOVER</span><h2>Build your search</h2></div>
            <span className="world-pill"><Globe2 size={14}/> Europe + Asia</span>
          </div>

          <label className="field-label">ROLE OR KEYWORDS</label>
          <div className="keyword-wrap">
            <Search size={18}/>
            <input value={filters.keywords}
              onChange={e => update("keywords", e.target.value)}
              placeholder="Product Manager, Product Owner, CPO..."/>
            <button className="clear" type="button" onClick={() => update("keywords", "")}>Clear</button>
          </div>

          <div className="filters">
            <Field label="REGION">
              <select value={filters.location} onChange={e => update("location", e.target.value)}>
                {["Europe + Asia", "Europe", "Asia", "Worldwide"].map(x => <option key={x}>{x}</option>)}
              </select>
            </Field>
            <Field label="WORK ARRANGEMENT">
              <select value={filters.workMode} onChange={e => update("workMode", e.target.value)}>
                {["Any arrangement", "Remote", "Hybrid", "On-site"].map(x => <option key={x}>{x}</option>)}
              </select>
            </Field>
            <Field label="SENIORITY">
              <select value={filters.seniority} onChange={e => update("seniority", e.target.value)}>
                {["Any seniority", "Entry level", "Mid-level", "Senior", "Lead", "Director", "VP", "C-level"].map(x => <option key={x}>{x}</option>)}
              </select>
            </Field>
            <Field label="POSTED">
              <select value={filters.date} onChange={e => update("date", e.target.value)}>
                {["Any time", "Past 24 hours", "Past 7 days", "Past 30 days"].map(x => <option key={x}>{x}</option>)}
              </select>
            </Field>
            <Field label="CONTRACT">
              <select value={filters.contract} onChange={e => update("contract", e.target.value)}>
                {["Any contract", "Full-time", "Part-time", "Contract", "Freelance", "Internship"].map(x => <option key={x}>{x}</option>)}
              </select>
            </Field>
          </div>

          <div className="search-footer">
            <span><SlidersHorizontal size={15}/> {activeCount} custom filters</span>
            <button className="primary" type="submit" disabled={loading}>
              {loading ? <><RefreshCw size={16}/> Searching...</> : <>Search opportunities <ArrowUpRight size={16}/></>}
            </button>
          </div>
        </form>

        <section className="results">
          <div className="results-head">
            <div>
              <span className="section-kicker">02 / MATCHES</span>
              <h2>{loading ? "Searching sources..." : `${filteredJobs.length} matching opportunities`}</h2>
            </div>
            <span className="sort">Real listings only <ChevronDown size={14}/></span>
          </div>

          {Object.entries(sourceStatus).length > 0 && (
            <div className="empty-note" style={{marginBottom:16, display:"block"}}>
              {Object.entries(sourceStatus).map(([name, status]) => (
                <div key={name}>{name}: {status}</div>
              ))}
            </div>
          )}

          {error && <div className="empty"><p>{error}</p></div>}

          {!loading && searched && filteredJobs.length === 0 && !error && (
            <div className="empty">
              <div className="empty-icon"><BriefcaseBusiness size={22}/></div>
              <h3>No matching Product roles found</h3>
              <p>Try Worldwide, select more sources, or broaden the date filter. No sample jobs are displayed.</p>
            </div>
          )}

          <div style={{display:"grid", gap:14}}>
            {filteredJobs.map(job => (
              <article key={job.id} className="empty" style={{textAlign:"left", padding:22}}>
                <div style={{display:"flex",justifyContent:"space-between",gap:12,flexWrap:"wrap"}}>
                  <div>
                    <h3 style={{margin:"0 0 8px"}}>{job.title}</h3>
                    <b>{job.company}</b>
                  </div>
                  <button className="clear" type="button" onClick={() => toggleSave(job)}>
                    <Bookmark size={16}/> {saved.some(j => j.id === job.id) ? "Saved" : "Save"}
                  </button>
                </div>
                <p style={{margin:"12px 0"}}>
                  <MapPin size={14} style={{verticalAlign:"middle"}}/> {job.location}
                  {" · "}{job.type}{" · "}{job.source}
                  {job.date && " · " + new Date(job.date).toLocaleDateString()}
                </p>
                <a href={job.url} target="_blank" rel="noopener noreferrer"
                  style={{display:"inline-flex",alignItems:"center",gap:6}}>
                  View original offer <ArrowUpRight size={15}/>
                </a>
              </article>
            ))}
          </div>

          {!searched && (
            <div className="empty">
              <div className="empty-icon"><BriefcaseBusiness size={22}/></div>
              <h3>Your product career search starts here.</h3>
              <p>Search the connected sources to retrieve real vacancies. No sample jobs are displayed.</p>
              <div className="empty-note"><ShieldCheck size={15}/> Original application links · No sample jobs</div>
            </div>
          )}
        </section>

        <footer>PRODUCT JOBS INTELLIGENCE ENGINE <span>LIVE SOURCES · BUILD 03</span></footer>
      </main>
    </div>
  );
}

function Field({ label, children }) {
  return <label className="field"><span className="field-label">{label}</span>{children}</label>;
}
