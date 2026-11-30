import React, { useMemo, useState } from "react";
import { Search, Globe2, SlidersHorizontal, Bookmark, Clock3, Sparkles, BriefcaseBusiness, MapPin, ArrowUpRight, Settings2, ShieldCheck, ChevronDown } from "lucide-react";

const initial = { keywords: "", location: "Worldwide", workMode: "Any arrangement", seniority: "Any seniority", date: "Any time", contract: "Any contract", salary: "" };

export default function App() {
  const [filters, setFilters] = useState(initial);
  const [saved, setSaved] = useState([]);
  const [searched, setSearched] = useState(false);
  const [sources, setSources] = useState({ greenhouse: true, lever: true, adzuna: false, remotive: false });
  const update = (key, value) => setFilters(v => ({...v, [key]: value}));
  const activeCount = useMemo(() => Object.entries(filters).filter(([k,v]) => v && v !== initial[k]).length, [filters]);
  const runSearch = (e) => { e.preventDefault(); setSearched(true); };
  return <div className="shell">
    <aside className="sidebar">
      <div className="brand"><div className="brandmark"><Globe2 size={19}/></div><div><b>GLOBAL JOB</b><span>INTELLIGENCE ENGINE</span></div></div>
      <div className="side-label">WORKSPACE</div>
      <button className="nav active"><Search size={17}/> Job discovery</button>
      <button className="nav" onClick={()=>alert("Saved jobs will be enabled when real job-source integrations are connected.")}><Bookmark size={17}/> Saved jobs <span className="count">{saved.length}</span></button>
      <button className="nav" onClick={()=>alert("Search history will be enabled in the next build.")}><Clock3 size={17}/> Search history</button>
      <div className="side-label sources-label">DATA SOURCES</div>
      {Object.entries(sources).map(([key,on])=><label className="source" key={key}><span className={"dot "+(on?"on":"")}></span><span>{({greenhouse:"Greenhouse",lever:"Lever",adzuna:"Adzuna",remotive:"Remotive"})[key]}</span><input type="checkbox" checked={on} onChange={e=>setSources(s=>({...s,[key]:e.target.checked}))}/></label>)}
      <div className="sidebar-bottom"><div className="private"><ShieldCheck size={16}/><div><b>Private workspace</b><small>Personal use only</small></div></div><button className="nav" onClick={()=>alert("Source configuration will be added after the first real connector is tested.")}><Settings2 size={17}/> Settings</button></div>
    </aside>
    <main className="main">
      <header className="topbar"><div className="crumb">Workspace <span>/</span> Job discovery</div><div className="topright"><span className="status"><i/> Prototype</span><div className="avatar">GJ</div></div></header>
      <section className="intro"><div className="eyebrow"><Sparkles size={14}/> YOUR CAREER RADAR</div><h1>Find your next<br/><em>great opportunity.</em></h1><p>Search across global talent markets. Bring opportunities together, remove duplicates and focus on the roles that matter.</p></section>
      <form className="search-card" onSubmit={runSearch}>
        <div className="search-heading"><div><span className="section-kicker">01 / DISCOVER</span><h2>Build your search</h2></div><span className="world-pill"><Globe2 size={14}/> Worldwide enabled</span></div>
        <label className="field-label">ROLE, SKILLS OR KEYWORDS</label>
        <div className="keyword-wrap"><Search size={18}/><input value={filters.keywords} onChange={e=>update("keywords",e.target.value)} placeholder="e.g. Product Director, Strategy, Growth..." /><button className="clear" type="button" onClick={()=>update("keywords","")}>Clear</button></div>
        <div className="filters">
          <Field label="LOCATION"><select value={filters.location} onChange={e=>update("location",e.target.value)}>{["Worldwide","United States","Canada","United Kingdom","France","Germany","Singapore","United Arab Emirates","Australia","Japan"].map(x=><option>{x}</option>)}</select></Field>
          <Field label="WORK ARRANGEMENT"><select value={filters.workMode} onChange={e=>update("workMode",e.target.value)}>{["Any arrangement","Remote","Hybrid","On-site"].map(x=><option>{x}</option>)}</select></Field>
          <Field label="SENIORITY"><select value={filters.seniority} onChange={e=>update("seniority",e.target.value)}>{["Any seniority","Entry level","Mid-level","Senior","Lead","Director","VP","C-level"].map(x=><option>{x}</option>)}</select></Field>
          <Field label="POSTED"><select value={filters.date} onChange={e=>update("date",e.target.value)}>{["Any time","Past 24 hours","Past 7 days","Past 30 days"].map(x=><option>{x}</option>)}</select></Field>
          <Field label="CONTRACT"><select value={filters.contract} onChange={e=>update("contract",e.target.value)}>{["Any contract","Full-time","Part-time","Contract","Freelance","Internship"].map(x=><option>{x}</option>)}</select></Field>
          <Field label="MINIMUM SALARY"><input value={filters.salary} onChange={e=>update("salary",e.target.value)} placeholder="e.g. 80000 USD" /></Field>
        </div>
        <div className="search-footer"><span><SlidersHorizontal size={15}/> {activeCount} custom filter{activeCount===1?"":"s"} applied</span><button className="primary" type="submit">Search opportunities <ArrowUpRight size={16}/></button></div>
      </form>
      <section className="results">
        <div className="results-head"><div><span className="section-kicker">02 / MATCHES</span><h2>{searched ? "Search ready" : "Your opportunities"}</h2></div><button className="sort" onClick={()=>alert("Sorting will be available when live job results are connected.")}>Sort: Relevance <ChevronDown size={14}/></button></div>
        <div className="empty">
          <div className="empty-icon"><BriefcaseBusiness size={22}/></div>
          <h3>{searched ? "Your search is configured." : "Your next opportunity starts here."}</h3>
          <p>{searched ? "The search interface is ready, but no live sources have been connected yet. We won't invent listings or show sample jobs as real results." : "Set your criteria above. Once live job sources are connected, matching opportunities will appear here."}</p>
          <div className="empty-note"><ShieldCheck size={15}/> Real listings only · Original application links · No fabricated results</div>
        </div>
      </section>
      <footer>GLOBAL JOB INTELLIGENCE ENGINE <span>PRIVATE WORKSPACE · BUILD 01</span></footer>
    </main>
  </div>;
}
function Field({label, children}) { return <label className="field"><span className="field-label">{label}</span>{children}</label>; }
