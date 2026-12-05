"use client";

import { useState, useEffect, useCallback } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import {
  FaUsers, FaEye, FaUserCheck, FaDollarSign, FaMagic,
  FaGlobe, FaDesktop, FaMobileAlt, FaTabletAlt, FaSyncAlt,
  FaSearch, FaCoins, FaExternalLinkAlt, FaShieldAlt,
  FaChartBar, FaReceipt, FaHistory, FaImages, FaRobot
} from "react-icons/fa";
import toast, { Toaster } from "react-hot-toast";

const ADMIN_EMAIL = "madstillquad@gmail.com";

function CountryFlag({ code }) {
  const clean = typeof code === "string" ? code.trim().toLowerCase() : "";
  if (!/^[a-z]{2}$/.test(clean)) {
    return <FaGlobe className="text-secondary-text text-xs shrink-0" />;
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={`https://flagcdn.com/w40/${clean}.png`}
      alt={clean.toUpperCase()}
      className="w-4 h-3 object-cover rounded-[2px] border border-black/10 shrink-0"
      loading="lazy"
    />
  );
}

export default function AdminDashboardPage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [range, setRange] = useState("24h");
  const [activeTab, setActiveTab] = useState("overview");
  const [visitFilter, setVisitFilter] = useState("all"); // "all" | "humans" | "bots"
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [userSearch, setUserSearch] = useState("");
  const [updatingUserId, setUpdatingUserId] = useState(null);

  const isAuthorized =
    status === "authenticated" &&
    session?.user?.email?.toLowerCase() === ADMIN_EMAIL;

  const fetchAdminData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin?range=${range}`);
      if (res.status === 403) { router.replace("/"); return; }
      if (!res.ok) throw new Error("Failed to load admin data");
      setData(await res.json());
    } catch {
      toast.error("Помилка завантаження даних адмінки");
    } finally {
      setLoading(false);
    }
  }, [range, router]);

  useEffect(() => {
    if (status === "loading") return;
    if (!isAuthorized) { router.replace("/"); return; }
    fetchAdminData();
  }, [status, isAuthorized, fetchAdminData, router]);

  const updateCredits = async (payload, successPrefix) => {
    setUpdatingUserId(payload.userId);
    try {
      const res = await fetch("/api/admin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "adjust_credits", ...payload }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed");
      setData((prev) => ({
        ...prev,
        users: prev.users.map((u) =>
          u.id === payload.userId ? { ...u, credits: json.credits } : u
        ),
      }));
      toast.success(`${successPrefix}: ${json.credits} кредитів`);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setUpdatingUserId(null);
    }
  };

  const handleSetExact = (user) => {
    const val = window.prompt(`Баланс кредитів для ${user.email}:`, String(user.credits));
    if (val === null) return;
    const num = parseInt(val, 10);
    if (isNaN(num) || num < 0) return toast.error("Некоректне число");
    updateCredits({ userId: user.id, exactCredits: num }, "Встановлено");
  };

  if (status === "loading" || (!data && loading)) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center bg-bg-page text-primary-text">
        <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!isAuthorized || !data) return null;

  const { stats, breakdowns, users, transactions, recentRooms, recentVisits } = data;
  const q = userSearch.trim().toLowerCase();
  const filteredUsers = q
    ? users.filter((u) => u.email?.toLowerCase().includes(q) || u.name?.toLowerCase().includes(q))
    : users;

  const filteredVisits = recentVisits.filter((v) => {
    if (visitFilter === "humans") return !v.isBot;
    if (visitFilter === "bots") return v.isBot;
    return true;
  });

  const conv = stats.totalUsers > 0 ? ((stats.payingUsers / stats.totalUsers) * 100).toFixed(1) : "0.0";
  const humanDepth =
    (stats.uniqueHumans || 0) > 0
      ? ((stats.humanPageviews || 0) / stats.uniqueHumans).toFixed(1)
      : "0.0";

  return (
    <div className="flex-1 bg-bg-page text-primary-text pt-20 pb-12 px-4 sm:px-6 lg:px-8">
      <Toaster position="top-right" />
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-bg-card border border-divider rounded-xl p-5 shadow-md">
          <div className="flex items-center gap-3">
            <div className="h-11 w-11 rounded-xl bg-primary/15 border border-primary/30 flex items-center justify-center text-primary shrink-0">
              <FaShieldAlt className="text-lg" />
            </div>
            <div>
              <h1 className="text-lg sm:text-xl font-black tracking-tight">
                StageFast<span className="text-primary">.co</span> Панель адміністратора
              </h1>
              <p className="text-xs text-secondary-text">Трафік, акаунти, баланси та фінанси Paddle</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {[
              { id: "24h", label: "24 год" },
              { id: "7d", label: "7 дн" },
              { id: "30d", label: "30 дн" },
              { id: "all", label: "Весь час" },
            ].map((item) => (
              <button
                key={item.id}
                onClick={() => setRange(item.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                  range === item.id ? "bg-primary text-white" : "bg-bg-page border border-divider text-secondary-text"
                }`}
              >
                {item.label}
              </button>
            ))}
            <button
              onClick={fetchAdminData}
              title="Оновити дані"
              className="p-2 rounded-lg bg-bg-page border border-divider text-secondary-text cursor-pointer"
            >
              <FaSyncAlt className={`text-xs ${loading ? "animate-spin text-primary" : ""}`} />
            </button>
          </div>
        </div>

        {/* KPI */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-4">
          <KpiCard
            title="Реальні люди"
            value={stats.uniqueHumans ?? 0}
            sub={`Глибина: ${humanDepth} стор.`}
            icon={<FaUserCheck className="text-emerald-400" />}
            accent="emerald"
          />
          <KpiCard
            title="Боти / Краулери"
            value={stats.uniqueBots ?? 0}
            sub={`Переглядів ботів: ${stats.botPageviews ?? 0}`}
            icon={<FaRobot className="text-amber-400" />}
          />
          <KpiCard
            title="Всього переглядів"
            value={stats.totalPageviews}
            sub={`Люди: ${stats.humanPageviews ?? 0} • Боти: ${stats.botPageviews ?? 0}`}
            icon={<FaEye className="text-sky-400" />}
          />
          <KpiCard
            title="Акаунти"
            value={stats.totalUsers}
            sub={`Платних: ${stats.payingUsers} (${conv}%)`}
            icon={<FaUsers className="text-violet-400" />}
          />
          <KpiCard
            title="Дохід Paddle"
            value={`$${stats.totalRevenueUsd}`}
            sub={`Чеків: ${stats.totalTransactions}`}
            icon={<FaDollarSign className="text-emerald-400" />}
            accent="emerald"
          />
          <KpiCard
            title="AI Генерації"
            value={stats.totalRoomsCount}
            sub={`Успішно: ${stats.completedRoomsCount} • Помилок: ${stats.failedRoomsCount}`}
            icon={<FaMagic className="text-indigo-400" />}
          />
        </div>

        {/* Tabs */}
        <div className="flex flex-wrap gap-2 border-b border-divider pb-3">
          {[
            { id: "overview", label: "Трафік", icon: FaChartBar },
            { id: "users", label: `Користувачі (${users.length})`, icon: FaUsers },
            { id: "payments", label: `Платежі (${transactions.length})`, icon: FaReceipt },
            { id: "renders", label: `Рендери (${recentRooms.length})`, icon: FaImages },
            { id: "visits", label: `Журнал (${recentVisits.length})`, icon: FaHistory },
          ].map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-bold cursor-pointer ${
                  activeTab === tab.id ? "bg-primary text-white" : "bg-bg-card border border-divider text-secondary-text"
                }`}
              >
                <Icon className="text-xs" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Tab 1: Traffic */}
        {activeTab === "overview" && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            <BreakdownCard
              title="Країни"
              icon={<FaGlobe className="text-indigo-400" />}
              items={breakdowns.topCountries}
              totalUnique={stats.uniqueVisitors}
              showFlag
            />
            <BreakdownCard
              title="Джерела (Referrer / UTM)"
              icon={<FaExternalLinkAlt className="text-emerald-400" />}
              items={breakdowns.topSources}
              totalUnique={stats.uniqueVisitors}
            />
            <BreakdownCard
              title="Сторінки"
              icon={<FaEye className="text-sky-400" />}
              items={breakdowns.topPages}
              totalUnique={stats.uniqueVisitors}
            />
            <BreakdownCard
              title="Пристрої"
              icon={<FaDesktop className="text-amber-400" />}
              items={breakdowns.topDevices}
              totalUnique={stats.uniqueVisitors}
            />
            <BreakdownCard
              title="Браузери"
              icon={<FaGlobe className="text-violet-400" />}
              items={breakdowns.topBrowsers}
              totalUnique={stats.uniqueVisitors}
            />
          </div>
        )}

        {/* Tab 2: Users */}
        {activeTab === "users" && (
          <div className="bg-bg-card border border-divider rounded-xl overflow-hidden shadow-md">
            <div className="p-4 border-b border-divider flex flex-col sm:flex-row justify-between gap-3">
              <h2 className="text-sm font-bold">Акаунти та баланси</h2>
              <div className="relative w-full sm:w-64">
                <FaSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-secondary-text text-xs" />
                <input
                  type="text"
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  placeholder="Пошук за email або ім'ям..."
                  className="w-full bg-bg-page border border-divider rounded-lg pl-8 pr-3 py-1.5 text-xs text-primary-text"
                />
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-divider bg-bg-page/50 text-secondary-text uppercase text-[10px]">
                    <th className="py-3 px-4">Користувач</th>
                    <th className="py-3 px-4">Дата</th>
                    <th className="py-3 px-4 text-center">Рендери</th>
                    <th className="py-3 px-4 text-center">Оплати</th>
                    <th className="py-3 px-4 text-center">Кредити</th>
                    <th className="py-3 px-4 text-right">Дії</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-divider/50">
                  {filteredUsers.map((u) => (
                    <tr key={u.id}>
                      <td className="py-3 px-4">
                        <div className="font-bold">{u.name || "Без імені"}</div>
                        <div className="text-[11px] text-secondary-text">{u.email}</div>
                      </td>
                      <td className="py-3 px-4 text-secondary-text">{new Date(u.createdAt).toLocaleDateString("uk-UA")}</td>
                      <td className="py-3 px-4 text-center font-bold">{u.roomsCount}</td>
                      <td className="py-3 px-4 text-center font-bold text-emerald-400">${u.totalSpentUsd}</td>
                      <td className="py-3 px-4 text-center">
                        <button
                          onClick={() => handleSetExact(u)}
                          disabled={updatingUserId === u.id}
                          title="Натисніть, щоб задати точну кількість"
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-400 font-black cursor-pointer"
                        >
                          <FaCoins className="text-[10px]" /> {u.credits}
                        </button>
                      </td>
                      <td className="py-3 px-4 text-right space-x-1 whitespace-nowrap">
                        {[-10, 10, 50, 100].map((d) => (
                          <button
                            key={d}
                            onClick={() => updateCredits({ userId: u.id, delta: d }, "Баланс оновлено")}
                            disabled={updatingUserId === u.id}
                            className={`px-2 py-1 rounded font-bold text-[11px] cursor-pointer ${
                              d < 0 ? "bg-red-500/10 text-red-400" : "bg-emerald-500/10 text-emerald-400"
                            }`}
                          >
                            {d > 0 ? `+${d}` : d}
                          </button>
                        ))}
                      </td>
                    </tr>
                  ))}
                  {filteredUsers.length === 0 && (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-secondary-text">
                        Користувачів не знайдено
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Tab 3: Payments */}
        {activeTab === "payments" && (
          <div className="bg-bg-card border border-divider rounded-xl overflow-x-auto shadow-md">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-divider bg-bg-page/50 text-secondary-text uppercase text-[10px]">
                  <th className="py-3 px-4">Дата</th>
                  <th className="py-3 px-4">Email</th>
                  <th className="py-3 px-4">Paddle ID</th>
                  <th className="py-3 px-4 text-center">Кредити</th>
                  <th className="py-3 px-4 text-right">Сума</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-divider/50">
                {transactions.map((tx) => (
                  <tr key={tx.id}>
                    <td className="py-3 px-4 text-secondary-text">{new Date(tx.createdAt).toLocaleString("uk-UA")}</td>
                    <td className="py-3 px-4 font-bold">{tx.userEmail}</td>
                    <td className="py-3 px-4 font-mono text-[11px] text-secondary-text">{tx.paddleTransactionId}</td>
                    <td className="py-3 px-4 text-center font-bold text-amber-400">+{tx.creditsAdded}</td>
                    <td className="py-3 px-4 text-right font-black text-emerald-400">${tx.amountUsd}</td>
                  </tr>
                ))}
                {transactions.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-secondary-text">
                      Поки немає завершених транзакцій Paddle
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* Tab 4: Renders */}
        {activeTab === "renders" && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {recentRooms.map((r) => (
              <div key={r.id} className="bg-bg-card border border-divider rounded-xl overflow-hidden">
                <div className="grid grid-cols-2 gap-0.5 bg-divider h-36">
                  <img src={r.originalImage} alt="" className="w-full h-full object-cover" />
                  {r.stagedImage && <img src={r.stagedImage} alt="" className="w-full h-full object-cover" />}
                </div>
                <div className="p-3 flex items-center justify-between text-xs">
                  <div>
                    <div className="font-bold capitalize">{r.roomType} • {r.designStyle}</div>
                    <div className="text-[11px] text-secondary-text truncate max-w-[170px]">{r.userEmail}</div>
                  </div>
                  <a href={`/?id=${r.id}`} target="_blank" rel="noopener noreferrer" className="text-primary font-bold flex items-center gap-1">
                    Відкрити <FaExternalLinkAlt className="text-[9px]" />
                  </a>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Tab 5: Visits Log */}
        {activeTab === "visits" && (
          <div className="bg-bg-card border border-divider rounded-xl overflow-hidden shadow-md">
            <div className="p-4 border-b border-divider flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-sm font-bold">Журнал переходів</h2>
              <div className="flex items-center gap-1.5">
                {[
                  { id: "all", label: `Усі (${recentVisits.length})` },
                  { id: "humans", label: `Люди (${recentVisits.filter((v) => !v.isBot).length})` },
                  { id: "bots", label: `Боти (${recentVisits.filter((v) => v.isBot).length})` },
                ].map((f) => (
                  <button
                    key={f.id}
                    onClick={() => setVisitFilter(f.id)}
                    className={`px-3 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                      visitFilter === f.id
                        ? "bg-primary text-white"
                        : "bg-bg-page border border-divider text-secondary-text"
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-divider bg-bg-page/50 text-secondary-text uppercase text-[10px]">
                    <th className="py-3 px-4">Час</th>
                    <th className="py-3 px-4">Тип</th>
                    <th className="py-3 px-4">Сторінка</th>
                    <th className="py-3 px-4">Джерело</th>
                    <th className="py-3 px-4">Країна / Місто</th>
                    <th className="py-3 px-4">Активність</th>
                    <th className="py-3 px-4">IP</th>
                    <th className="py-3 px-4">Пристрій / Браузер</th>
                    <th className="py-3 px-4">Користувач</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-divider/50">
                  {filteredVisits.map((v) => {
                    const viewsCount = v.visitorTotalViews || 1;
                    return (
                      <tr key={v.id} className={v.isBot ? "opacity-75" : ""}>
                        <td className="py-2.5 px-4 text-secondary-text whitespace-nowrap">
                          {new Date(v.createdAt).toLocaleString("uk-UA", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}
                        </td>
                        <td className="py-2.5 px-4 whitespace-nowrap">
                          {v.isBot ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-500 border border-amber-500/30">
                              <FaRobot className="text-[10px]" /> Бот
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-500 border border-emerald-500/30">
                              <FaUserCheck className="text-[10px]" /> Людина
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-4 font-bold text-primary">{v.path}</td>
                        <td className="py-2.5 px-4 max-w-[180px] truncate text-secondary-text">{v.utmSource ? `UTM: ${v.utmSource}` : v.referrer || "Direct"}</td>
                        <td className="py-2.5 px-4 whitespace-nowrap font-semibold">
                          <span className="inline-flex items-center gap-2">
                            <CountryFlag code={v.country} />
                            <span>{v.country || "Unknown"}{v.city ? `, ${v.city}` : ""}</span>
                          </span>
                        </td>
                        <td className="py-2.5 px-4 whitespace-nowrap">
                          {viewsCount === 1 ? (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-500/15 text-indigo-400 border border-indigo-500/30">
                              Унікальний (1)
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-sky-500/15 text-sky-400 border border-sky-500/30">
                              {viewsCount} перегл.
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-4 font-mono text-[11px] text-secondary-text">{v.ip}</td>
                        <td className="py-2.5 px-4 whitespace-nowrap">
                          <span className="inline-flex items-center gap-1.5">
                            {v.isBot ? <FaRobot className="text-amber-400" /> : v.device === "Mobile" ? <FaMobileAlt className="text-amber-400" /> : v.device === "Tablet" ? <FaTabletAlt className="text-sky-400" /> : <FaDesktop className="text-indigo-400" />}
                            {v.device} • {v.browser} ({v.os})
                          </span>
                        </td>
                        <td className="py-2.5 px-4 text-secondary-text">{v.userEmail || "Гість"}</td>
                      </tr>
                    );
                  })}
                  {filteredVisits.length === 0 && (
                    <tr>
                      <td colSpan={9} className="py-8 text-center text-secondary-text">
                        Візитів не знайдено
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function KpiCard({ title, value, sub, icon, accent }) {
  return (
    <div className="bg-bg-card border border-divider rounded-xl p-4 space-y-1 shadow-sm">
      <div className="flex items-center justify-between text-secondary-text text-xs font-semibold">
        <span>{title}</span>
        {icon}
      </div>
      <div className={`text-2xl font-black ${accent === "emerald" ? "text-emerald-500" : ""}`}>{value}</div>
      <div className="text-[11px] text-secondary-text">{sub}</div>
    </div>
  );
}

function BreakdownCard({ title, icon, items, totalUnique, showFlag = false }) {
  return (
    <div className="bg-bg-card border border-divider rounded-xl p-5 space-y-3 shadow-sm">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-xs font-black uppercase text-secondary-text">
          {icon}
          <span>{title}</span>
        </div>
        <span className="text-[10px] font-semibold text-secondary-text">Люди / Боти / Перегл.</span>
      </div>
      {items.length === 0 ? (
        <p className="text-xs text-secondary-text py-3 text-center">Немає даних</p>
      ) : (
        <div className="space-y-2.5">
          {items.map((item) => {
            const uniqueVal = item.unique ?? item.count ?? 0;
            const humansVal = item.humans ?? uniqueVal;
            const botsVal = item.bots ?? 0;
            const viewsVal = item.views ?? item.count ?? 0;
            const pct = totalUnique > 0 ? Math.round((uniqueVal / totalUnique) * 100) : 0;
            return (
              <div key={item.name} className="space-y-1">
                <div className="flex items-center justify-between gap-2 text-xs font-semibold">
                  <span className="truncate max-w-[48%] inline-flex items-center gap-2">
                    {showFlag && <CountryFlag code={item.name} />}
                    <span className="truncate">{item.name}</span>
                  </span>
                  <span className="text-secondary-text whitespace-nowrap text-[11px]">
                    <strong className="text-emerald-500">{humansVal} люд.</strong>
                    {botsVal > 0 && (
                      <>
                        <span className="mx-1 opacity-40">•</span>
                        <span className="text-amber-500 font-bold">{botsVal} бот.</span>
                      </>
                    )}
                    <span className="mx-1 opacity-40">/</span>
                    <span className="text-primary-text font-bold">{viewsVal} перегл.</span>
                  </span>
                </div>
                <div className="w-full h-1.5 bg-bg-page rounded-full overflow-hidden">
                  <div className="h-full bg-primary rounded-full" style={{ width: `${Math.max(4, pct)}%` }} />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
