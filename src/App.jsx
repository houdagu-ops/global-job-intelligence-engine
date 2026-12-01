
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

// IMPORTANT : aucun identifiant d'entreprise fictif.
// Ajouter uniquement des identifiants de job boards vérifiés.
// Greenhouse : token du tableau Greenhouse.
// Lever : nom du site Lever.
// Ashby : nom du tableau Ashby.
const ATS_BOARDS = {
  Greenhouse: [],
  Lever: [],
  Ashby: []
};

const SOURCE_NAMES = [
  "Jobicy",
  "Remote OK",
  "Remotive",
  "Arbeitnow",
  "Greenhouse",
  "Lever",
  "Ashby"
];

const rolePattern =
  /\b(product manager|product owner|technical product owner|senior product manager|junior product manager|associate product manager|lead product manager|principal product manager|product director|head of product|chief product officer|cpo|vp of product|vp product)\b/i;

const europe = [
  "europe", "france", "germany", "spain", "italy", "portugal",
  "netherlands", "belgium", "switzerland", "austria", "ireland",
  "united kingdom", "uk", "poland", "sweden", "norway", "denmark",
  "finland", "greece", "romania", "czech", "hungary", "ukraine",
  "bulgaria", "croatia", "serbia", "slovakia", "slovenia",
  "estonia", "latvia", "lithuania", "luxembourg", "iceland",
  "cyprus", "malta", "moldova", "bosnia", "montenegro",
  "north macedonia", "albania"
];

const asia = [
  "asia", "apac", "singapore", "india", "japan", "china",
  "south korea", "korea", "hong kong", "taiwan", "thailand",
  "vietnam", "indonesia", "malaysia", "philippines", "pakistan",
  "bangladesh", "sri lanka", "nepal", "uae", "united arab emirates",
  "saudi arabia", "qatar", "israel", "turkey", "cambodia",
  "myanmar", "laos", "mongolia", "macau"
];

function parseJobDate(value) {
  if (!value) return "";

  let timestamp;

  if (
    typeof value === "number" ||
    /^\d+$/.test(String(value).trim())
  ) {
    const number = Number(value);
    timestamp = number < 100000000000
      ? number * 1000
      : number;
  } else {
    timestamp = Date.parse(value);
  }

  if (!Number.isFinite(timestamp)) return "";

  const date = new Date(timestamp);

  if (
    date.getFullYear() < 2000 ||
    date.getFullYear() > 2100
  ) {
    return "";
  }

  return date.toISOString();
}

function toBoolean(value) {
  if (value === true || value === 1) return true;

  if (typeof value === "string") {
    return ["true", "yes", "1", "remote", "hybrid"]
      .includes(value.toLowerCase());
  }

  return false;
}

function normalize(job) {
  return {
    id: String(
      job.id ||
      job.url ||
      `${job.company}-${job.title}`
    ),
    title: job.title || "Untitled role",
    company: job.company || "Company not specified",
    location: job.location || "Location not specified",
    url: job.url || "",
    date: parseJobDate(job.date),
    type: Array.isArray(job.type)
      ? job.type.join(", ")
      : (job.type || "Not specified"),
    remote: toBoolean(job.remote),
    workplace: job.workplace || "",
    source: job.source || "Unknown",
    description: job.description || ""
  };
}

function isProductRole(job) {
  return rolePattern.test(job.title);
}

function matchesKeywords(job, query) {
  const cleaned = query.toLowerCase().trim();

  if (!cleaned) return true;

  if (cleaned === "product manager") {
    return isProductRole(job);
  }

  const words = cleaned.split(/\s+/).filter(Boolean);
  const content =
    `${job.title} ${job.description} ${job.company}`.toLowerCase();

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

  return patterns[level]
    ? patterns[level].test(title)
    : true;
}

function isRecent(date, range) {
  if (range === "Any time") return true;
  if (!date) return false;

  const timestamp = new Date(date).getTime();

  if (!Number.isFinite(timestamp)) return false;

  const age = Date.now() - timestamp;

  const days =
    range === "Past 24 hours" ? 1 :
    range === "Past 7 days" ? 7 : 30;

  return age >= -86400000 &&
    age <= days * 86400000;
}

function isRegionMatch(job, region) {
  if (region === "Worldwide") return true;

  const place = job.location.toLowerCase();

  if (place === "location not specified") return false;

  if (
    place.includes("worldwide") ||
    place.includes("anywhere")
  ) {
    return true;
  }

  if (region === "Europe") {
    return europe.some(country => place.includes(country));
  }

  if (region === "Asia") {
    return asia.some(country => place.includes(country));
  }

  return (
    europe.some(country => place.includes(country)) ||
    asia.some(country => place.includes(country))
  );
}

function cleanDescription(value) {
  if (!value) return "";

  return String(value)
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();
}

async function fetchJSON(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: {
      Accept: "application/json",
      ...(options.headers || {})
    }
  });

  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }

  return response.json();
}

// 1. JOBICY
async function getJobicy() {
  const url =
    "https://jobicy.com/api/v2/remote-jobs" +
    "?count=50&tag=product-management";

  const data = await fetchJSON(url);

  if (!Array.isArray(data.jobs)) {
    throw new Error("Unexpected Jobicy response");
  }

  return data.jobs.map(job => normalize({
    id: `jobicy-${job.id}`,
    title: job.jobTitle,
    company: job.companyName,
    location: job.jobGeo,
    url: job.url,
    date: job.pubDate,
    type: job.jobType || [],
    remote: true,
    source: "Jobicy",
    description: cleanDescription(job.jobDescription)
  }));
}

// 2. REMOTE OK
async function getRemoteOK() {
  const data = await fetchJSON("https://remoteok.com/api");

  if (!Array.isArray(data)) {
    throw new Error("Unexpected Remote OK response");
  }

  return data
    .slice(1)
    .filter(job => job && job.position && job.url)
    .map(job => normalize({
      id: `remoteok-${job.id || job.url}`,
      title: job.position,
      company: job.company,
      location: job.location || "Remote",
      url: job.url,
      date: job.date,
      type: job.tags || [],
      remote: true,
      source: "Remote OK",
      description: cleanDescription(job.description)
    }));
}

// 3. REMOTIVE
// Respecter les conditions Remotive : attribution et lien original.
// Vérifier les conditions d'utilisation avant toute republication publique.
async function getRemotive() {
  const queries = ["product manager", "product owner"];

  const responses = await Promise.all(
    queries.map(async query => {
      const url =
        "https://remotive.com/api/remote-jobs?search=" +
        encodeURIComponent(query);

      return fetchJSON(url);
    })
  );

  return responses.flatMap(data => {
    if (!Array.isArray(data.jobs)) return [];

    return data.jobs.map(job => normalize({
      id: `remotive-${job.id}`,
      title: job.title,
      company: job.company_name,
      location: job.candidate_required_location || "Remote",
      url: job.url,
      date: job.publication_date,
      type: job.job_type || "",
      remote: true,
      source: "Remotive",
      description: cleanDescription(job.description)
    }));
  });
}

// 4. ARBEITNOW
async function getArbeitnow() {
  const data = await fetchJSON(
    "https://www.arbeitnow.com/api/job-board-api"
  );

  if (!Array.isArray(data.data)) {
    throw new Error("Unexpected Arbeitnow response");
  }

  return data.data.map(job => normalize({
    id: `arbeitnow-${job.slug || job.url}`,
    title: job.title,
    company: job.company_name,
    location: job.location,
    url: job.url,
    date: job.created_at,
    type: job.job_types || [],
    remote: job.remote,
    source: "Arbeitnow",
    description: cleanDescription(job.description)
  }));
}

// 5. GREENHOUSE
// Requiert le token réel d'un tableau d'entreprise.
async function getGreenhouse() {
  if (!ATS_BOARDS.Greenhouse.length) return [];

  const results = await Promise.all(
    ATS_BOARDS.Greenhouse.map(async board => {
      const url =
        `https://boards-api.greenhouse.io/v1/boards/` +
        `${encodeURIComponent(board)}/jobs?content=true`;

      const data = await fetchJSON(url);

      return (data.jobs || []).map(job => {
        const location =
          job.location?.name ||
          (job.offices || [])
            .map(office => office.location || office.name)
            .filter(Boolean)
            .join(", ") ||
          "Location not specified";

        return normalize({
          id: `greenhouse-${board}-${job.id}`,
          title: job.title,
          company: data.name || board,
          location,
          url: job.absolute_url,
          date: job.updated_at,
          type: job.metadata?.employment_type || "",
          remote: /remote/i.test(location),
          source: "Greenhouse",
          description: cleanDescription(job.content)
        });
      });
    })
  );

  return results.flat();
}

// 6. LEVER
// Requiert le nom réel du site Lever.
// Lever bloque les requêtes CORS provenant de domaines externes.
// Pour GitHub Pages, un proxy/collecteur côté serveur sera nécessaire.
async function getLever() {
  if (!ATS_BOARDS.Lever.length) return [];

  const results = await Promise.all(
    ATS_BOARDS.Lever.map(async site => {
      const url =
        `https://api.lever.co/v0/postings/` +
        `${encodeURIComponent(site)}?mode=json`;

      const data = await fetchJSON(url);

      if (!Array.isArray(data)) return [];

      return data.map(job => normalize({
        id: `lever-${site}-${job.id}`,
        title: job.text,
        company: job.categories?.team || site,
        location: job.categories?.location || "Location not specified",
        url: job.hostedUrl || job.applyUrl,
        date: job.createdAt,
        type: job.categories?.commitment || "",
        remote: /remote/i.test(
          job.categories?.location || ""
        ),
        source: "Lever",
        description: cleanDescription(job.descriptionPlain)
      }));
    })
  );

  return results.flat();
}

// 7. ASHBY
// Requiert le nom réel du tableau de recrutement Ashby.
async function getAshby() {
  if (!ATS_BOARDS.Ashby.length) return [];

  const results = await Promise.all(
    ATS_BOARDS.Ashby.map(async board => {
      const url =
        `https://api.ashbyhq.com/posting-api/job-board/` +
        `${encodeURIComponent(board)}`;

      const data = await fetchJSON(url);

      return (data.jobs || [])
        .filter(job => job.isListed !== false)
        .map(job => {
          const address = job.address?.postalAddress;

          const location = [
            job.location,
            address?.addressLocality,
            address?.addressRegion,
            address?.addressCountry
          ].filter(Boolean).join(", ");

          return normalize({
            id: `ashby-${board}-${job.jobUrl}`,
            title: job.title,
            company: board,
            location: location || "Location not specified",
            url: job.jobUrl || job.applyUrl,
            date: job.publishedAt,
            type: job.employmentType || "",
            remote: job.isRemote ||
              job.workplaceType === "Remote",
            workplace: job.workplaceType || "",
            source: "Ashby",
            description: cleanDescription(job.descriptionPlain)
          });
        });
    })
  );

  return results.flat();
}

const SOURCE_TASKS = {
  Jobicy: getJobicy,
  "Remote OK": getRemoteOK,
  Remotive: getRemotive,
  Arbeitnow: getArbeitnow,
  Greenhouse: getGreenhouse,
  Lever: getLever,
  Ashby: getAshby
};

function sourceNeedsConfiguration(name) {
  return (
    name === "Greenhouse" ||
    name === "Lever" ||
    name === "Ashby"
  ) && ATS_BOARDS[name].length === 0;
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
    Jobicy: true,
    "Remote OK": true,
    Remotive: true,
    Arbeitnow: true,
    Greenhouse: true,
    Lever: true,
    Ashby: true
  });

  const update = (key, value) =>
    setFilters(current => ({
      ...current,
      [key]: value
    }));

  const activeCount = useMemo(
    () =>
      Object.entries(filters).filter(
        ([key, value]) => value && value !== initial[key]
      ).length,
    [filters]
  );

  const runSearch = async event => {
    event.preventDefault();

    setLoading(true);
    setSearched(true);
    setError("");
    setJobs([]);
    setSourceStatus({});

    const enabled = SOURCE_NAMES.filter(name => sources[name]);

    if (!enabled.length) {
      setError("Select at least one job source.");
      setLoading(false);
      return;
    }

    const ready = enabled.filter(
      name => !sourceNeedsConfiguration(name)
    );

    const statuses = {};

    enabled
      .filter(sourceNeedsConfiguration)
      .forEach(name => {
        statuses[name] =
          "Needs verified company job board identifiers";
      });

    if (!ready.length) {
      setSourceStatus(statuses);
      setError(
        "No configured source is ready. Greenhouse, Lever and Ashby need company board identifiers."
      );
      setLoading(false);
      return;
    }

    try {
      const results = await Promise.allSettled(
        ready.map(name => SOURCE_TASKS[name]())
      );

      let collected = [];
      let successfulSources = 0;

      results.forEach((result, index) => {
        const name = ready[index];

        if (result.status === "fulfilled") {
          successfulSources += 1;
          collected = collected.concat(result.value);

          statuses[name] = result.value.length
            ? `API reachable · ${result.value.length} offers received`
            : "API reachable · no offers returned";
        } else {
          statuses[name] =
            "Unavailable: " +
            (result.reason?.message || "Unknown error");
        }
      });

      const unique = new Map();

      collected
        .filter(isProductRole)
        .forEach(job => {
          const key = (
            `${job.company}|${job.title}|${job.location}`
          ).toLowerCase()
            .replace(/\s+/g, " ")
            .trim();

          if (!unique.has(key)) {
            unique.set(key, job);
          }
        });

      setJobs([...unique.values()]);
      setSourceStatus(statuses);

      if (successfulSources === 0) {
        setError(
          "No source could be reached. Check the connection or try again later."
        );
      }
    } catch (searchError) {
      setError(
        searchError.message ||
        "An unexpected search error occurred."
      );
    } finally {
      setLoading(false);
    }
  };

  const filteredJobs = jobs.filter(job => {
    if (!isRegionMatch(job, filters.location)) return false;

    if (
      filters.workMode === "Remote" &&
      !job.remote
    ) {
      return false;
    }

    if (
      filters.workMode === "On-site" &&
      (
        job.remote ||
        /remote/i.test(job.location) ||
        job.workplace === "Remote"
      )
    ) {
      return false;
    }

    if (
      filters.workMode === "Hybrid" &&
      !(
        /hybrid/i.test(
          job.location + " " + job.description + " " + job.workplace
        )
      )
    ) {
      return false;
    }

    if (!isRecent(job.date, filters.date)) return false;

    if (
      filters.contract !== "Any contract" &&
      !job.type.toLowerCase().includes(
        filters.contract.toLowerCase()
      )
    ) {
      return false;
    }

    if (!matchesKeywords(job, filters.keywords)) return false;

    if (!matchesSeniority(job, filters.seniority)) return false;

    return true;
  });

  const toggleSave = job =>
    setSaved(current =>
      current.some(item => item.id === job.id)
        ? current.filter(item => item.id !== job.id)
        : [...current, job]
    );

  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brandmark">
            <Globe2 size={19} />
          </div>
          <div>
            <b>PRODUCT JOBS</b>
            <span>INTELLIGENCE ENGINE</span>
          </div>
        </div>

        <div className="side-label">WORKSPACE</div>

        <button className="nav active">
          <Search size={17} /> Job discovery
        </button>

        <button
          className="nav"
          onClick={() =>
            alert(
              saved.map(job => job.title).join("\n") ||
              "No saved jobs yet."
            )
          }
        >
          <Bookmark size={17} />
          Saved jobs
          <span className="count">{saved.length}</span>
        </button>

        <button
          className="nav"
          onClick={() =>
            alert("Search history is not available yet.")
          }
        >
          <Clock3 size={17} /> Search history
        </button>

        <div className="side-label sources-label">
          LIVE DATA SOURCES
        </div>

        {SOURCE_NAMES.map(name => (
          <label className="source" key={name}>
            <span
              className={
                "dot " + (sources[name] ? "on" : "")
              }
            />
            <span>{name}</span>
            <input
              type="checkbox"
              checked={sources[name]}
              onChange={event =>
                setSources(current => ({
                  ...current,
                  [name]: event.target.checked
                }))
              }
            />
          </label>
        ))}

        <div className="sidebar-bottom">
          <div className="private">
            <ShieldCheck size={16} />
            <div>
              <b>Public demo</b>
              <small>Real listings only</small>
            </div>
          </div>

          <button
            className="nav"
            onClick={() =>
              alert("Source status is shown after a search.")
            }
          >
            <Settings2 size={17} /> Source status
          </button>
        </div>
      </aside>

      <main className="main">
        <header className="topbar">
          <div className="crumb">
            Workspace <span>/</span> Product jobs
          </div>

          <div className="topright">
            <span className="status">
              <i /> Live search
            </span>
            <div className="avatar">PJ</div>
          </div>
        </header>

        <section className="intro">
          <div className="eyebrow">
            <Sparkles size={14} /> PRODUCT CAREER RADAR
          </div>

          <h1>
            Find your next<br />
            <em>product opportunity.</em>
          </h1>

          <p>
            Search real Product Manager and Product Owner
            vacancies across Europe and Asia.
          </p>
        </section>

        <form className="search-card" onSubmit={runSearch}>
          <div className="search-heading">
            <div>
              <span className="section-kicker">
                01 / DISCOVER
              </span>
              <h2>Build your search</h2>
            </div>

            <span className="world-pill">
              <Globe2 size={14} /> Europe + Asia
            </span>
          </div>

          <label className="field-label">
            ROLE OR KEYWORDS
          </label>

          <div className="keyword-wrap">
            <Search size={18} />

            <input
              value={filters.keywords}
              onChange={event =>
                update("keywords", event.target.value)
              }
              placeholder="Product Manager, Product Owner, CPO..."
            />

            <button
              className="clear"
              type="button"
              onClick={() => update("keywords", "")}
            >
              Clear
            </button>
          </div>

          <div className="filters">
            <Field label="REGION">
              <select
                value={filters.location}
                onChange={event =>
                  update("location", event.target.value)
                }
              >
                {[
                  "Europe + Asia",
                  "Europe",
                  "Asia",
                  "Worldwide"
                ].map(value => (
                  <option key={value}>{value}</option>
                ))}
              </select>
            </Field>

            <Field label="WORK ARRANGEMENT">
              <select
                value={filters.workMode}
                onChange={event =>
                  update("workMode", event.target.value)
                }
              >
                {[
                  "Any arrangement",
                  "Remote",
                  "Hybrid",
                  "On-site"
                ].map(value => (
                  <option key={value}>{value}</option>
                ))}
              </select>
            </Field>

            <Field label="SENIORITY">
              <select
                value={filters.seniority}
                onChange={event =>
                  update("seniority", event.target.value)
                }
              >
                {[
                  "Any seniority",
                  "Entry level",
                  "Mid-level",
                  "Senior",
                  "Lead",
                  "Director",
                  "VP",
                  "C-level"
                ].map(value => (
                  <option key={value}>{value}</option>
                ))}
              </select>
            </Field>

            <Field label="POSTED">
              <select
                value={filters.date}
                onChange={event =>
                  update("date", event.target.value)
                }
              >
                {[
                  "Any time",
                  "Past 24 hours",
                  "Past 7 days",
                  "Past 30 days"
                ].map(value => (
                  <option key={value}>{value}</option>
                ))}
              </select>
            </Field>

            <Field label="CONTRACT">
              <select
                value={filters.contract}
                onChange={event =>
                  update("contract", event.target.value)
                }
              >
                {[
                  "Any contract",
                  "Full-time",
                  "Part-time",
                  "Contract",
                  "Freelance",
                  "Internship"
                ].map(value => (
                  <option key={value}>{value}</option>
                ))}
              </select>
            </Field>
          </div>

          <div className="search-footer">
            <span>
              <SlidersHorizontal size={15} />
              {activeCount} custom filters
            </span>

            <button
              className="primary"
              type="submit"
              disabled={loading}
            >
              {loading ? (
                <>
                  <RefreshCw size={16} /> Searching...
                </>
              ) : (
                <>
                  Search opportunities
                  <ArrowUpRight size={16} />
                </>
              )}
            </button>
          </div>
        </form>

        <section className="results">
          <div className="results-head">
            <div>
              <span className="section-kicker">
                02 / MATCHES
              </span>
              <h2>
                {loading
                  ? "Searching sources..."
                  : `${filteredJobs.length} matching opportunities`}
              </h2>
            </div>

            <span className="sort">
              Real listings only
              <ChevronDown size={14} />
            </span>
          </div>

          {Object.entries(sourceStatus).length > 0 && (
            <div
              className="empty-note"
              style={{
                marginBottom: 16,
                display: "block"
              }}
            >
              {Object.entries(sourceStatus).map(
                ([name, status]) => (
                  <div key={name}>
                    {name}: {status}
                  </div>
                )
              )}
            </div>
          )}

          {error && (
            <div className="empty">
              <p>{error}</p>
            </div>
          )}

          {!loading &&
            searched &&
            filteredJobs.length === 0 &&
            !error && (
              <div className="empty">
                <div className="empty-icon">
                  <BriefcaseBusiness size={22} />
                </div>

                <h3>No matching Product roles found</h3>

                <p>
                  Try Worldwide, select more sources, or broaden
                  the date filter. No sample jobs are displayed.
                </p>
              </div>
            )}

          <div style={{ display: "grid", gap: 14 }}>
            {filteredJobs.map(job => (
              <article
                key={job.id}
                className="empty"
                style={{
                  textAlign: "left",
                  padding: 22
                }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    gap: 12,
                    flexWrap: "wrap"
                  }}
                >
                  <div>
                    <h3 style={{ margin: "0 0 8px" }}>
                      {job.title}
                    </h3>
                    <b>{job.company}</b>
                  </div>

                  <button
                    className="clear"
                    type="button"
                    onClick={() => toggleSave(job)}
                  >
                    <Bookmark size={16} />
                    {saved.some(item => item.id === job.id)
                      ? "Saved"
                      : "Save"}
                  </button>
                </div>

                <p style={{ margin: "12px 0" }}>
                  <MapPin
                    size={14}
                    style={{ verticalAlign: "middle" }}
                  />
                  {" "}{job.location}
                  {" · "}{job.type}
                  {" · "}{job.source}
                  {job.date &&
                    " · " +
                    new Date(job.date).toLocaleDateString()}
                </p>

                {job.url && (
                  <a
                    href={job.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 6
                    }}
                  >
                    View original offer
                    <ArrowUpRight size={15} />
                  </a>
                )}
              </article>
            ))}
          </div>

          {!searched && (
            <div className="empty">
              <div className="empty-icon">
                <BriefcaseBusiness size={22} />
              </div>

              <h3>
                Your product career search starts here.
              </h3>

              <p>
                Search the connected sources to retrieve real
                vacancies. No sample jobs are displayed.
              </p>

              <div className="empty-note">
                <ShieldCheck size={15} />
                Original application links · No sample jobs
              </div>
            </div>
          )}
        </section>

        <footer>
          PRODUCT JOBS INTELLIGENCE ENGINE
          <span>7 SOURCE CONNECTORS · BUILD 05</span>
        </footer>
      </main>
    </div>
  );
}

function Field({ label, children }) {
  return (
    <label className="field">
      <span className="field-label">{label}</span>
      {children}
    </label>
  );
}
