import React, { useState, useMemo, useCallback } from "react";
import {
  ResponsiveContainer,
  ComposedChart,
  Area,
  Scatter,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
  RadialBarChart,
  RadialBar,
  BarChart,
  Bar,
} from "recharts";
import {
  ShieldCheck,
  ShieldAlert,
  AlertTriangle,
  DollarSign,
  Server,
  Search,
  RefreshCw,
  X,
  ChevronDown,
  CheckCircle2,
  Circle,
  Activity,
  Zap,
  ArrowUpRight,
  ArrowDownRight,
  ArrowUpDown,
} from "lucide-react";

/* ----------------------------- design tokens ----------------------------- */
const COLORS = {
  bg0: "#24221D",
  bg1: "#2B2823",
  surface: "#332F28",
  surfaceHi: "#3D3830",
  border: "#4A4438",
  borderHi: "#5C5546",
  textHi: "#F1EAE0",
  textLo: "#B0A897",
  textFaint: "#7C7568",
  teal: "#4FB88A",
  violet: "#9B7EC4",
  aws: "#D98B3B",
  azure: "#5B8FBF",
  gcp: "#7FAE6A",
  critical: "#E2574C",
  high: "#E2A33E",
  medium: "#D6C24A",
  low: "#7FAE6A",
};

const SEVERITY_META = {
  critical: { label: "Critical", color: COLORS.critical, weight: 16 },
  high: { label: "High", color: COLORS.high, weight: 8 },
  medium: { label: "Medium", color: COLORS.medium, weight: 4 },
  low: { label: "Low", color: COLORS.low, weight: 1 },
};

const PROVIDERS = [
  { id: "aws", name: "AWS", color: COLORS.aws },
  { id: "azure", name: "Azure", color: COLORS.azure },
  { id: "gcp", name: "GCP", color: COLORS.gcp },
];

/* ----------------------------- mock data gen ----------------------------- */
function fmtDate(d) {
  return d.toISOString().slice(0, 10);
}

function generateTimeline(days) {
  const base = { aws: 420, azure: 310, gcp: 260 };
  const rows = [];
  for (let i = 0; i < days; i++) {
    const d = new Date();
    d.setDate(d.getDate() - (days - 1 - i));
    const row = { date: fmtDate(d), dayIndex: i };
    PROVIDERS.forEach((p) => {
      let val = base[p.id] + Math.sin(i / 6 + p.id.length) * 26 + (Math.random() - 0.5) * 36;
      if (Math.random() < 0.05) val += 140 + Math.random() * 220;
      row[p.id] = Math.max(40, Math.round(val));
    });
    row.total = row.aws + row.azure + row.gcp;
    rows.push(row);
  }
  return rows;
}

const ALERT_TEMPLATES = [
  { title: "Publicly exposed storage bucket", provider: "aws", severity: "critical", type: "Storage" },
  { title: "IAM role with wildcard (*) permissions", provider: "aws", severity: "high", type: "IAM" },
  { title: "Unencrypted database instance", provider: "aws", severity: "high", type: "Database" },
  { title: "Root account used for daily operations", provider: "aws", severity: "critical", type: "Identity" },
  { title: "Idle load balancer draining budget", provider: "aws", severity: "low", type: "Cost" },
  { title: "Unused elastic IP incurring charges", provider: "aws", severity: "low", type: "Cost" },
  { title: "MFA disabled on admin account", provider: "azure", severity: "critical", type: "Identity" },
  { title: "NSG rule allows inbound 0.0.0.0/0 on SSH", provider: "azure", severity: "high", type: "Network" },
  { title: "Storage account permits anonymous access", provider: "azure", severity: "medium", type: "Storage" },
  { title: "Disk snapshot shared publicly", provider: "azure", severity: "high", type: "Storage" },
  { title: "Outdated TLS policy on gateway", provider: "azure", severity: "medium", type: "Network" },
  { title: "Oversized VM running at 4% utilization", provider: "azure", severity: "low", type: "Cost" },
  { title: "Cloud Storage bucket is world-readable", provider: "gcp", severity: "critical", type: "Storage" },
  { title: "Overly permissive firewall rule", provider: "gcp", severity: "high", type: "Network" },
  { title: "Service account key not rotated in 180+ days", provider: "gcp", severity: "medium", type: "IAM" },
  { title: "Audit logging disabled on production project", provider: "gcp", severity: "medium", type: "Monitoring" },
  { title: "Orphaned persistent disk still billing", provider: "gcp", severity: "low", type: "Cost" },
];

const REGIONS = ["us-east-1", "us-west-2", "eu-west-1", "ap-south-1", "eastus", "westeurope", "asia-south1"];
const STATUSES = ["Open", "Open", "Open", "Investigating", "Resolved"];

const RECOMMENDATIONS = {
  Storage: "Restrict bucket policy to named principals and enable block-public-access.",
  IAM: "Scope the policy to specific actions/resources; remove wildcard grants.",
  Database: "Enable encryption at rest and enforce TLS for all connections.",
  Identity: "Enforce MFA org-wide and route root/admin usage through break-glass process.",
  Network: "Restrict ingress to known CIDR ranges; close unused ports.",
  Cost: "Right-size or terminate the resource; attach an idle-resource alarm.",
  Monitoring: "Re-enable audit logging and forward logs to a central SIEM.",
};

function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function generateAlerts(timeline, count) {
  const templates = [...ALERT_TEMPLATES];
  const alerts = [];
  for (let i = 0; i < count; i++) {
    const t = templates[i % templates.length];
    const day = timeline[Math.floor(Math.random() * timeline.length)];
    alerts.push({
      id: `AL-${1000 + i}`,
      title: t.title,
      provider: t.provider,
      severity: t.severity,
      type: t.type,
      resource: `${t.provider}-${t.type.toLowerCase()}-${String(100 + i).slice(-3)}`,
      region: pick(REGIONS),
      detected: day.date,
      dayIndex: day.dayIndex,
      status: pick(STATUSES),
      recommendation: RECOMMENDATIONS[t.type],
    });
  }
  return alerts.sort((a, b) => b.dayIndex - a.dayIndex);
}

const RESOURCE_TYPES = {
  aws: ["EC2 Instance", "S3 Bucket", "RDS Database", "Lambda Function", "ELB"],
  azure: ["VM", "Blob Storage", "SQL Database", "Function App", "Load Balancer"],
  gcp: ["Compute Instance", "Cloud Storage", "Cloud SQL", "Cloud Function", "Load Balancer"],
};

function generateResources(count) {
  const list = [];
  for (let i = 0; i < count; i++) {
    const provider = PROVIDERS[i % PROVIDERS.length].id;
    const type = pick(RESOURCE_TYPES[provider]);
    const statusRoll = Math.random();
    const status = statusRoll < 0.15 ? "Critical" : statusRoll < 0.4 ? "Warning" : "Secure";
    list.push({
      id: `RS-${2000 + i}`,
      name: `${type.split(" ")[0].toLowerCase()}-${provider}-${String(10 + i)}`,
      provider,
      type,
      region: pick(REGIONS),
      cost: Math.round(20 + Math.random() * 480),
      status,
    });
  }
  return list;
}

/* -------------------------------- helpers -------------------------------- */
function currency(n) {
  return `$${n.toLocaleString("en-US")}`;
}

function relativeDay(dateStr, timeline) {
  const last = timeline[timeline.length - 1];
  const idx = timeline.findIndex((r) => r.date === dateStr);
  if (idx === -1) return dateStr;
  const diff = last.dayIndex - idx;
  if (diff === 0) return "Today";
  if (diff === 1) return "Yesterday";
  return `${diff}d ago`;
}

/* ------------------------------ subcomponents ----------------------------- */
function KpiCard({ icon: Icon, label, value, sub, trend, accent }) {
  return (
    <div className="cod-card cod-kpi" style={{ borderLeftColor: accent }}>
      <div className="cod-kpi-top">
        <span className="cod-kpi-eyebrow">
          <Icon size={13} strokeWidth={2.2} color={accent} />
          {label}
        </span>
        {trend != null && (
          <span className={`cod-trend ${trend >= 0 ? "up" : "down"}`}>
            {trend >= 0 ? <ArrowUpRight size={12} /> : <ArrowDownRight size={12} />}
            {Math.abs(trend)}%
          </span>
        )}
      </div>
      <div className="cod-kpi-value">{value}</div>
      {sub && <div className="cod-kpi-sub">{sub}</div>}
    </div>
  );
}

function Badge({ severity }) {
  const meta = SEVERITY_META[severity];
  return (
    <span className="cod-badge" style={{ color: meta.color, background: `${meta.color}1A`, borderColor: `${meta.color}40` }}>
      <span className="cod-dot" style={{ background: meta.color }} />
      {meta.label}
    </span>
  );
}

function StatusPill({ status }) {
  const map = {
    Open: { color: COLORS.critical, icon: Circle },
    Investigating: { color: COLORS.high, icon: Activity },
    Resolved: { color: COLORS.teal, icon: CheckCircle2 },
  };
  const m = map[status];
  const Icon = m.icon;
  return (
    <span className="cod-status-pill" style={{ color: m.color }}>
      <Icon size={12} />
      {status}
    </span>
  );
}

function ProviderTag({ id }) {
  const p = PROVIDERS.find((x) => x.id === id);
  return (
    <span className="cod-provider-tag" style={{ color: p.color, borderColor: `${p.color}40`, background: `${p.color}14` }}>
      {p.name}
    </span>
  );
}

function ResourceStatusTag({ status }) {
  const map = { Secure: COLORS.teal, Warning: COLORS.high, Critical: COLORS.critical };
  return (
    <span className="cod-status-pill" style={{ color: map[status] }}>
      <span className="cod-dot" style={{ background: map[status] }} />
      {status}
    </span>
  );
}

/* --------------------------------- main app -------------------------------- */
const RANGE_OPTIONS = [
  { id: 7, label: "7D" },
  { id: 30, label: "30D" },
  { id: 90, label: "90D" },
];

export default function CloudOpsDashboard() {
  const fullTimeline = useMemo(() => generateTimeline(90), []);
  const [alerts, setAlerts] = useState(() => generateAlerts(fullTimeline, 17));
  const [resources] = useState(() => generateResources(14));

  const [range, setRange] = useState(30);
  const [providerFilter, setProviderFilter] = useState("all");
  const [severityFilter, setSeverityFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [selectedAlert, setSelectedAlert] = useState(null);
  const [resourceSort, setResourceSort] = useState({ key: "cost", dir: "desc" });
  const [toast, setToast] = useState(null);

  const timeline = useMemo(() => fullTimeline.slice(-range), [fullTimeline, range]);

  const filteredAlerts = useMemo(() => {
    const minDay = timeline[0].dayIndex;
    return alerts
      .filter((a) => a.dayIndex >= minDay)
      .filter((a) => providerFilter === "all" || a.provider === providerFilter)
      .filter((a) => severityFilter === "all" || a.severity === severityFilter)
      .filter((a) => (search ? (a.title + a.resource).toLowerCase().includes(search.toLowerCase()) : true));
  }, [alerts, timeline, providerFilter, severityFilter, search]);

  const filteredResources = useMemo(() => {
    let list = resources.filter((r) => providerFilter === "all" || r.provider === providerFilter);
    list = list.filter((r) => (search ? (r.name + r.type).toLowerCase().includes(search.toLowerCase()) : true));
    list = [...list].sort((a, b) => {
      const dir = resourceSort.dir === "asc" ? 1 : -1;
      if (resourceSort.key === "cost") return (a.cost - b.cost) * dir;
      return a[resourceSort.key].localeCompare(b[resourceSort.key]) * dir;
    });
    return list;
  }, [resources, providerFilter, search, resourceSort]);

  const totalSpend = useMemo(() => timeline.reduce((s, r) => s + (providerFilter === "all" ? r.total : r[providerFilter]), 0), [timeline, providerFilter]);
  const anomalyCount = useMemo(() => {
    const key = providerFilter === "all" ? "total" : providerFilter;
    const vals = timeline.map((r) => r[key]);
    const mean = vals.reduce((a, b) => a + b, 0) / vals.length;
    return vals.filter((v) => v > mean * 1.35).length;
  }, [timeline, providerFilter]);

  const openAlerts = filteredAlerts.filter((a) => a.status !== "Resolved");
  const criticalOpen = openAlerts.filter((a) => a.severity === "critical").length;

  const securityScore = useMemo(() => {
    const penalty = openAlerts.reduce((s, a) => s + SEVERITY_META[a.severity].weight, 0);
    return Math.max(22, Math.min(99, 100 - penalty));
  }, [openAlerts]);

  const providerScores = useMemo(
    () =>
      PROVIDERS.map((p) => {
        const pOpen = alerts.filter((a) => a.provider === p.id && a.status !== "Resolved");
        const penalty = pOpen.reduce((s, a) => s + SEVERITY_META[a.severity].weight, 0);
        return { ...p, score: Math.max(20, Math.min(99, 100 - penalty)) };
      }),
    [alerts]
  );

  const costByProvider = useMemo(
    () =>
      PROVIDERS.map((p) => ({
        name: p.name,
        value: timeline.reduce((s, r) => s + r[p.id], 0),
        color: p.color,
      })),
    [timeline]
  );

  const alertsBySeverity = useMemo(() => {
    return Object.keys(SEVERITY_META).map((sev) => ({
      name: SEVERITY_META[sev].label,
      value: openAlerts.filter((a) => a.severity === sev).length,
      color: SEVERITY_META[sev].color,
    }));
  }, [openAlerts]);

  const SEVERITY_RANK = { critical: 3, high: 2, medium: 1, low: 0 };

  const chartData = useMemo(() => {
    const minDay = timeline[0].dayIndex;
    const dayToSeverity = new Map();
    alerts
      .filter((a) => a.dayIndex >= minDay && (providerFilter === "all" || a.provider === providerFilter))
      .forEach((a) => {
        const current = dayToSeverity.get(a.dayIndex);
        if (!current || SEVERITY_RANK[a.severity] > SEVERITY_RANK[current]) {
          dayToSeverity.set(a.dayIndex, a.severity);
        }
      });
    return timeline.map((row) => {
      const severity = dayToSeverity.get(row.dayIndex);
      return severity ? { ...row, incidentY: row.total, incidentSeverity: severity } : { ...row, incidentY: null, incidentSeverity: null };
    });
  }, [alerts, timeline, providerFilter]);

  const resolveAlert = useCallback((id) => {
    setAlerts((prev) => prev.map((a) => (a.id === id ? { ...a, status: "Resolved" } : a)));
    setToast({ msg: "Alert marked resolved", tone: "teal" });
    setTimeout(() => setToast(null), 2400);
    setSelectedAlert((sel) => (sel && sel.id === id ? { ...sel, status: "Resolved" } : sel));
  }, []);

  const simulateIncident = useCallback(() => {
    const t = pick(ALERT_TEMPLATES);
    const today = fullTimeline[fullTimeline.length - 1];
    const newAlert = {
      id: `AL-${Math.floor(Math.random() * 9000 + 1000)}`,
      title: t.title,
      provider: t.provider,
      severity: t.severity,
      type: t.type,
      resource: `${t.provider}-${t.type.toLowerCase()}-${Math.floor(Math.random() * 900 + 100)}`,
      region: pick(REGIONS),
      detected: today.date,
      dayIndex: today.dayIndex,
      status: "Open",
      recommendation: RECOMMENDATIONS[t.type],
    };
    setAlerts((prev) => [newAlert, ...prev]);
    setToast({ msg: `New ${SEVERITY_META[t.severity].label.toLowerCase()} alert simulated`, tone: SEVERITY_META[t.severity].color });
    setTimeout(() => setToast(null), 2600);
  }, [fullTimeline]);

  const toggleSort = (key) => {
    setResourceSort((prev) => (prev.key === key ? { key, dir: prev.dir === "asc" ? "desc" : "asc" } : { key, dir: "desc" }));
  };

  return (
    <div className="cod-root">
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Fraunces:ital,wght@0,500;0,600;1,500;1,600&family=Work+Sans:wght@400;500;600;700&family=Space+Mono:wght@400;700&display=swap');

        .cod-root {
          --font-display: 'Fraunces', Georgia, serif;
          --font-body: 'Work Sans', ui-sans-serif, system-ui, sans-serif;
          --font-mono: 'Space Mono', ui-monospace, monospace;
          background:
            radial-gradient(1000px 460px at 15% -8%, rgba(155,126,196,0.07), transparent 60%),
            radial-gradient(800px 420px at 100% 10%, rgba(79,184,138,0.05), transparent 55%),
            ${COLORS.bg0};
          color: ${COLORS.textHi};
          font-family: var(--font-body);
          min-height: 100vh;
          padding: 28px clamp(14px, 3vw, 40px) 60px;
          -webkit-font-smoothing: antialiased;
        }
        .cod-root * { box-sizing: border-box; }
        .cod-root ::-webkit-scrollbar { height: 8px; width: 8px; }
        .cod-root ::-webkit-scrollbar-thumb { background: ${COLORS.borderHi}; border-radius: 8px; }
        .cod-root ::-webkit-scrollbar-track { background: transparent; }

        .cod-card {
          background: linear-gradient(180deg, ${COLORS.surface}, ${COLORS.bg1});
          border: 1px solid ${COLORS.border};
          border-radius: 14px;
        }

        /* header */
        .cod-header { display:flex; align-items:center; justify-content:space-between; gap:16px; flex-wrap:wrap; margin-bottom:22px; }
        .cod-brand { display:flex; align-items:center; gap:13px; }
        .cod-brand-mark {
          width:36px; height:36px; border-radius:8px;
          background: ${COLORS.textHi};
          display:flex; align-items:center; justify-content:center;
        }
        .cod-brand-title { font-family: var(--font-display); font-weight:600; font-style:italic; font-size:20px; letter-spacing:0; }
        .cod-brand-sub { font-size:11px; color:${COLORS.textLo}; font-family: var(--font-mono); letter-spacing:0.03em; display:flex; align-items:center; gap:6px; }
        .cod-live-dot { width:6px; height:6px; border-radius:50%; background:${COLORS.teal}; box-shadow:0 0 0 0 rgba(79,184,138,0.55); animation: cod-pulse 2s infinite; }
        @keyframes cod-pulse {
          0% { box-shadow: 0 0 0 0 rgba(79,184,138,0.5); }
          70% { box-shadow: 0 0 0 7px rgba(79,184,138,0); }
          100% { box-shadow: 0 0 0 0 rgba(79,184,138,0); }
        }

        .cod-header-actions { display:flex; align-items:center; gap:10px; flex-wrap:wrap; }
        .cod-range { display:flex; background:${COLORS.surface}; border:1px solid ${COLORS.border}; border-radius:10px; padding:3px; gap:2px; }
        .cod-range button {
          border:none; background:transparent; color:${COLORS.textLo}; font-family:var(--font-mono); font-size:11.5px;
          padding:6px 11px; border-radius:7px; cursor:pointer; transition: all .15s ease;
        }
        .cod-range button.active { background:${COLORS.surfaceHi}; color:${COLORS.textHi}; box-shadow: inset 0 0 0 1px ${COLORS.borderHi}; }
        .cod-range button:hover:not(.active) { color:${COLORS.textHi}; }

        .cod-btn-primary {
          display:flex; align-items:center; gap:7px; cursor:pointer;
          background: ${COLORS.textHi};
          border: 1.5px solid ${COLORS.textHi};
          color: ${COLORS.bg0}; font-weight:600; font-size:12px; font-family:var(--font-mono);
          text-transform:uppercase; letter-spacing:0.03em;
          padding:9px 15px; border-radius:5px; transition: transform .12s ease, opacity .12s ease;
        }
        .cod-btn-primary:hover { transform: translateY(-1px); opacity:0.85; }
        .cod-btn-primary:active { transform: translateY(0); }

        /* filter bar */
        .cod-filterbar { display:flex; align-items:center; gap:10px; flex-wrap:wrap; margin-bottom:20px; }
        .cod-chip {
          display:flex; align-items:center; gap:7px; padding:7px 12px; border-radius:9px; cursor:pointer;
          border:1px solid ${COLORS.border}; background:${COLORS.surface}; color:${COLORS.textLo};
          font-size:12.5px; font-weight:500; transition: all .15s ease; user-select:none;
        }
        .cod-chip:hover { color:${COLORS.textHi}; border-color:${COLORS.borderHi}; }
        .cod-chip.active { color:${COLORS.textHi}; border-color:${COLORS.borderHi}; background:${COLORS.surfaceHi}; }
        .cod-chip-dot { width:7px; height:7px; border-radius:50%; }

        .cod-searchwrap { position:relative; margin-left:auto; }
        .cod-searchwrap svg { position:absolute; left:11px; top:50%; transform:translateY(-50%); color:${COLORS.textFaint}; }
        .cod-searchwrap input {
          background:${COLORS.surface}; border:1px solid ${COLORS.border}; border-radius:9px;
          padding:8px 12px 8px 32px; font-size:12.5px; color:${COLORS.textHi}; width:220px; outline:none;
          font-family: var(--font-body); transition: border-color .15s ease;
        }
        .cod-searchwrap input::placeholder { color:${COLORS.textFaint}; }
        .cod-searchwrap input:focus { border-color:${COLORS.teal}66; }

        .cod-select {
          background:${COLORS.surface}; border:1px solid ${COLORS.border}; border-radius:9px;
          color:${COLORS.textLo}; font-size:12.5px; padding:8px 10px; outline:none; cursor:pointer;
          font-family: var(--font-body); appearance:none;
        }

        /* KPI row */
        .cod-kpi-row { display:grid; grid-template-columns: repeat(4, 1fr); gap:14px; margin-bottom:18px; }
        @media (max-width: 900px) { .cod-kpi-row { grid-template-columns: repeat(2, 1fr); } }
        .cod-kpi { padding:15px 17px 15px 16px; border-left-width:3px; border-left-style:solid; }
        .cod-kpi-top { display:flex; align-items:center; justify-content:space-between; margin-bottom:12px; gap:8px; }
        .cod-kpi-eyebrow { display:flex; align-items:center; gap:6px; font-size:10.5px; font-weight:600; color:${COLORS.textLo}; text-transform:uppercase; letter-spacing:0.05em; font-family:var(--font-mono); }
        .cod-trend { display:flex; align-items:center; gap:1px; font-family:var(--font-mono); font-size:10.5px; font-weight:600; }
        .cod-trend.up { color:${COLORS.critical}; }
        .cod-trend.down { color:${COLORS.teal}; }
        .cod-kpi-value { font-family:var(--font-display); font-style:italic; font-size:27px; font-weight:600; letter-spacing:-0.01em; line-height:1; font-variant-numeric: tabular-nums; }
        .cod-kpi-label { display:none; }
        .cod-kpi-sub { font-size:11px; color:${COLORS.textFaint}; margin-top:5px; font-family:var(--font-mono); }

        /* main grid */
        .cod-grid { display:grid; grid-template-columns: 1.7fr 1fr; gap:16px; margin-bottom:16px; }
        @media (max-width: 1050px) { .cod-grid { grid-template-columns: 1fr; } }
        .cod-panel { padding:18px 20px 8px; }
        .cod-panel-head { display:flex; align-items:center; justify-content:space-between; margin-bottom:4px; }
        .cod-panel-title { font-family:var(--font-display); font-size:16px; font-weight:600; }
        .cod-panel-desc { font-size:11.5px; color:${COLORS.textFaint}; margin-top:2px; margin-bottom:10px; }
        .cod-legend { display:flex; gap:12px; font-size:11px; color:${COLORS.textLo}; }
        .cod-legend span { display:flex; align-items:center; gap:5px; }
        .cod-legend i { width:8px; height:8px; border-radius:2px; display:inline-block; }

        /* posture */
        .cod-posture-row { display:flex; justify-content:space-around; padding: 6px 0 4px; }
        .cod-posture-item { display:flex; flex-direction:column; align-items:center; gap:6px; }
        .cod-posture-label { font-size:11.5px; color:${COLORS.textLo}; font-weight:500; }
        .cod-posture-score { font-family:var(--font-mono); font-size:12px; font-weight:600; }

        /* two col lower */
        .cod-lower-grid { display:grid; grid-template-columns: 1fr 1fr; gap:16px; }
        @media (max-width: 1050px) { .cod-lower-grid { grid-template-columns: 1fr; } }

        /* alerts list */
        .cod-alert-row {
          display:flex; align-items:center; gap:12px; padding:11px 6px; border-bottom:1px solid ${COLORS.border};
          cursor:pointer; transition: background .12s ease;
        }
        .cod-alert-row:hover { background:${COLORS.surfaceHi}66; }
        .cod-alert-row:last-child { border-bottom:none; }
        .cod-alert-title { font-size:12.8px; font-weight:500; color:${COLORS.textHi}; line-height:1.3; }
        .cod-alert-meta { font-size:11px; color:${COLORS.textFaint}; margin-top:3px; font-family:var(--font-mono); display:flex; gap:8px; }
        .cod-badge {
          display:inline-flex; align-items:center; gap:5px; font-size:10px; font-weight:700; padding:3px 8px 3px 7px;
          border-radius:4px; border:1px solid; white-space:nowrap; font-family:var(--font-mono);
          text-transform:uppercase; letter-spacing:0.05em;
        }
        .cod-dot { width:6px; height:6px; border-radius:50%; }
        .cod-status-pill { display:inline-flex; align-items:center; gap:5px; font-size:10.5px; font-weight:600; font-family:var(--font-mono); text-transform:uppercase; letter-spacing:0.03em; }
        .cod-provider-tag { font-size:10px; font-weight:700; padding:2px 7px; border-radius:3px; border:1.5px solid; font-family:var(--font-mono); text-transform:uppercase; letter-spacing:0.03em; }
        .cod-empty { text-align:center; padding:34px 10px; color:${COLORS.textFaint}; font-size:12.5px; }

        /* table */
        .cod-table { width:100%; border-collapse:collapse; font-size:12.5px; }
        .cod-table th { text-align:left; font-size:10.5px; text-transform:uppercase; letter-spacing:0.04em; color:${COLORS.textFaint}; font-weight:600; padding:8px 6px; border-bottom:1px solid ${COLORS.border}; cursor:pointer; user-select:none; }
        .cod-table th:hover { color:${COLORS.textLo}; }
        .cod-table th .sort-wrap { display:inline-flex; align-items:center; gap:4px; }
        .cod-table td { padding:10px 6px; border-bottom:1px solid ${COLORS.border}; color:${COLORS.textHi}; }
        .cod-table tr:last-child td { border-bottom:none; }
        .cod-table tr:hover td { background:${COLORS.surfaceHi}44; }
        .cod-mono { font-family:var(--font-mono); color:${COLORS.textLo}; font-size:11.5px; }

        /* drawer */
        .cod-overlay { position:fixed; inset:0; background:rgba(18,24,28,0.35); backdrop-filter: blur(1.5px); z-index:40; animation: cod-fade .15s ease; }
        @keyframes cod-fade { from { opacity:0; } to { opacity:1; } }
        .cod-drawer {
          position:fixed; top:0; right:0; height:100%; width:min(420px, 92vw); z-index:41;
          background: linear-gradient(180deg, ${COLORS.surface}, ${COLORS.bg1});
          border-left:1px solid ${COLORS.border}; padding:22px; overflow-y:auto;
          animation: cod-slide .2s cubic-bezier(.2,.8,.3,1);
        }
        @keyframes cod-slide { from { transform: translateX(24px); opacity:0.4; } to { transform: translateX(0); opacity:1; } }
        .cod-drawer-close { position:absolute; top:18px; right:18px; background:${COLORS.surfaceHi}; border:1px solid ${COLORS.border}; border-radius:8px; width:28px; height:28px; display:flex; align-items:center; justify-content:center; cursor:pointer; color:${COLORS.textLo}; }
        .cod-drawer-close:hover { color:${COLORS.textHi}; }
        .cod-drawer-label { font-size:11px; text-transform:uppercase; letter-spacing:0.05em; color:${COLORS.textFaint}; margin-top:18px; margin-bottom:6px; font-weight:600; }
        .cod-drawer-title { font-family:var(--font-display); font-style:italic; font-size:20px; font-weight:600; line-height:1.3; margin-top:26px; padding-right:24px; }
        .cod-drawer-rec { background:${COLORS.surfaceHi}; border:1px solid ${COLORS.border}; border-radius:10px; padding:13px 14px; font-size:12.8px; color:${COLORS.textLo}; line-height:1.5; }
        .cod-drawer-resolve {
          margin-top:20px; width:100%; padding:11px; border-radius:5px; border:1.5px solid ${COLORS.teal}; cursor:pointer;
          background:${COLORS.teal}; color:${COLORS.bg0}; font-weight:700; font-size:12.5px; font-family:var(--font-mono);
          text-transform:uppercase; letter-spacing:0.03em; display:flex; align-items:center; justify-content:center; gap:7px;
        }
        .cod-drawer-resolve:disabled { background:${COLORS.surfaceHi}; color:${COLORS.textFaint}; cursor:default; }

        /* toast */
        .cod-toast {
          position:fixed; bottom:24px; left:50%; transform:translateX(-50%); z-index:50;
          background:${COLORS.surfaceHi}; border:1px solid ${COLORS.borderHi}; border-radius:11px;
          padding:11px 18px; font-size:12px; font-family:var(--font-mono); color:${COLORS.textHi}; display:flex; align-items:center; gap:9px;
          box-shadow: 0 12px 28px -10px rgba(18,24,28,0.25); animation: cod-toast-in .25s cubic-bezier(.2,.8,.3,1);
        }
        @keyframes cod-toast-in { from { transform: translate(-50%, 10px); opacity:0; } to { transform: translate(-50%,0); opacity:1; } }

        .cod-recharts-tooltip {
          background:${COLORS.surfaceHi}; border:1px solid ${COLORS.borderHi}; border-radius:9px;
          padding:9px 12px; font-size:11.5px; font-family:var(--font-mono); color:${COLORS.textHi};
        }
      `}</style>

      {/* header */}
      <div className="cod-header">
        <div className="cod-brand">
          <div className="cod-brand-mark">
            <Activity size={17} color={COLORS.bg0} strokeWidth={2.5} />
          </div>
          <div>
            <div className="cod-brand-title">Meridian</div>
            <div className="cod-brand-sub">
              <span className="cod-live-dot" />
              Multi-cloud cost &amp; security console
            </div>
          </div>
        </div>
        <div className="cod-header-actions">
          <div className="cod-range">
            {RANGE_OPTIONS.map((r) => (
              <button key={r.id} className={range === r.id ? "active" : ""} onClick={() => setRange(r.id)}>
                {r.label}
              </button>
            ))}
          </div>
          <button className="cod-btn-primary" onClick={simulateIncident}>
            <Zap size={14} />
            Simulate incident
          </button>
        </div>
      </div>

      {/* filter bar */}
      <div className="cod-filterbar">
        <div
          className={`cod-chip ${providerFilter === "all" ? "active" : ""}`}
          onClick={() => setProviderFilter("all")}
        >
          All clouds
        </div>
        {PROVIDERS.map((p) => (
          <div
            key={p.id}
            className={`cod-chip ${providerFilter === p.id ? "active" : ""}`}
            onClick={() => setProviderFilter(p.id)}
          >
            <span className="cod-chip-dot" style={{ background: p.color }} />
            {p.name}
          </div>
        ))}

        <select className="cod-select" value={severityFilter} onChange={(e) => setSeverityFilter(e.target.value)}>
          <option value="all">All severities</option>
          {Object.keys(SEVERITY_META).map((s) => (
            <option key={s} value={s}>
              {SEVERITY_META[s].label}
            </option>
          ))}
        </select>

        <div className="cod-searchwrap">
          <Search size={14} />
          <input placeholder="Search alerts or resources" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
      </div>

      {/* KPI row */}
      <div className="cod-kpi-row">
        <KpiCard icon={DollarSign} label={`Spend · last ${range}d`} value={currency(totalSpend)} sub={providerFilter === "all" ? "All providers" : PROVIDERS.find((p) => p.id === providerFilter).name} accent={COLORS.violet} trend={4.2} />
        <KpiCard icon={AlertTriangle} label="Cost anomalies" value={anomalyCount} sub="Days above 1.35× baseline" accent={COLORS.high} trend={-2.1} />
        <KpiCard icon={ShieldAlert} label="Open alerts" value={openAlerts.length} sub={`${criticalOpen} critical`} accent={COLORS.critical} trend={openAlerts.length > 8 ? 6.4 : -3.5} />
        <KpiCard icon={ShieldCheck} label="Security score" value={`${securityScore}`} sub="out of 100" accent={COLORS.teal} trend={securityScore >= 70 ? 1.8 : -4.6} />
      </div>

      {/* hero + posture */}
      <div className="cod-grid">
        <div className="cod-card cod-panel">
          <div className="cod-panel-head">
            <div>
              <div className="cod-panel-title">Cost × risk timeline</div>
              <div className="cod-panel-desc">Daily spend with security incidents overlaid at the moment they were detected</div>
            </div>
            <div className="cod-legend">
              <span><i style={{ background: COLORS.violet }} />Spend</span>
              <span><i style={{ background: COLORS.critical, borderRadius: "50%" }} />Incident</span>
            </div>
          </div>
          <ResponsiveContainer width="100%" height={260}>
            <ComposedChart data={chartData} margin={{ top: 6, right: 12, left: -18, bottom: 0 }}>
              <defs>
                <linearGradient id="codSpendFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={COLORS.violet} stopOpacity={0.45} />
                  <stop offset="100%" stopColor={COLORS.violet} stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke={COLORS.border} vertical={false} />
              <XAxis
                dataKey="date"
                tick={{ fill: COLORS.textFaint, fontSize: 10, fontFamily: "Space Mono" }}
                tickFormatter={(d) => d.slice(5)}
                interval={Math.max(0, Math.floor(timeline.length / 7))}
                axisLine={{ stroke: COLORS.border }}
                tickLine={false}
              />
              <YAxis tick={{ fill: COLORS.textFaint, fontSize: 10, fontFamily: "Space Mono" }} axisLine={false} tickLine={false} width={46} />
              <Tooltip
                content={({ active, payload, label }) => {
                  if (!active || !payload || !payload.length) return null;
                  const row = payload[0].payload;
                  return (
                    <div className="cod-recharts-tooltip">
                      <div style={{ color: COLORS.textLo, marginBottom: 4 }}>{label}</div>
                      <div>Total: {currency(row.total)}</div>
                    </div>
                  );
                }}
              />
              <Area type="monotone" dataKey="total" stroke={COLORS.violet} strokeWidth={2} fill="url(#codSpendFill)" dot={false} />
              <Scatter
                data={chartData}
                dataKey="incidentY"
                shape={(props) => {
                  const { cx, cy, payload } = props;
                  if (payload.incidentY == null) return null;
                  const color = SEVERITY_META[payload.incidentSeverity].color;
                  return <circle cx={cx} cy={cy} r={5} fill={color} stroke={COLORS.bg0} strokeWidth={1.5} />;
                }}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>

        <div className="cod-card cod-panel">
          <div className="cod-panel-head">
            <div>
              <div className="cod-panel-title">Security posture</div>
              <div className="cod-panel-desc">Composite score per provider</div>
            </div>
          </div>
          <div className="cod-posture-row">
            {providerScores.map((p) => (
              <div className="cod-posture-item" key={p.id}>
                <div style={{ width: 78, height: 78 }}>
                  <ResponsiveContainer>
                    <RadialBarChart
                      innerRadius="72%"
                      outerRadius="100%"
                      data={[{ value: p.score, fill: p.color }]}
                      startAngle={90}
                      endAngle={-270}
                    >
                      <RadialBar dataKey="value" background={{ fill: COLORS.border }} cornerRadius={20} />
                    </RadialBarChart>
                  </ResponsiveContainer>
                </div>
                <div className="cod-posture-score" style={{ color: p.color, marginTop: -56 }}>{p.score}</div>
                <div className="cod-posture-label" style={{ marginTop: 30 }}>{p.name}</div>
              </div>
            ))}
          </div>

          <div className="cod-panel-title" style={{ marginTop: 6, marginBottom: 8 }}>Open alerts by severity</div>
          <ResponsiveContainer width="100%" height={110}>
            <BarChart data={alertsBySeverity} layout="vertical" margin={{ left: 0, right: 12, top: 0, bottom: 0 }}>
              <XAxis type="number" hide />
              <YAxis dataKey="name" type="category" width={64} tick={{ fill: COLORS.textLo, fontSize: 11 }} axisLine={false} tickLine={false} />
              <Tooltip
                cursor={{ fill: COLORS.surfaceHi }}
                content={({ active, payload }) =>
                  active && payload && payload.length ? (
                    <div className="cod-recharts-tooltip">{payload[0].payload.name}: {payload[0].value}</div>
                  ) : null
                }
              />
              <Bar dataKey="value" radius={[0, 6, 6, 0]}>
                {alertsBySeverity.map((entry, i) => (
                  <Cell key={i} fill={entry.color} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* alerts + cost breakdown */}
      <div className="cod-lower-grid">
        <div className="cod-card cod-panel" style={{ paddingBottom: 6 }}>
          <div className="cod-panel-head">
            <div>
              <div className="cod-panel-title">Alerts</div>
              <div className="cod-panel-desc">{filteredAlerts.length} matching current filters</div>
            </div>
          </div>
          <div style={{ maxHeight: 360, overflowY: "auto" }}>
            {filteredAlerts.length === 0 && <div className="cod-empty">No alerts match these filters.</div>}
            {filteredAlerts.map((a) => (
              <div className="cod-alert-row" key={a.id} onClick={() => setSelectedAlert(a)}>
                <Badge severity={a.severity} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className="cod-alert-title">{a.title}</div>
                  <div className="cod-alert-meta">
                    <span>{a.resource}</span>
                    <span>·</span>
                    <span>{relativeDay(a.detected, fullTimeline)}</span>
                  </div>
                </div>
                <ProviderTag id={a.provider} />
                <StatusPill status={a.status} />
              </div>
            ))}
          </div>
        </div>

        <div className="cod-card cod-panel">
          <div className="cod-panel-head">
            <div>
              <div className="cod-panel-title">Spend by provider</div>
              <div className="cod-panel-desc">Share of total for the selected window</div>
            </div>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
            <div style={{ width: 150, height: 150, flexShrink: 0 }}>
              <ResponsiveContainer>
                <PieChart>
                  <Pie data={costByProvider} dataKey="value" nameKey="name" innerRadius={48} outerRadius={70} paddingAngle={3} stroke="none">
                    {costByProvider.map((entry, i) => (
                      <Cell key={i} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    content={({ active, payload }) =>
                      active && payload && payload.length ? (
                        <div className="cod-recharts-tooltip">{payload[0].name}: {currency(payload[0].value)}</div>
                      ) : null
                    }
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 10 }}>
              {costByProvider.map((p) => {
                const pct = Math.round((p.value / (costByProvider.reduce((s, x) => s + x.value, 0) || 1)) * 100);
                return (
                  <div key={p.name}>
                    <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12.5, marginBottom: 4 }}>
                      <span style={{ display: "flex", alignItems: "center", gap: 6 }}>
                        <span style={{ width: 8, height: 8, borderRadius: 2, background: p.color, display: "inline-block" }} />
                        {p.name}
                      </span>
                      <span className="cod-mono">{currency(p.value)} · {pct}%</span>
                    </div>
                    <div style={{ height: 5, borderRadius: 4, background: COLORS.surfaceHi, overflow: "hidden" }}>
                      <div style={{ width: `${pct}%`, height: "100%", background: p.color }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* resource inventory */}
      <div className="cod-card cod-panel" style={{ marginTop: 16, paddingBottom: 14 }}>
        <div className="cod-panel-head">
          <div>
            <div className="cod-panel-title">Resource inventory</div>
            <div className="cod-panel-desc">{filteredResources.length} resources · click a column to sort</div>
          </div>
        </div>
        <div style={{ overflowX: "auto" }}>
          <table className="cod-table">
            <thead>
              <tr>
                <th onClick={() => toggleSort("name")}>
                  <span className="sort-wrap">Resource <ArrowUpDown size={11} /></span>
                </th>
                <th onClick={() => toggleSort("provider")}>
                  <span className="sort-wrap">Provider <ArrowUpDown size={11} /></span>
                </th>
                <th onClick={() => toggleSort("type")}>
                  <span className="sort-wrap">Type <ArrowUpDown size={11} /></span>
                </th>
                <th>Region</th>
                <th onClick={() => toggleSort("cost")}>
                  <span className="sort-wrap">Monthly cost <ArrowUpDown size={11} /></span>
                </th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {filteredResources.map((r) => (
                <tr key={r.id}>
                  <td>
                    <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <Server size={13} color={COLORS.textFaint} />
                      {r.name}
                    </span>
                  </td>
                  <td><ProviderTag id={r.provider} /></td>
                  <td className="cod-mono">{r.type}</td>
                  <td className="cod-mono">{r.region}</td>
                  <td className="cod-mono">{currency(r.cost)}</td>
                  <td><ResourceStatusTag status={r.status} /></td>
                </tr>
              ))}
              {filteredResources.length === 0 && (
                <tr>
                  <td colSpan={6} className="cod-empty">No resources match these filters.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* drawer */}
      {selectedAlert && (
        <>
          <div className="cod-overlay" onClick={() => setSelectedAlert(null)} />
          <div className="cod-drawer">
            <button className="cod-drawer-close" onClick={() => setSelectedAlert(null)}>
              <X size={15} />
            </button>
            <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
              <Badge severity={selectedAlert.severity} />
              <ProviderTag id={selectedAlert.provider} />
              <StatusPill status={selectedAlert.status} />
            </div>
            <div className="cod-drawer-title">{selectedAlert.title}</div>

            <div className="cod-drawer-label">Resource</div>
            <div className="cod-mono" style={{ fontSize: 13, color: COLORS.textHi }}>{selectedAlert.resource}</div>

            <div style={{ display: "flex", gap: 30, marginTop: 4 }}>
              <div>
                <div className="cod-drawer-label">Region</div>
                <div className="cod-mono" style={{ fontSize: 13, color: COLORS.textHi }}>{selectedAlert.region}</div>
              </div>
              <div>
                <div className="cod-drawer-label">Detected</div>
                <div className="cod-mono" style={{ fontSize: 13, color: COLORS.textHi }}>{selectedAlert.detected}</div>
              </div>
              <div>
                <div className="cod-drawer-label">Category</div>
                <div className="cod-mono" style={{ fontSize: 13, color: COLORS.textHi }}>{selectedAlert.type}</div>
              </div>
            </div>

            <div className="cod-drawer-label">Recommended fix</div>
            <div className="cod-drawer-rec">{selectedAlert.recommendation}</div>

            <button
              className="cod-drawer-resolve"
              disabled={selectedAlert.status === "Resolved"}
              onClick={() => resolveAlert(selectedAlert.id)}
            >
              <CheckCircle2 size={15} />
              {selectedAlert.status === "Resolved" ? "Resolved" : "Mark as resolved"}
            </button>
          </div>
        </>
      )}

      {/* toast */}
      {toast && (
        <div className="cod-toast">
          <span className="cod-dot" style={{ background: toast.tone === "teal" ? COLORS.teal : toast.tone }} />
          {toast.msg}
        </div>
      )}
    </div>
  );
}
