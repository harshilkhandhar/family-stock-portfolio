import React, { useEffect, useMemo, useState } from "react";
import {
  LayoutDashboard,
  Wallet,
  Users,
  ArrowLeftRight,
  Settings,
  Plus,
  Search,
  TrendingUp,
  TrendingDown,
  RefreshCw,
  Trash2,
  Pencil,
  X,
  Menu,
  Download,
  Cloud,
  HardDrive,
  CircleHelp,
  IndianRupee,
  ChevronDown,
} from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import {
  readSharedData,
  refreshStockPrices,
  addFamilyMember,
  updateFamilyMember,
  deleteFamilyMember,
  addTransaction,
  updateTransaction,
  deleteTransaction as deleteTransactionFromSheet,
  updateStockPrice,
  isSharedConfigured,
  getEmptyData,
} from "./storage";

const money = (n) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(Number(n || 0));
const num = (n) => Number(n || 0);
const uid = () => `id_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

function buildHoldings(data) {
  const map = new Map();
  data.transactions.forEach((t) => {
    const key = `${t.memberId}|${t.exchange}:${t.symbol}`;
    const row = map.get(key) || {
      key,
      memberId: t.memberId,
      symbol: t.symbol,
      company: t.company,
      exchange: t.exchange,
      quantity: 0,
      invested: 0,
      transactions: 0,
    };
    row.quantity += num(t.quantity);
    row.invested += num(t.quantity) * num(t.buyPrice);
    row.transactions += 1;
    map.set(key, row);
  });
  return [...map.values()].map((h) => {
    const buyPrice = h.quantity ? h.invested / h.quantity : 0;
    const currentPrice = num(data.prices[`${h.exchange}:${h.symbol}`]);
    const currentValue = h.quantity * currentPrice;
    return {
      ...h,
      buyPrice,
      currentPrice,
      currentValue,
      pnl: currentValue - h.invested,
      pnlPct: h.invested ? ((currentValue - h.invested) / h.invested) * 100 : 0,
    };
  });
}

function App() {
  const [data, setData] = useState(getEmptyData);
  const [page, setPage] = useState("Dashboard");
  const [memberFilter, setMemberFilter] = useState("all");
  const [query, setQuery] = useState("");
  const [modal, setModal] = useState(null);
  const [editing, setEditing] = useState(null);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState("");
  const [sharedMode, setSharedMode] = useState(false);
  const [mobileNav, setMobileNav] = useState(false);

  // Always load the spreadsheet on application startup.
  useEffect(() => {
    let active = true;

    async function loadInitialData() {
      if (!isSharedConfigured) {
        if (active) {
          setNotice(
            "Google Sheets is not configured. Check your .env.local settings.",
          );
          setLoading(false);
        }
        return;
      }

      try {
        const remote = await readSharedData();
        if (active) {
          setData(remote);
          setSharedMode(true);
        }
      } catch (error) {
        if (active) setNotice(`Could not load shared data: ${error.message}`);
      } finally {
        if (active) setLoading(false);
      }
    }

    loadInitialData();
    return () => {
      active = false;
    };
  }, []);

  const holdings = useMemo(() => buildHoldings(data), [data]);
  const visibleHoldings = holdings.filter(
    (h) => memberFilter === "all" || h.memberId === memberFilter,
  );
  const totalInvested = visibleHoldings.reduce((s, h) => s + h.invested, 0);
  const totalValue = visibleHoldings.reduce((s, h) => s + h.currentValue, 0);
  const totalPnl = totalValue - totalInvested;
  const totalPnlPct = totalInvested ? (totalPnl / totalInvested) * 100 : 0;
  const memberName = (id) =>
    data.members.find((m) => m.id === id)?.name || "Unknown";

  async function runWrite(operation, successMessage) {
    setBusy(true);
    setNotice("");
    try {
      const remote = await operation();
      setData(remote);
      setSharedMode(true);
      setNotice(successMessage);
      return true;
    } catch (error) {
      setNotice(`Operation failed: ${error.message}`);
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function refreshPrices() {
    setBusy(true);
    setNotice("");

    try {
      const remote = await refreshStockPrices();

      setData(remote);
      setSharedMode(true);
      setNotice("Stock prices updated successfully from Indian Stock API.");
    } catch (error) {
      setNotice(`Stock price refresh failed: ${error.message}`);
    } finally {
      setBusy(false);
    }
  }

  async function saveStockPrice(symbol, price) {
    const normalizedSymbol = symbol.trim().toUpperCase();
    const numericPrice = num(price);

    if (!normalizedSymbol || numericPrice <= 0) {
      setNotice("Enter a valid stock symbol and a price greater than zero.");
      return;
    }

    return runWrite(
      () => updateStockPrice(normalizedSymbol, numericPrice),
      `Price for ${normalizedSymbol} saved to Google Sheets.`,
    );
  }

  async function saveTransaction(form) {
    const tx = {
      ...form,
      id: editing?.id || uid(),
      quantity: num(form.quantity),
      buyPrice: num(form.buyPrice),
      symbol: form.symbol.trim().toUpperCase(),
      company: form.company.trim(),
    };

    const saved = editing
      ? await runWrite(
          () => updateTransaction(tx),
          "Transaction updated in Google Sheets.",
        )
      : await runWrite(
          () => addTransaction(tx),
          "Transaction added to Google Sheets.",
        );

    if (saved) {
      setModal(null);
      setEditing(null);
    }
  }

  async function deleteTransaction(id) {
    if (!window.confirm("Delete this transaction?")) return;
    await runWrite(
      () => deleteTransactionFromSheet(id),
      "Transaction deleted from Google Sheets.",
    );
  }

  async function saveMember(name) {
    if (!name.trim()) return;
    const member = {
      id: editing?.id || uid(),
      name: name.trim(),
      email: editing?.email || "",
    };

    const saved = editing
      ? await runWrite(
          () => updateFamilyMember(member),
          "Family member updated in Google Sheets.",
        )
      : await runWrite(
          () => addFamilyMember(member),
          "Family member added to Google Sheets.",
        );

    if (saved) {
      setModal(null);
      setEditing(null);
    }
  }

  async function removeMember(id) {
    if (data.transactions.some((transaction) => transaction.memberId === id)) {
      setNotice(
        "This family member has transactions. Reassign or delete those transactions before deleting the member.",
      );
      return;
    }
    if (!window.confirm("Delete this family member?")) return;
    await runWrite(
      () => deleteFamilyMember(id),
      "Family member deleted from Google Sheets.",
    );
  }

  function exportJson() {
    const blob = new Blob([JSON.stringify(data, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "family-portfolio-backup.json";
    a.click();
    URL.revokeObjectURL(url);
  }

  const nav = [
    ["Dashboard", LayoutDashboard],
    ["Stocks", Wallet],
    ["Stock Prices", IndianRupee],
    ["Transactions", ArrowLeftRight],
    ["Family", Users],
    ["Settings", Settings],
  ];

  return (
    <div className="app-shell">
      <aside className={`sidebar ${mobileNav ? "open" : ""}`}>
        <div className="brand">
          <div className="brand-icon">
            <TrendingUp size={21} />
          </div>
          <div>
            <strong>Family Portfolio</strong>
            <span>Investment tracker</span>
          </div>
          <button
            className="icon-btn mobile-close"
            onClick={() => setMobileNav(false)}
          >
            <X size={18} />
          </button>
        </div>
        <div className="nav-label">WORKSPACE</div>
        <nav>
          {nav.map(([label, Icon]) => (
            <button
              key={label}
              className={`nav-item ${page === label ? "active" : ""}`}
              onClick={() => {
                setPage(label);
                setMobileNav(false);
              }}
            >
              <Icon size={18} />
              {label}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="storage-chip">
            <span className={`status-dot ${sharedMode ? "green" : ""}`}></span>
            <div>
              <b>{sharedMode ? "Shared sheet mode" : "Local demo mode"}</b>
              <small>
                {sharedMode ? "Google Sheets connected" : "This browser only"}
              </small>
            </div>
          </div>
          <span className="version">Family Portfolio · v1.0</span>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <button
            className="icon-btn mobile-menu"
            onClick={() => setMobileNav(true)}
          >
            <Menu size={20} />
          </button>
          <div>
            <div className="breadcrumb">
              Workspace <span>/</span> {page}
            </div>
            <h1>{page}</h1>
          </div>
          <div className="top-actions">
            <button
              className="btn btn-light"
              onClick={refreshPrices}
              disabled={busy}
            >
              <RefreshCw size={16} className={busy ? "spin" : ""} /> Refresh
            </button>
            {page !== "Stock Prices" && (
              <button
                className="btn btn-primary"
                onClick={() => {
                  setEditing(null);
                  setModal("transaction");
                }}
              >
                <Plus size={17} /> Add transaction
              </button>
            )}
          </div>
        </header>

        {notice && (
          <div className="notice">
            <CircleHelp size={16} />
            <span>{notice}</span>
            <button onClick={() => setNotice("")}>
              <X size={15} />
            </button>
          </div>
        )}

        <div className="page-content">
          {loading ? (
            <div className="panel settings-card">
              <p>Loading portfolio data from Google Sheets...</p>
            </div>
          ) : (
            <>
              {page === "Dashboard" && (
                <Dashboard
                  data={data}
                  holdings={visibleHoldings}
                  totalInvested={totalInvested}
                  totalValue={totalValue}
                  totalPnl={totalPnl}
                  totalPnlPct={totalPnlPct}
                  memberFilter={memberFilter}
                  setMemberFilter={setMemberFilter}
                  memberName={memberName}
                  onAdd={() => setModal("transaction")}
                />
              )}
              {page === "Stocks" && (
                <Stocks
                  holdings={visibleHoldings}
                  memberFilter={memberFilter}
                  setMemberFilter={setMemberFilter}
                  members={data.members}
                  memberName={memberName}
                  query={query}
                  setQuery={setQuery}
                  onEdit={(h) => {
                    const tx = data.transactions.find(
                      (t) =>
                        t.memberId === h.memberId &&
                        t.symbol === h.symbol &&
                        t.exchange === h.exchange,
                    );
                    setEditing(tx);
                    setModal("transaction");
                  }}
                />
              )}
              {page === "Stock Prices" && (
                <StockPriceManager
                  prices={data.prices}
                  transactions={data.transactions}
                  busy={busy}
                  onSave={saveStockPrice}
                />
              )}
              {page === "Transactions" && (
                <Transactions
                  data={data}
                  memberName={memberName}
                  query={query}
                  setQuery={setQuery}
                  onEdit={(t) => {
                    setEditing(t);
                    setModal("transaction");
                  }}
                  onDelete={deleteTransaction}
                  onAdd={() => setModal("transaction")}
                />
              )}
              {page === "Family" && (
                <Family
                  data={data}
                  holdings={holdings}
                  memberName={memberName}
                  onAdd={() => {
                    setEditing(null);
                    setModal("member");
                  }}
                  onEdit={(member) => {
                    setEditing(member);
                    setModal("member");
                  }}
                  onDelete={removeMember}
                  setMemberFilter={(id) => {
                    setMemberFilter(id);
                    setPage("Dashboard");
                  }}
                />
              )}
              {page === "Settings" && (
                <SettingsPage
                  sharedMode={sharedMode}
                  busy={busy}
                  onRefresh={refreshPrices}
                  onExport={exportJson}
                />
              )}
            </>
          )}
        </div>
      </main>

      {modal === "transaction" && (
        <TransactionModal
          members={data.members}
          initial={editing}
          onClose={() => {
            setModal(null);
            setEditing(null);
          }}
          onSave={saveTransaction}
        />
      )}
      {modal === "member" && (
        <MemberModal
          initial={editing}
          onClose={() => {
            setModal(null);
            setEditing(null);
          }}
          onSave={saveMember}
        />
      )}
    </div>
  );
}

function PageHeading({ title, subtitle, action }) {
  return (
    <div className="section-heading">
      <div>
        <h2>{title}</h2>
        <p>{subtitle}</p>
      </div>
      {action}
    </div>
  );
}

function Metric({ label, value, detail, positive, icon: Icon }) {
  return (
    <div className="metric-card">
      <div className="metric-top">
        <span>{label}</span>
        <span className="metric-icon">
          <Icon size={17} />
        </span>
      </div>
      <strong>{value}</strong>
      <small
        className={
          positive === undefined ? "" : positive ? "positive" : "negative"
        }
      >
        {detail}
      </small>
    </div>
  );
}

function Dashboard({
  data,
  holdings,
  totalInvested,
  totalValue,
  totalPnl,
  totalPnlPct,
  memberFilter,
  setMemberFilter,
  memberName,
  onAdd,
}) {
  const chartData = holdings.map((h) => ({
    name: h.symbol,
    invested: h.invested,
    value: h.currentValue,
  }));
  const allocation = holdings
    .map((h) => ({ name: h.symbol, value: h.currentValue }))
    .filter((x) => x.value > 0);
  const colors = [
    "#6d7cff",
    "#20b78a",
    "#f0a34a",
    "#a78bfa",
    "#e879a8",
    "#38bdf8",
  ];
  return (
    <>
      <div className="filter-row">
        <div>
          <span className="eyebrow">PORTFOLIO OVERVIEW</span>
          <p className="muted">Track your family's investments in one place.</p>
        </div>
        <select
          value={memberFilter}
          onChange={(e) => setMemberFilter(e.target.value)}
        >
          <option value="all">All family members</option>
          {data.members.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name}
            </option>
          ))}
        </select>
      </div>
      <div className="metrics-grid">
        <Metric
          label="Total invested"
          value={money(totalInvested)}
          detail="Purchase cost"
          icon={Wallet}
        />
        <Metric
          label="Current value"
          value={money(totalValue)}
          detail="Based on latest saved prices"
          icon={IndianRupee}
        />
        <Metric
          label="Total profit / loss"
          value={money(totalPnl)}
          detail={`${totalPnlPct.toFixed(2)}% overall return`}
          positive={totalPnl >= 0}
          icon={totalPnl >= 0 ? TrendingUp : TrendingDown}
        />
        <Metric
          label="Unique holdings"
          value={holdings.length}
          detail={`${data.transactions.length} purchase transactions`}
          icon={ArrowLeftRight}
        />
      </div>
      <div className="dashboard-grid">
        <section className="panel chart-panel">
          <div className="panel-head">
            <div>
              <h3>Portfolio holdings</h3>
              <p>Investment cost vs current value</p>
            </div>
            <span className="mini-tag">By stock</span>
          </div>
          {chartData.length ? (
            <div className="chart-wrap">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData}>
                  <defs>
                    <linearGradient id="valueFill" x1="0" y1="0" x2="0" y2="1">
                      <stop
                        offset="0%"
                        stopColor="#6675f5"
                        stopOpacity={0.25}
                      />
                      <stop offset="100%" stopColor="#6675f5" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                    stroke="#e9edf4"
                  />
                  <XAxis
                    dataKey="name"
                    tickLine={false}
                    axisLine={false}
                    tick={{ fontSize: 11, fill: "#8993a5" }}
                  />
                  <YAxis
                    tickLine={false}
                    axisLine={false}
                    tick={{ fontSize: 11, fill: "#8993a5" }}
                    tickFormatter={(v) => `₹${Math.round(v / 1000)}k`}
                  />
                  <Tooltip formatter={(v) => money(v)} />
                  <Area
                    type="monotone"
                    dataKey="invested"
                    name="Invested"
                    stroke="#aab2c1"
                    fill="transparent"
                    strokeDasharray="5 4"
                  />
                  <Area
                    type="monotone"
                    dataKey="value"
                    name="Current value"
                    stroke="#6675f5"
                    fill="url(#valueFill)"
                    strokeWidth={2.5}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <Empty text="Add a transaction to see your portfolio chart." />
          )}
        </section>
        <section className="panel allocation-panel">
          <div className="panel-head">
            <div>
              <h3>Stock allocation</h3>
              <p>Based on current value</p>
            </div>
          </div>
          {allocation.length ? (
            <>
              <div className="donut-wrap">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={allocation}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={62}
                      outerRadius={88}
                      paddingAngle={3}
                    >
                      {allocation.map((x, i) => (
                        <Cell key={x.name} fill={colors[i % colors.length]} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(v) => money(v)} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="donut-center">
                  <b>{allocation.length}</b>
                  <span>Stocks</span>
                </div>
              </div>
              <div className="legend">
                {allocation.slice(0, 5).map((x, i) => (
                  <div key={x.name}>
                    <span
                      style={{ background: colors[i % colors.length] }}
                    ></span>
                    {x.name}
                    <b>{money(x.value)}</b>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <Empty text="Current prices will appear here once added." />
          )}
        </section>
      </div>
      <section className="panel table-panel">
        <div className="panel-head">
          <div>
            <h3>Top holdings</h3>
            <p>Your family's stock positions</p>
          </div>
          <button className="text-btn" onClick={onAdd}>
            + Add transaction
          </button>
        </div>
        <HoldingTable holdings={holdings.slice(0, 6)} memberName={memberName} />
      </section>
    </>
  );
}

function HoldingTable({ holdings, memberName }) {
  if (!holdings.length)
    return <Empty text="No holdings found. Add your first purchase." />;
  return (
    <div className="table-scroll">
      <table>
        <thead>
          <tr>
            <th>Stock</th>
            <th>Owner</th>
            <th>Qty</th>
            <th>Avg. buy</th>
            <th>Current</th>
            <th>Invested</th>
            <th>Current value</th>
            <th>P/L</th>
          </tr>
        </thead>
        <tbody>
          {holdings.map((h) => (
            <tr key={h.key}>
              <td>
                <div className="stock-cell">
                  <span className="stock-avatar">{h.symbol.slice(0, 2)}</span>
                  <div>
                    <b>{h.company}</b>
                    <small>
                      {h.exchange}:{h.symbol}
                    </small>
                  </div>
                </div>
              </td>
              <td>{memberName(h.memberId)}</td>
              <td>{h.quantity}</td>
              <td>{money(h.buyPrice)}</td>
              <td>{h.currentPrice ? money(h.currentPrice) : "—"}</td>
              <td>{money(h.invested)}</td>
              <td>{h.currentPrice ? money(h.currentValue) : "—"}</td>
              <td>
                <span className={h.pnl >= 0 ? "positive" : "negative"}>
                  {h.currentPrice
                    ? `${h.pnl >= 0 ? "+" : ""}${money(h.pnl)} (${h.pnlPct.toFixed(2)}%)`
                    : "Price missing"}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Stocks({
  holdings,
  memberFilter,
  setMemberFilter,
  members,
  memberName,
  query,
  setQuery,
}) {
  const filtered = holdings.filter((h) =>
    `${h.company} ${h.symbol} ${memberName(h.memberId)}`
      .toLowerCase()
      .includes(query.toLowerCase()),
  );
  return (
    <>
      <PageHeading
        title="Stock holdings"
        subtitle="A consolidated view of every family's stock position."
      />
      <div className="toolbar">
        <div className="search-box">
          <Search size={16} />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search stock or family member..."
          />
        </div>
        <select
          value={memberFilter}
          onChange={(e) => setMemberFilter(e.target.value)}
        >
          <option value="all">All members</option>
          {members.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name}
            </option>
          ))}
        </select>
      </div>
      <section className="panel table-panel">
        <HoldingTable holdings={filtered} memberName={memberName} />
      </section>
    </>
  );
}

function StockPriceManager({ prices, transactions, busy, onSave }) {
  const [drafts, setDrafts] = useState({});
  const [exchange, setExchange] = useState("NSE");
  const [symbol, setSymbol] = useState("");
  const [price, setPrice] = useState("");

  useEffect(() => {
    setDrafts({ ...prices });
  }, [prices]);

  const stockRows = useMemo(() => {
    const symbols = new Map();

    transactions.forEach((transaction) => {
      const key = `${transaction.exchange}:${transaction.symbol}`;
      if (!symbols.has(key)) {
        symbols.set(key, {
          key,
          exchange: transaction.exchange,
          symbol: transaction.symbol,
          company: transaction.company,
        });
      }
    });

    Object.keys(prices).forEach((key) => {
      if (!symbols.has(key)) {
        const [rowExchange, ...parts] = key.split(":");
        symbols.set(key, {
          key,
          exchange: rowExchange || "NSE",
          symbol: parts.join(":") || key,
          company: "",
        });
      }
    });

    return [...symbols.values()].sort((a, b) => a.key.localeCompare(b.key));
  }, [prices, transactions]);

  async function addPrice(e) {
    e.preventDefault();
    if (!symbol.trim() || num(price) <= 0) return;
    const key = `${exchange}:${symbol.trim().toUpperCase()}`;
    const saved = await onSave(key, price);
    if (saved) {
      setSymbol("");
      setPrice("");
    }
  }

  return (
    <>
      <PageHeading
        title="Stock price management"
        subtitle="Manage the latest saved price for each exchange and stock symbol."
      />

      <section className="panel settings-card">
        <h3>Add a stock price</h3>
        <p>
          Use the exchange and NSE/BSE stock symbol. For example, NSE and
          RELIANCE.
        </p>
        <form className="toolbar" onSubmit={addPrice}>
          <select
            value={exchange}
            onChange={(e) => setExchange(e.target.value)}
            aria-label="Exchange"
          >
            <option value="NSE">NSE</option>
            <option value="BSE">BSE</option>
          </select>
          <input
            value={symbol}
            onChange={(e) => setSymbol(e.target.value.toUpperCase())}
            placeholder="Stock symbol (e.g. RELIANCE)"
            required
          />
          <input
            type="number"
            min="0.01"
            step="any"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            placeholder="Price (₹)"
            required
          />
          <button className="btn btn-primary" type="submit" disabled={busy}>
            <Plus size={16} /> Save price
          </button>
        </form>
      </section>

      <section className="panel table-panel">
        <div className="panel-head">
          <div>
            <h3>Saved stock prices</h3>
            <p>Update a price and save it directly to Google Sheets.</p>
          </div>
          <span className="mini-tag">{stockRows.length} symbols</span>
        </div>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Stock</th>
                <th>Exchange</th>
                <th>Symbol key</th>
                <th>Current saved price</th>
                <th>Update price (₹)</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {stockRows.map((row) => (
                <tr key={row.key}>
                  <td>
                    <div className="stock-cell">
                      <span className="stock-avatar">
                        {row.symbol.slice(0, 2)}
                      </span>
                      <div>
                        <b>{row.company || row.symbol}</b>
                        <small>{row.symbol}</small>
                      </div>
                    </div>
                  </td>
                  <td>{row.exchange}</td>
                  <td>{row.key}</td>
                  <td>
                    {num(prices[row.key]) > 0
                      ? money(prices[row.key])
                      : "Price not set"}
                  </td>
                  <td>
                    <input
                      type="number"
                      min="0.01"
                      step="any"
                      value={drafts[row.key] ?? ""}
                      onChange={(e) =>
                        setDrafts((current) => ({
                          ...current,
                          [row.key]: e.target.value,
                        }))
                      }
                      placeholder="Enter price"
                      aria-label={`New price for ${row.key}`}
                    />
                  </td>
                  <td>
                    <button
                      className="btn btn-light"
                      disabled={busy || num(drafts[row.key]) <= 0}
                      onClick={() => onSave(row.key, drafts[row.key])}
                    >
                      <Pencil size={15} /> Save
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!stockRows.length && (
            <Empty text="No stock symbols yet. Add a price above or add a stock transaction first." />
          )}
        </div>
      </section>
    </>
  );
}

function Transactions({
  data,
  memberName,
  query,
  setQuery,
  onEdit,
  onDelete,
  onAdd,
}) {
  const rows = data.transactions
    .filter((t) =>
      `${t.company} ${t.symbol} ${memberName(t.memberId)}`
        .toLowerCase()
        .includes(query.toLowerCase()),
    )
    .slice()
    .sort((a, b) => b.date.localeCompare(a.date));
  return (
    <>
      <PageHeading
        title="Transactions"
        subtitle="Every purchase is recorded separately, so average buying prices stay accurate."
        action={
          <button className="btn btn-primary" onClick={onAdd}>
            <Plus size={16} /> Add purchase
          </button>
        }
      />
      <div className="toolbar">
        <div className="search-box">
          <Search size={16} />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search transactions..."
          />
        </div>
        <span className="muted small">{rows.length} records</span>
      </div>
      <section className="panel table-panel">
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Date</th>
                <th>Family member</th>
                <th>Stock</th>
                <th>Quantity</th>
                <th>Buy price</th>
                <th>Purchase value</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((t) => (
                <tr key={t.id}>
                  <td>{t.date}</td>
                  <td>{memberName(t.memberId)}</td>
                  <td>
                    <div className="stock-cell">
                      <span className="stock-avatar">
                        {t.symbol.slice(0, 2)}
                      </span>
                      <div>
                        <b>{t.company}</b>
                        <small>
                          {t.exchange}:{t.symbol}
                        </small>
                      </div>
                    </div>
                  </td>
                  <td>{t.quantity}</td>
                  <td>{money(t.buyPrice)}</td>
                  <td>{money(t.quantity * t.buyPrice)}</td>
                  <td>
                    <div className="row-actions">
                      <button
                        className="icon-btn"
                        title="Edit"
                        onClick={() => onEdit(t)}
                      >
                        <Pencil size={15} />
                      </button>
                      <button
                        className="icon-btn danger"
                        title="Delete"
                        onClick={() => onDelete(t.id)}
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!rows.length && <Empty text="No transactions match your search." />}
        </div>
      </section>
    </>
  );
}

function Family({
  data,
  holdings,
  memberName,
  onAdd,
  onEdit,
  onDelete,
  setMemberFilter,
}) {
  return (
    <>
      <PageHeading
        title="Family members"
        subtitle="View each member's portfolio separately or together."
        action={
          <button className="btn btn-primary" onClick={onAdd}>
            <Plus size={16} /> Add member
          </button>
        }
      />
      <div className="family-grid">
        {data.members.map((m) => {
          const hs = holdings.filter((h) => h.memberId === m.id);
          const invested = hs.reduce((s, h) => s + h.invested, 0);
          const value = hs.reduce((s, h) => s + h.currentValue, 0);
          return (
            <div className="panel member-card" key={m.id}>
              <div className="member-avatar">
                {m.name.slice(0, 1).toUpperCase()}
              </div>
              <h3>{m.name}</h3>
              <p>{hs.length} stock positions</p>
              <div className="member-stats">
                <div>
                  <small>Invested</small>
                  <b>{money(invested)}</b>
                </div>
                <div>
                  <small>Current value</small>
                  <b>{money(value)}</b>
                </div>
              </div>
              <button
                className="btn btn-light full"
                onClick={() => setMemberFilter(m.id)}
              >
                View portfolio
              </button>
              <div className="row-actions">
                <button
                  className="icon-btn"
                  title="Edit member"
                  onClick={() => onEdit(m)}
                >
                  <Pencil size={15} />
                </button>
                <button
                  className="icon-btn danger"
                  title="Delete member"
                  onClick={() => onDelete(m.id)}
                >
                  <Trash2 size={15} />
                </button>
              </div>
            </div>
          );
        })}
      </div>
      {!data.members.length && (
        <Empty text="No family members yet. Add your first member." />
      )}
    </>
  );
}

function SettingsPage({ sharedMode, busy, onRefresh, onExport }) {
  return (
    <>
      <PageHeading
        title="Settings"
        subtitle="Manage shared data and backups."
      />
      <div className="settings-grid">
        <section className="panel settings-card">
          <div className="settings-icon">
            <Cloud size={20} />
          </div>
          <h3>Google Sheets storage</h3>
          <p>
            Your portfolio is loaded from Google Sheets automatically. Changes
            made in the app are saved directly to the spreadsheet.
          </p>
          <div className="mode-line">
            <span className={`status-dot ${sharedMode ? "green" : ""}`}></span>
            {sharedMode ? "Connected to shared sheet" : "Not connected"}
          </div>
          <div className="settings-actions">
            <button
              className="btn btn-light"
              onClick={onRefresh}
              disabled={busy}
            >
              <RefreshCw size={16} /> Refresh shared data
            </button>
          </div>
        </section>
        <section className="panel settings-card">
          <div className="settings-icon">
            <Download size={20} />
          </div>
          <h3>Backup</h3>
          <p>Download your current portfolio data as a JSON backup.</p>
          <button className="btn btn-light" onClick={onExport}>
            <Download size={16} /> Export JSON backup
          </button>
        </section>
      </div>
      <div className="help-note">
        <CircleHelp size={18} />
        <div>
          <b>Shared portfolio</b>
          <p>
            Google Sheets is the source of truth. Keep access to your
            spreadsheet and Apps Script deployment restricted to the people you
            trust.
          </p>
        </div>
      </div>
    </>
  );
}

function Empty({ text }) {
  return (
    <div className="empty-state">
      <div className="empty-icon">
        <Wallet size={22} />
      </div>
      <p>{text}</p>
    </div>
  );
}

function TransactionModal({ members, initial, onClose, onSave }) {
  const [form, setForm] = useState(
    initial || {
      memberId: members[0]?.id || "",
      symbol: "",
      company: "",
      exchange: "NSE",
      quantity: "",
      buyPrice: "",
      date: new Date().toISOString().slice(0, 10),
    },
  );
  const set = (key, value) => setForm((f) => ({ ...f, [key]: value }));
  function submit(e) {
    e.preventDefault();
    if (
      !form.symbol.trim() ||
      !form.company.trim() ||
      num(form.quantity) <= 0 ||
      num(form.buyPrice) <= 0
    )
      return;
    onSave({
      ...form,
      symbol: form.symbol.trim().toUpperCase(),
      company: form.company.trim(),
    });
  }
  return (
    <div
      className="modal-backdrop"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <form className="modal" onSubmit={submit}>
        <div className="modal-head">
          <div>
            <h2>{initial ? "Edit purchase" : "Add stock purchase"}</h2>
            <p>Enter one purchase transaction.</p>
          </div>
          <button type="button" className="icon-btn" onClick={onClose}>
            <X size={19} />
          </button>
        </div>
        <div className="form-grid">
          <label>
            Family member
            <select
              required
              value={form.memberId}
              onChange={(e) => set("memberId", e.target.value)}
            >
              {members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Exchange
            <select
              value={form.exchange}
              onChange={(e) => set("exchange", e.target.value)}
            >
              <option>NSE</option>
              <option>BSE</option>
            </select>
          </label>
          <label>
            Stock symbol
            <input
              required
              placeholder="e.g. RELIANCE"
              value={form.symbol}
              onChange={(e) => set("symbol", e.target.value)}
            />
          </label>
          <label>
            Company name
            <input
              required
              placeholder="e.g. Reliance Industries"
              value={form.company}
              onChange={(e) => set("company", e.target.value)}
            />
          </label>
          <label>
            Quantity
            <input
              required
              type="number"
              min="0.0001"
              step="any"
              value={form.quantity}
              onChange={(e) => set("quantity", e.target.value)}
            />
          </label>
          <label>
            Buy price (₹)
            <input
              required
              type="number"
              min="0.01"
              step="any"
              value={form.buyPrice}
              onChange={(e) => set("buyPrice", e.target.value)}
            />
          </label>
          <label className="full-field">
            Purchase date
            <input
              required
              type="date"
              value={form.date}
              onChange={(e) => set("date", e.target.value)}
            />
          </label>
        </div>
        <div className="modal-foot">
          <button type="button" className="btn btn-light" onClick={onClose}>
            Cancel
          </button>
          <button className="btn btn-primary" type="submit">
            {initial ? "Save changes" : "Add purchase"}
          </button>
        </div>
      </form>
    </div>
  );
}

function MemberModal({ initial, onClose, onSave }) {
  const [name, setName] = useState(initial?.name || "");
  return (
    <div
      className="modal-backdrop"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <form
        className="modal compact-modal"
        onSubmit={(e) => {
          e.preventDefault();
          onSave(name);
        }}
      >
        <div className="modal-head">
          <div>
            <h2>{initial ? "Edit family member" : "Add family member"}</h2>
            <p>
              {initial
                ? "Update this family member."
                : "Add a person to the shared portfolio."}
            </p>
          </div>
          <button type="button" className="icon-btn" onClick={onClose}>
            <X size={19} />
          </button>
        </div>
        <label>
          Member name
          <input
            autoFocus
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Sister"
          />
        </label>
        <div className="modal-foot">
          <button type="button" className="btn btn-light" onClick={onClose}>
            Cancel
          </button>
          <button className="btn btn-primary">
            {initial ? "Save changes" : "Add member"}
          </button>
        </div>
      </form>
    </div>
  );
}

export default App;
