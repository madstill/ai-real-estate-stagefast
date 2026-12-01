"use client";

import { useState, useEffect, useCallback } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import {
  FaUsers, FaEye, FaUserCheck, FaDollarSign, FaMagic,
  FaGlobe, FaDesktop, FaMobileAlt, FaTabletAlt, FaSyncAlt,
  FaSearch, FaCoins, FaExternalLinkAlt, FaShieldAlt,
  FaChartBar, FaReceipt, FaHistory, FaImages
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
      if (res.status === 403) { router.replace("/"); return; }
      if (!res.ok) throw new Error("Failed to load admin data");
      setData(await res.json());
    } catch (err) {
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

  const conv = stats.totalUsers > 0 ? ((stats.payingUsers / stats.totalUsers) * 100).toFixed(1) : "0.0";
  const depth = stats.uniqueVisitors > 0 ? (stats.totalPageviews / stats.uniqueVisitors).toFixed(1) : "0.0";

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
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          <KpiCard title="Унікальні візити" value={stats.uniqueVisitors} sub={`Глибина: ${depth} стор.`} icon={<FaUserCheck className="text-indigo-400" />} />
          <KpiCard title="Перегляди сторінок" value={stats.totalPageviews} sub="За період" icon={<FaEye className="text-sky-400" />} />
          <KpiCard title="Акаунти" value={stats.totalUsers} sub={`Платних: ${stats.payingUsers} (${conv}%)`} icon={<FaUsers className="text-violet-400" />} />
          <KpiCard title="Дохід Paddle" value={`$${stats.totalRevenueUsd}`} sub={`Чеків: ${stats.totalTransactions}`} icon={<FaDollarSign className="text-emerald-400" />} green />
          <KpiCard title="AI Генерації" value={stats.totalRoomsCount} sub={`Успішно: ${stats.completedRoomsCount} • Помилок: ${stats.failedRoomsCount}`} icon={<FaMagic className="text-amber-400" />} />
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

                
