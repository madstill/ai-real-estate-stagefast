"use client";

import { useState, useEffect, useCallback } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import {
  FaUsers, FaEye, FaUserCheck, FaDollarSign, FaMagic,
  FaGlobe, FaDesktop, FaMobileAlt, FaTabletAlt, FaSyncAlt,
  FaSearch, FaCoins, FaPlus, FaMinus, FaExternalLinkAlt,
  FaShieldAlt, FaChartBar, FaReceipt, FaHistory, FaImages
} from "react-icons/fa";
import toast, { Toaster } from "react-hot-toast";

const ADMIN_EMAIL = "madstillquad@gmail.com";

export default function AdminDashboardPage() {
  const { data: session, status } = useSession();
  const router = useRouter();

  const [range, setRange] = useState("7d");
  const [activeTab, setActiveTab] = useState("overview");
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
      if (res.status === 403) {
        router.replace("/");
        return;
      }
      if (!res.ok) throw new Error("Failed to load admin data");
      const json = await res.json();
      setData(json);
    } catch (err) {
      console.error(err);
      toast.error("Ошибка загрузки данных админки");
    } finally {
      setLoading(false);
    }
  }, [range, router]);

  useEffect(() => {
    if (status === "loading") return;
    if (!isAuthorized) {
      router.replace("/");
      return;
    }
    fetchAdminData();
  }, [status, isAuthorized, fetchAdminData, router]);

  const handleAdjustCredits = async (userId, delta) => {
    setUpdatingUserId(userId);
    try {
      const res = await fetch("/api/admin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "adjust_credits", userId, delta }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to update credits");

      setData((prev) => ({
        ...prev,
        users: prev.users.map((u) =>
          u.id === userId ? { ...u, credits: json.credits } : u
        ),
      }));
      toast.success(`Баланс обновлён: ${json.credits} кредитов`);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setUpdatingUserId(null);
    }
  };

  const handleSetExactCredits = async (user) => {
    const input = window.prompt(
      `Установить точный баланс кредитов для ${user.email}:`,
      String(user.credits)
    );
    if (input === null) return;
    const parsed = parseInt(input, 10);
    if (isNaN(parsed) || parsed < 0) {
      toast.error("Введите корректное неотрицательное число");
      return;
    }

    setUpdatingUserId(user.id);
    try {
      const res = await fetch("/api/admin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "adjust_credits",
          userId: user.id,
          exactCredits: parsed,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to set credits");

      setData((prev) => ({
        ...prev,
        users: prev.users.map((u) =>
          u.id === user.id ? { ...u, credits: json.credits } : u
        ),
      }));
      toast.success(`Установлено: ${json.credits} кредитов`);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setUpdatingUserId(null);
    }
  };

  if (status === "loading" || (!data && loading)) {
    return (
      <div className="min-h-[calc(100dvh-140px)] flex items-center justify-center bg-bg-page text-primary-text">
        <div className="flex flex-col items-center gap-3">
          <div className="w-9 h-9 border-2 border-primary border-t-transparent rounded-full animate-spin" />
          <span className="text-xs font-semibold text-secondary-text">
            Загрузка панели управления StageFast.co...
          </span>
        </div>
      </div>
    );
  }

  if (!isAuthorized || !data) return null;

  const { stats, breakdowns, users, transactions, recentRooms, recentVisits } = data;

  const filteredUsers = users.filter((u) => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      (u.email && u.email.toLowerCase().includes(q)) ||
      (u.name && u.name.toLowerCase().includes(q))
    );
  });

  const conversionRate =
    stats.totalUsers > 0
      ? ((stats.payingUsers / stats.totalUsers) * 100).toFixed(1)
      : "0.0";

  const pagesPerVisit =
    stats.uniqueVisitors > 0
      ? (stats.totalPageviews / stats.uniqueVisitors).toFixed(1)
      : "0.0";

  return (
    <div className="flex-1 bg-bg-page text-primary-text py-8 px-4 sm:px-6 lg:px-8">
      <Toaster position="top-right" />
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Top Header & Range Controls */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-bg-card border border-divider rounded-xl p-5 shadow-md">
          <div className="flex items-center gap-3">
            <div className="h-11 w-11 rounded-xl bg-primary/15 border border-primary/30 flex items-center justify-center text-primary">
              <FaShieldAlt className="text-lg" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg sm:text-xl font-black tracking-tight">
                  StageFast<span className="text-primary">.co</span> Admin Panel
                </h1>
                <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                  Live
                </span>
              </div>
              <p className="text-xs text-secondary-text mt-0.5">
                Аналитика трафика, управление пользователями, балансы и финансы Paddle
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {[
              { id: "24h", label: "24 часа" },
              { id: "7d", label: "7 дней" },
              { id: "30d", label: "30 дней" },
              { id: "all", label: "Всё время" },
            ].map((item) => (
              <button
                key={item.id}
                onClick={() => setRange(item.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  range === item.id
                    ? "bg-primary text-white shadow-sm"
                    : "bg-bg-page border border-divider text-secondary-text hover:text-primary-text"
                }`}
              >
                {item.label}
              </button>
            ))}

            <button
              onClick={fetchAdminData}
              disabled={loading}
              className="p-2 rounded-lg bg-bg-page border border-divider text-secondary-text hover:text-primary-text transition-colors cursor-pointer"
              title="Обновить данные"
            >
              <FaSyncAlt className={`text-xs ${loading ? "animate-spin text-primary" : ""}`} />
            </button>
          </div>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          <div className="bg-bg-card border border-divider rounded-xl p-4 space-y-1.5 shadow-sm">
            <div className="flex items-center justify-between text-secondary-text text-xs font-semibold">
              <span>Уникальные визиты</span>
              <FaUserCheck className="text-indigo-400" />
            </div>
            <div className="text-2xl font-black">{stats.uniqueVisitors}</div>
            <div className="text-[11px] text-secondary-text">
              Глубина: <strong className="text-primary-text">{pagesPerVisit}</strong> стр./визит
            </div>
          </div>

          <div className="bg-bg-card border border-divider rounded-xl p-4 space-y-1.5 shadow-sm">
            <div className="flex items-center justify-between text-secondary-text text-xs font-semibold">
              <span>Просмотры страниц</span>
              <FaEye className="text-sky-400" />
            </div>
            <div className="text-2xl font-black">{stats.totalPageviews}</div>
            <div className="text-[11px] text-secondary-text">За выбранный период</div>
          </div>

          <div className="bg-bg-card border border-divider rounded-xl p-4 space-y-1.5 shadow-sm">
            <div className="flex items-center justify-between text-secondary-text text-xs font-semibold">
              <span>Аккаунты (Google)</span>
              <FaUsers className="text-violet-400" />
            </div>
            <div className="text-2xl font-black">{stats.totalUsers}</div>
            <div className="text-[11px] text-secondary-text">
              Платящих: <strong className="text-emerald-400">{stats.payingUsers}</strong> ({conversionRate}%)
            </div>
          </div>

          <div className="bg-bg-card border border-divider rounded-xl p-4 space-y-1.5 shadow-sm">
            <div className="flex items-center justify-between text-secondary-text text-xs font-semibold">
              <span>Выручка Paddle</span>
              <FaDollarSign className="text-emerald-400" />
            </div>
            <div className="text-2xl font-black text-emerald-400">${stats.totalRevenueUsd}</div>
            <div className="text-[11px] text-secondary-text">
              Оплаченных чеков: <strong className="text-primary-text">{stats.totalTransactions}</strong>
            </div>
          </div>

          <div className="bg-bg-card border border-divider rounded-xl p-4 space-y-1.5 shadow-sm">
            <div className="flex items-center justify-between text-secondary-text text-xs font-semibold">
              <span>AI Генерации</span>
              <FaMagic className="text-amber-400" />
            </div>
            <div className="text-2xl font-black">{stats.totalRoomsCount}</div>
            <div className="text-[11px] text-secondary-text">
              Успешно: <span className="text-emerald-400 font-bold">{stats.completedRoomsCount}</span> • Ошибок:{" "}
              <span className="text-red-400 font-bold">{stats.failedRoomsCount}</span>
            </div>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap gap-2 border-b border-divider pb-3">
          {[
            { id: "overview", label: "Обзор и Трафик", icon: FaChartBar },
            { id: "users", label: `Пользователи (${users.length})`, icon: FaUsers },
            { id: "payments", label: `Платежи Paddle (${transactions.length})`, icon: FaReceipt },
            { id: "renders", label: `Генерации (${recentRooms.length})`, icon: FaImages },
            { id: "visits", label: `Журнал визитов (${recentVisits.length})`, icon: FaHistory },
          ].map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  activeTab === tab.id
                    ? "bg-primary text-white shadow-md shadow-primary/20"
                    : "bg-bg-card border border-divider text-secondary-text hover:text-primary-text"
                }`}
              >
                <Icon className="text-xs" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* TAB 1: OVERVIEW & TRAFFIC BREAKDOWNS */}
        {activeTab === "overview" && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {/* Countries */}
            <BreakdownCard
              title="Страны посетителей"
              icon={<FaGlobe className="text-indigo-400" />}
              items={breakdowns.topCountries}
              total={stats.totalPageviews}
            />

            {/* Referrers / Sources */}
            <BreakdownCard
              title="Источники трафика (Откуда пришли)"
              icon={<FaExternalLinkAlt className="text-emerald-400" />}
              items={breakdowns.topSources}
              total={stats.totalPageviews}
            />

            {/* Pages */}
            <BreakdownCard
              title="Популярные страницы"
              icon={<FaEye className="text-sky-400" />}
              items={breakdowns.topPages}
              total={stats.totalPageviews}
            />

            {/* Devices */}
            <BreakdownCard
              title="Устройства"
              icon={<FaDesktop className="text-amber-400" />}
              items={breakdowns.topDevices}
              total={stats.totalPageviews}
            />

            {/* Browsers */}
            <BreakdownCard
              title="Браузеры"
              icon={<FaGlobe className="text-violet-400" />}
              items={breakdowns.topBrowsers}
              total={stats.totalPageviews}
            />
          </div>
        )}

        {/* TAB 2: USERS & BALANCES CRM */}
        {activeTab === "users" && (
          <div className="bg-bg-card border border-divider rounded-xl overflow-hidden shadow-md">
            <div className="p-4 border-b border-divider flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h2 className="text-sm font-bold">Зарегистрированные аккаунты и управление балансом</h2>
              <div className="relative w-full sm:w-72">
                <FaSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-secondary-text text-xs" />
                <input
                  type="text"
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  placeholder="Поиск по email или имени..."
                  className="w-full bg-bg-page border border-divider rounded-lg pl-8 pr-3 py-1.5 text-xs text-primary-text placeholder-secondary-text focus:outline-none focus:border-primary"
                />
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-divider bg-bg-page/50 text-secondary-text uppercase text-[10px] tracking-wider">
                    <th className="py-3 px-4">Пользователь</th>
                    <th className="py-3 px-4">Регистрация</th>
                    <th className="py-3 px-4 text-center">Рендеров</th>
                    <th className="py-3 px-4 text-center">Оплачено ($)</th>
                    <th className="py-3 px-4 text-center">Баланс кредитов</th>
                    <th className="py-3 px-4 text-right">Управление балансом</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-divider/50">
                  {filteredUsers.map((user) => (
                    <tr key={user.id} className="hover:bg-bg-page/40 transition-colors">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2.5">
                          {user.image ? (
                            <img
                              src={user.image}
                              alt=""
                              className="w-7 h-7 rounded-full object-cover border border-divider"
                            />
                          ) : (
                            <div className="w-7 h-7 rounded-full bg-primary/20 text-primary flex items-center justify-center font-bold">
                              {(user.email || "U")[0].toUpperCase()}
                            </div>
                          )}
                          <div>
                            <div className="font-bold text-primary-text">
                              {user.name || "Без имени"}
                            </div>
                            <div className="text-[11px] text-secondary-text">{user.email}</div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-secondary-text">
                        {new Date(user.createdAt).toLocaleDateString("ru-RU", {
                          day: "2-digit",
                          month: "2-digit",
                          year: "numeric",
                        })}
                      </td>
                      <td className="py-3 px-4 text-center font-bold">{user.roomsCount}</td>
                      <td className="py-3 px-4 text-center font-bold text-emerald-400">
                        ${user.totalSpentUsd}
                      </td>
                      <td className="py-3 px-4 text-center">
                        <button
                          onClick={() => handleSetExactCredits(user)}
                          disabled={updatingUserId === user.id}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-400 font-black hover:bg-amber-500/20 transition-colors cursor-pointer"
                          title="Нажмите, чтобы задать точное число"
                        >
                          <FaCoins className="text-[10px]" />
                          <span>{user.credits}</span>
                        </button>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            onClick={() => handleAdjustCredits(user.id, -10)}
                            disabled={updatingUserId === user.id}
                            className="px-2 py-1 rounded bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/20 font-bold text-[11px] cursor-pointer"
                            title="Списать 10 кредитов"
                          >
                            -10
                          </button>
                          <button
                            onClick={() => handleAdjustCredits(user.id, 10)}
                            disabled={updatingUserId === user.id}
                            className="px-2 py-1 rounded bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/20 font-bold text-[11px] cursor-pointer"
                            title="Добавить 10 кредитов"
                          >
                            +10
                          </button>
                          <button
                            onClick={() => handleAdjustCredits(user.id, 50)}
                            disabled={updatingUserId === user.id}
                            className="px-2 py-1 rounded bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/20 font-bold text-[11px] cursor-pointer"
                            title="Добавить 50 кредитов"
                          >
                            +50
                          </button>
                          <button
                            onClick={() => handleAdjustCredits(user.id, 100)}
                            disabled={updatingUserId === user.id}
                            className="px-2 py-1 rounded bg-primary/15 hover:bg-primary/25 text-primary border border-primary/30 font-bold text-[11px] cursor-pointer"
                            title="Добавить 100 кредитов"
                          >
                            +100
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {filteredUsers.length === 0 && (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-secondary-text">
                        Пользователи не найдены
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 3: PADDLE TRANSACTIONS */}
        {activeTab === "payments" && (
          <div className="bg-bg-card border border-divider rounded-xl overflow-hidden shadow-md">
            <div className="p-4 border-b border-divider">
              <h2 className="text-sm font-bold">История платежей Paddle</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-divider bg-bg-page/50 text-secondary-text uppercase text-[10px] tracking-wider">
                    <th className="py-3 px-4">Дата</th>
                    <th className="py-3 px-4">Покупатель</th>
                    <th className="py-3 px-4">ID транзакции Paddle</th>
                    <th className="py-3 px-4 text-center">Кредиты</th>
                    <th className="py-3 px-4 text-right">Сумма</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-divider/50">
                  {transactions.map((tx) => (
                    <tr key={tx.id} className="hover:bg-bg-page/40">
                      <td className="py-3 px-4 text-secondary-text">
                        {new Date(tx.createdAt).toLocaleString("ru-RU")}
                      </td>
                      <td className="py-3 px-4 font-bold">{tx.userEmail}</td>
                      <td className="py-3 px-4 font-mono text-[11px] text-secondary-text">
                        {tx.paddleTransactionId}
                      </td>
                      <td className="py-3 px-4 text-center font-bold text-amber-400">
                        +{tx.creditsAdded}
                      </td>
                      <td className="py-3 px-4 text-right font-black text-emerald-400">
                        ${tx.amountUsd} {tx.currency}
                      </td>
                    </tr>
                  ))}
                  {transactions.length === 0 && (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-secondary-text">
                        Пока нет завершённых транзакций Paddle
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 4: RECENT AI RENDERS */}
        {activeTab === "renders" && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {recentRooms.map((room) => (
              <div
                key={room.id}
                className="bg-bg-card border border-divider rounded-xl overflow-hidden flex flex-col justify-between shadow-sm"
              >
                <div className="grid grid-cols-2 gap-0.5 bg-divider h-40">
                  <img
                    src={room.originalImage}
                    alt="Before"
                    className="w-full h-full object-cover"
                  />
                  {room.stagedImage ? (
                    <img
                      src={room.stagedImage}
                      alt="After"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full bg-bg-page flex items-center justify-center text-[11px] text-secondary-text">
                      Нет результата
                    </div>
                  )}
                </div>

                <div className="p-3.5 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold capitalize">
                      {room.roomType} • {room.designStyle}
                    </span>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        room.status === "completed"
                          ? "bg-emerald-500/15 text-emerald-400"
                          : "bg-red-500/15 text-red-400"
                      }`}
                    >
                      {room.status}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-[11px] text-secondary-text">
                    <span className="truncate max-w-[180px]">{room.userEmail}</span>
                    <a
                      href={`/?id=${room.id}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-primary hover:underline font-semibold flex items-center gap-1"
                    >
                      <span>Открыть</span>
                      <FaExternalLinkAlt className="text-[9px]" />
                    </a>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* TAB 5: LIVE VISITS LOG (IP, COUNTRY, DEVICE, BROWSER, REFERRER) */}
        {activeTab === "visits" && (
          <div className="bg-bg-card border border-divider rounded-xl overflow-hidden shadow-md">
            <div className="p-4 border-b border-divider">
              <h2 className="text-sm font-bold">Журнал последних 100 переходов</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-divider bg-bg-page/50 text-secondary-text uppercase text-[10px] tracking-wider">
                    <th className="py-3 px-4">Время</th>
                    <th className="py-3 px-4">Страница</th>
                    <th className="py-3 px-4">Откуда (Referrer / UTM)</th>
                    <th className="py-3 px-4">Страна / Город</th>
                    <th className="py-3 px-4">IP-адрес</th>
                    <th className="py-3 px-4">Устройство / Браузер / ОС</th>
                    <th className="py-3 px-4">Аккаунт</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-divider/50">
                  {recentVisits.map((v) => (
                    <tr key={v.id} className="hover:bg-bg-page/40">
                      <td className="py-2.5 px-4 text-secondary-text whitespace-nowrap">
                        {new Date(v.createdAt).toLocaleString("ru-RU", {
                          day: "2-digit",
                          month: "2-digit",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </td>
                      <td className="py-2.5 px-4 font-bold text-primary">{v.path}</td>
                      <td className="py-2.5 px-4 max-w-[200px] truncate text-secondary-text">
                        {v.utmSource
                          ? `UTM: ${v.utmSource}`
                          : v.referrer || "Direct"}
                      </td>
                      <td className="py-2.5 px-4 whitespace-nowrap font-semibold">
                        {v.country}
                        {v.city ? `, ${v.city}` : ""}
                      </td>
                      <td className="py-2.5 px-4 font-mono text-[11px] text-secondary-text">
                        {v.ip}
                      </td>
                      <td className="py-2.5 px-4 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1.5">
                          {v.device === "Mobile" ? (
                            <FaMobileAlt className="text-amber-400" />
                          ) : v.device === "Tablet" ? (
                            <FaTabletAlt className="text-sky-400" />
                          ) : (
                            <FaDesktop className="text-indigo-400" />
                          )}
                          <span>
                            {v.device} • {v.browser} ({v.os})
                          </span>
                        </span>
                      </td>
                      <td className="py-2.5 px-4 text-secondary-text">
                        {v.userEmail || "Гость"}
                      </td>
                    </tr>
                  ))}
                  {recentVisits.length === 0 && (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-secondary-text">
                        Визиты пока не зафиксированы. Откройте главную страницу сайта в другой вкладке.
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

function BreakdownCard({ title, icon, items, total }) {
  return (
    <div className="bg-bg-card border border-divider rounded-xl p-5 space-y-4 shadow-sm">
      <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-secondary-text">
        {icon}
        <span>{title}</span>
      </div>

      {items.length === 0 ? (
        <p className="text-xs text-secondary-text py-4 text-center">Нет данных за этот период</p>
      ) : (
        <div className="space-y-3">
          {items.map((item) => {
            const pct = total > 0 ? Math.round((item.count / total) * 100) : 0;
            return (
              <div key={item.name} className="space-y-1">
                <div className="flex justify-between text-xs font-semibold">
                  <span className="truncate max-w-[70%]">{item.name}</span>
                  <span className="text-secondary-text">
                    <strong className="text-primary-text">{item.count}</strong> ({pct}%)
                  </span>
                </div>
                <div className="w-full h-1.5 bg-bg-page rounded-full overflow-hidden">
                  <div
                    className="h-full bg-primary rounded-full transition-all"
                    style={{ width: `${Math.max(4, pct)}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
