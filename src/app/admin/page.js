"use client";

import { useState, useEffect, useCallback } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import {
  FaUsers, FaEye, FaUserCheck, FaDollarSign, FaMagic,
  FaGlobe, FaDesktop, FaMobileAlt, FaTabletAlt, FaSyncAlt,
  FaSearch, FaCoins, FaExternalLinkAlt,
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

      set
      
