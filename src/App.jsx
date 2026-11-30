
import React, { useMemo, useState } from "react";

const SOURCES = ["Remotive", "Arbeitnow", "Jobicy"];

const ROLE_PATTERN =
  /\b(product manager|product owner|technical product owner|technical product manager|associate product manager|junior product manager|senior product manager|lead product manager|principal product manager|group product manager|product director|head of product|chief product officer|cpo)\b/i;

function clean(value = "") {
  return String(value)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function parseDate(value) {
  if (!value) return null;

  if (typeof value === "number") {
    const timestamp = value < 1000000000000 ? value * 1000 : value;
    const date = new Date(timestamp);
    return Number.isNaN(date.getTime()) ? null : date;
  }

  if (/^\d{10,13}$/.test(String(value))) {
    const number = Number(value);
    return parseDate(number);
  }

  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function formatDate(value) {
  const date = parseDate(value);
  return date ? date.toLocaleDateString("fr-FR") : "Date non précisée";
}

function normalizeJob(job, source) {
  const title =
    job.title ||
    job.position ||
    job.job_title ||
    "";

  const company =
    job.company_name ||
    job.company ||
    job.companyName ||
    "Entreprise non précisée";

  const location =
    job.candidate_required_location ||
    job.location ||
    job.city ||
    job.country ||
    "Lieu non précisé";

  const url =
    job.url ||
    job.job_url ||
    job.apply_url ||
    job.link ||
    "";

  const date =
    job.publication_date ||
    job.created_at ||
    job.date ||
    job.pubDate ||
    null;

  const description =
    job.description ||
    job.job_description ||
    "";

  const remote =
    job.remote === true ||
    job.remote === "true" ||
    job.remote === 1 ||
    /remote|work from home|télétravail/i.test(
      `${location} ${job.job_type || ""}`
    );

  return {
    id: `${source}-${url || company + title}`,
    title: String(title).trim(),
    company: String(company).trim(),
    location: String(location).trim(),
    url,
    date,
    description: String(description).replace(/<[^>]*>/g, " "),
    remote,
    contract: job.job_type || job.contract_type || "Non précisé",
    source
  };
}

function isProductRole(job) {
  return ROLE_PATTERN.test(job.title);
}

function matchesQuery(job, query) {
  const q = clean(query);
  if (!q) return true;

  // Recherche volontairement limitée au titre :
  // une mention dans la description ne suffit pas.
  return clean(job.title).includes(q);
}

function getSeniority(title) {
  const t = clean(title);

  if (/\b(chief|cpo|head|director)\b/.test(t)) return "Direction";
  if (/\b(principal|lead|staff|group)\b/.test(t)) return "Leadership";
  if (/\b(senior|sr)\b/.test(t)) return "Senior";
  if (/\b(junior|associate|assistant|entry level)\b/.test(t)) return "Junior";

  return "Intermédiaire";
}

function matchesRegion(location, region) {
  if (region === "Toutes les régions") return true;

  const text = clean(location);

  if (/worldwide|anywhere|global|europe or asia/.test(text)) return true;

  const europe = [
    "europe", "france", "germany", "allemagne", "spain", "espagne",
    "italy", "italie", "portugal", "netherlands", "pays bas",
    "belgium", "belgique", "switzerland", "suisse", "united kingdom",
    "uk", "ireland", "irlande", "poland", "pologne", "sweden",
    "suede", "norway", "danemark", "denmark", "finland", "austria",
    "autriche", "greece", "grece", "romania", "roumanie",
    "czech", "hungary", "ukraine", "serbia", "croatia", "estonia"
  ];

  const asia = [
    "asia", "singapore", "india", "inde", "japan", "japon",
    "china", "chine", "hong kong", "south korea", "corée",
    "taiwan", "thailand", "thailande", "vietnam", "indonesia",
    "indonesie", "malaysia", "malaisie", "philippines",
    "pakistan", "bangladesh", "uae", "dubai", "emirates",
    "saudi", "israel", "turkey", "turquie"
  ];

  if (region === "Europe") {
    return europe.some(country => text.includes(clean(country)));
  }

  if (region === "Asie") {
    return asia.some(country => text.includes(clean(country)));
  }

  return true;
}

function matchesWorkMode(job, mode) {
  if (mode === "Tous") return true;

  const text = clean(`${job.location} ${job.description}`);

  if (mode === "Remote") {
    return job.remote || /\bremote|fully remote|work from home\b/.test(text);
  }

  if (mode === "Hybride") {
    return /\bhybrid|hybride\b/.test(text);
  }

  if (mode === "Sur site") {
    return !job.remote && !/\bhybrid|hybride\b/.test(text);
  }

  return true;
}

async function fetchJSON(url) {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Erreur HTTP ${response.status}`);
  }
  return response.json();
}

async function getRemotive() {
  const queries = ["product manager", "product owner"];

  const results = await Promise.all(
    queries.map(query =>
      fetchJSON(
        `https://remotive.com/api/remote-jobs?search=${encodeURIComponent(query)}`
      )
    )
  );

  return results.flatMap(data =>
    (data.jobs || []).map(job => normalizeJob(job, "Remotive"))
  );
}

async function getArbeitnow() {
  const data = await fetchJSON(
    "https://www.arbeitnow.com/api/job-board-api"
  );

  return (data.data || []).map(job =>
    normalizeJob(job, "Arbeitnow")
  );
}

async function getJobicy() {
  const data = await fetchJSON(
    "https://jobicy.com/api/v2/remote-jobs?count=50&tag=product-management"
  );

  return (data.jobs || []).map(job =>
    normalizeJob(job, "Jobicy")
  );
}

const SOURCE_FUNCTIONS = {
  Remotive: getRemotive,
  Arbeitnow: getArbeitnow,
  Jobicy: getJobicy
};

export default function App() {
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [error, setError] = useState("");
  const [statuses, setStatuses] = useState({});
  const [favorites, setFavorites] = useState([]);

  const [query, setQuery] = useState("Product Manager");
  const [region, setRegion] = useState("Europe");
  const [mode, setMode] = useState("Tous");
  const [seniority, setSeniority] = useState("Tous");
  const [dateRange, setDateRange] = useState("Toutes les dates");
  const [sourceSelection, setSourceSelection] = useState(SOURCES);

  async function runSearch() {
    setLoading(true);
    setError("");
    setHasSearched(true);
    setJobs([]);
    setStatuses({});

    const allJobs = [];
    const newStatuses = {};

    await Promise.all(
      sourceSelection.map(async source => {
        try {
          const results = await SOURCE_FUNCTIONS[source]();
          const productJobs = results.filter(isProductRole);

          allJobs.push(...productJobs);

          newStatuses[source] = {
            status: "Connecté",
            received: results.length,
            relevant: productJobs.length
          };
        } catch (err) {
          newStatuses[source] = {
            status: "Erreur",
            received: 0,
            relevant: 0,
            message: err.message
          };
        }
      })
    );

    // Déduplication : même URL, ou même entreprise + titre.
    const unique = new Map();

    allJobs.forEach(job => {
      const key = job.url
        ? job.url.toLowerCase().replace(/\/$/, "")
        : clean(`${job.company}-${job.title}-${job.location}`);

      if (!unique.has(key)) unique.set(key, job);
    });

    const finalJobs = [...unique.values()].sort((a, b) => {
      const dateA = parseDate(a.date)?.getTime() || 0;
      const dateB = parseDate(b.date)?.getTime() || 0;
      return dateB - dateA;
    });

    setJobs(finalJobs);
    setStatuses(newStatuses);

    if (finalJobs.length === 0) {
      setError(
        "Aucune offre Product Manager ou Product Owner trouvée dans les sources accessibles."
      );
    }

    setLoading(false);
  }

  const filteredJobs = useMemo(() => {
    return jobs.filter(job => {
      if (!matchesQuery(job, query)) return false;
      if (!matchesRegion(job.location, region)) return false;
      if (!matchesWorkMode(job, mode)) return false;

      if (
        seniority !== "Tous" &&
        getSeniority(job.title) !== seniority
      ) return false;

      if (dateRange !== "Toutes les dates") {
        const date = parseDate(job.date);
        if (!date) return false;

        const days = Number(dateRange);
        const age = (Date.now() - date.getTime()) / 86400000;

        if (age < 0 || age > days) return false;
      }

      return true;
    });
  }, [jobs, query, region, mode, seniority, dateRange]);

  function toggleFavorite(id) {
    setFavorites(current =>
      current.includes(id)
        ? current.filter(item => item !== id)
        : [...current, id]
    );
  }

  const styles = {
    page: {
      minHeight: "100vh",
      background: "#f5f6fa",
      color: "#182230",
      fontFamily: "Arial, sans-serif",
      padding: "28px",
      boxSizing: "border-box"
    },
    panel: {
      background: "#fff",
      border: "1px solid #e3e7ed",
      borderRadius: "12px",
      padding: "20px",
      marginBottom: "18px"
    },
    input: {
      width: "100%",
      boxSizing: "border-box",
      padding: "11px",
      border: "1px solid #ccd3dd",
      borderRadius: "7px",
      background: "#fff",
      fontSize: "14px"
    },
    button: {
      padding: "12px 20px",
      border: 0,
      borderRadius: "7px",
      background: "#2457d6",
      color: "#fff",
      fontWeight: 700,
      cursor: "pointer"
    },
    muted: { color: "#64748b", fontSize: "13px" }
  };

  function field(label, value, setter, options) {
    return (
      <label style={{ display: "block", minWidth: "150px", flex: 1 }}>
        <span style={{ display: "block", marginBottom: "7px", fontSize: "13px", fontWeight: 700 }}>
          {label}
        </span>
        <select
          style={styles.input}
          value={value}
          onChange={event => setter(event.target.value)}
        >
          {options.map(option => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </label>
    );
  }

  return (
    <main style={styles.page}>
      <div style={{ maxWidth: "1200px", margin: "0 auto" }}>
        <header style={{ marginBottom: "24px" }}>
          <div style={{ color: "#2457d6", fontWeight: 700, fontSize: "12px", letterSpacing: "2px" }}>
            PRODUCT JOBS INTELLIGENCE
          </div>
          <h1 style={{ fontSize: "30px", margin: "8px 0" }}>
            Product Jobs Finder
          </h1>
          <p style={styles.muted}>
            Recherche d'offres Product Manager et Product Owner en Europe et en Asie.
          </p>
        </header>

        <section style={styles.panel}>
          <h2 style={{ fontSize: "18px", marginTop: 0 }}>Recherche</h2>

          <label style={{ display: "block", fontSize: "13px", fontWeight: 700 }}>
            Intitulé exact à rechercher
            <input
              style={{ ...styles.input, marginTop: "7px" }}
              value={query}
              onChange={event => setQuery(event.target.value)}
              placeholder="Ex. Product Manager, Product Owner, Senior Product Manager"
            />
          </label>

          <div style={{ display: "flex", flexWrap: "wrap", gap: "14px", marginTop: "17px" }}>
            {field("Région", region, setRegion, [
              { value: "Europe", label: "Europe" },
              { value: "Asie", label: "Asie" },
              { value: "Toutes les régions", label: "Europe + Asie + autres" }
            ])}

            {field("Mode de travail", mode, setMode, [
              { value: "Tous", label: "Tous" },
              { value: "Remote", label: "Remote" },
              { value: "Hybride", label: "Hybride" },
              { value: "Sur site", label: "Sur site" }
            ])}

            {field("Séniorité", seniority, setSeniority, [
              { value: "Tous", label: "Tous les niveaux" },
              { value: "Junior", label: "Junior / Associate" },
              { value: "Intermédiaire", label: "Intermédiaire" },
              { value: "Senior", label: "Senior" },
              { value: "Leadership", label: "Lead / Principal" },
              { value: "Direction", label: "Head / Director / CPO" }
            ])}

            {field("Date de publication", dateRange, setDateRange, [
              { value: "Toutes les dates", label: "Toutes les dates" },
              { value: "7", label: "7 derniers jours" },
              { value: "30", label: "30 derniers jours" },
              { value: "90", label: "90 derniers jours" }
            ])}
          </div>

          <div style={{ marginTop: "18px" }}>
            <strong style={{ fontSize: "13px" }}>Sources à interroger</strong>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "18px", marginTop: "10px" }}>
              {SOURCES.map(source => (
                <label key={source} style={{ fontSize: "14px" }}>
                  <input
                    type="checkbox"
                    checked={sourceSelection.includes(source)}
                    onChange={event => {
                      setSourceSelection(current =>
                        event.target.checked
                          ? [...current, source]
                          : current.filter(item => item !== source)
                      );
                    }}
                  />{" "}
                  {source}
                </label>
              ))}
            </div>
          </div>

          <button
            style={{ ...styles.button, marginTop: "20px" }}
            onClick={runSearch}
            disabled={loading || sourceSelection.length === 0}
          >
            {loading ? "Recherche en cours..." : "Lancer la recherche"}
          </button>
        </section>

        {Object.keys(statuses).length > 0 && (
          <section style={styles.panel}>
            <h2 style={{ fontSize: "17px", marginTop: 0 }}>État des sources</h2>
            {Object.entries(statuses).map(([source, info]) => (
              <div
                key={source}
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  justifyContent: "space-between",
                  gap: "8px",
                  borderTop: "1px solid #edf0f4",
                  padding: "11px 0",
                  fontSize: "13px"
                }}
              >
                <strong>{source}</strong>
                <span>{info.status}</span>
                <span>{info.received} offres récupérées</span>
                <span>{info.relevant} offres Product filtrées</span>
                {info.message && <span>{info.message}</span>}
              </div>
            ))}
          </section>
        )}

        {hasSearched && (
          <section>
            <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: "10px", margin: "20px 0" }}>
              <h2 style={{ fontSize: "20px", margin: 0 }}>
                Résultats : {filteredJobs.length}
              </h2>
              <span style={styles.muted}>
                {favorites.length} offre(s) en favoris
              </span>
            </div>

            {error && jobs.length === 0 && (
              <div style={styles.panel}>{error}</div>
            )}

            {filteredJobs.map(job => (
              <article key={job.id} style={styles.panel}>
                <div style={{ display: "flex", justifyContent: "space-between", gap: "12px" }}>
                  <div>
                    <h3 style={{ margin: "0 0 8px", fontSize: "18px" }}>
                      {job.title}
                    </h3>
                    <strong>{job.company}</strong>
                    <p style={{ ...styles.muted, margin: "7px 0" }}>
                      {job.location} · {job.source}
                    </p>
                  </div>
                  <button
                    onClick={() => toggleFavorite(job.id)}
                    title="Ajouter aux favoris"
                    style={{
                      border: "1px solid #dce2eb",
                      borderRadius: "7px",
                      background: "#fff",
                      padding: "8px 12px",
                      cursor: "pointer",
                      height: "38px"
                    }}
                  >
                    {favorites.includes(job.id) ? "★" : "☆"}
                  </button>
                </div>

                <div style={{ ...styles.muted, margin: "10px 0" }}>
                  Publié : {formatDate(job.date)} · {getSeniority(job.title)}
                  {job.remote ? " · Remote" : ""}
                </div>

                {job.description && (
                  <p style={{ fontSize: "13px", lineHeight: 1.5 }}>
                    {job.description.slice(0, 350)}
                    {job.description.length > 350 ? "…" : ""}
                  </p>
                )}

                {job.url ? (
                  <a
                    href={job.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{ color: "#2457d6", fontWeight: 700, fontSize: "14px" }}
                  >
                    Voir l'offre originale et postuler →
                  </a>
                ) : (
                  <span style={styles.muted}>Lien de candidature indisponible</span>
                )}
              </article>
            ))}

            {jobs.length > 0 && filteredJobs.length === 0 && (
              <div style={styles.panel}>
                Aucune offre ne correspond à ces filtres. Essaie une autre région ou un autre intitulé.
              </div>
            )}
          </section>
        )}

        <footer style={{ ...styles.muted, marginTop: "28px" }}>
          Sources actuellement interrogées : Remotive, Arbeitnow et Jobicy.
          Les résultats dépendent de leurs flux publics et de leur disponibilité.
          Les autres plateformes ne sont pas encore connectées.
        </footer>
      </div>
    </main>
  );
}
