"use client";

import { useState, useEffect, useRef } from "react";
import { useSession, signIn } from "next-auth/react";
import Link from "next/link";
import {
  FaUpload, FaSpinner, FaMagic, FaDownload, FaShareAlt,
  FaHome, FaImages, FaChevronRight, FaArrowLeft, FaArrowRight,
  FaCoins, FaGoogle, FaUser, FaCheck, FaExclamationTriangle
} from "react-icons/fa";

const ROOM_TYPES = [
  { id: "living-room", name: "Living Room", emoji: "🛋️" },
  { id: "bedroom",     name: "Bedroom",     emoji: "🛏️" },
  { id: "kitchen",     name: "Kitchen",     emoji: "🍳" },
  { id: "office",      name: "Office",      emoji: "💼" },
  { id: "dining-room", name: "Dining Room", emoji: "🍽️" },
  { id: "bathroom",    name: "Bathroom",    emoji: "🚿" },
];

const STYLES = [
  { id: "modern",       name: "Modern Minimal",  emoji: "✨", desc: "Clean lines, neutral colors" },
  { id: "scandinavian", name: "Scandinavian",    emoji: "🌿", desc: "Warm wood, airy, cozy rugs" },
  { id: "bohemian",     name: "Boho Chic",       emoji: "🌻", desc: "Rich textures, plants, warm tones" },
  { id: "industrial",   name: "Industrial Loft", emoji: "🏭", desc: "Exposed brick, metal accents" },
  { id: "mid-century",  name: "Mid-Century",     emoji: "🪵", desc: "Retro wood legs, organic curves" },
  { id: "rustic",       name: "Rustic Cabin",    emoji: "🌲", desc: "Rough timbers, natural stone" },
];

const EXAMPLES = [
  {
    id: "scandinavian-living",
    name: "Scandinavian Living Room",
    type: "Living Room",
    style: "Scandinavian",
    before: "https://images.unsplash.com/photo-1600585154526-990dced4db0d?q=80&w=800",
    after: "https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?q=80&w=800"
  },
  {
    id: "boho-bedroom",
    name: "Bohemian Bedroom",
    type: "Bedroom",
    style: "Bohemian",
    before: "https://images.unsplash.com/photo-1600566752355-35792bedcfea?q=80&w=800",
    after: "https://images.unsplash.com/photo-1616594039964-ae9021a400a0?q=80&w=800"
  },
  {
    id: "modern-study",
    name: "Modern Study / Office",
    type: "Office",
    style: "Modern",
    before: "https://images.unsplash.com/photo-1600607687920-4e2a09cf159d?q=80&w=800",
    after: "https://images.unsplash.com/photo-1524758631624-e2822e304c36?q=80&w=800"
  }
];

export default function RoomStagerPage() {
  const { data: session } = useSession();

  // Selection state
  const [selectedRoom, setSelectedRoom] = useState(ROOM_TYPES[0].id);
  const [selectedStyle, setSelectedStyle] = useState(STYLES[0].id);
  const [userPrompt, setUserPrompt] = useState("");
  const [originalImage, setOriginalImage] = useState("");
  const [stagedImage, setStagedImage] = useState("");
  
  // Slider interaction
  const [sliderPosition, setSliderPosition] = useState(50);
  const isDragging = useRef(false);
  const sliderRef = useRef(null);

  // Uploading / Staging states
  const [isUploading, setIsUploading] = useState(false);
  const [stagingStatus, setStagingStatus] = useState(""); // "", "staging", "success", "error"
  const [stagingError, setStagingError] = useState("");
  const [stagingTimer, setStagingTimer] = useState(15);
  const [stagedRoomId, setStagedRoomId] = useState("");

  // Loading default example on mount, or parsing query parameters to load generated details
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const idParam = params.get("id");
    
    if (idParam) {
      const loadSavedRoom = async () => {
        try {
          const res = await fetch(`/api/rooms?id=${idParam}`);
          if (res.ok) {
            const room = await res.json();
            setOriginalImage(room.originalImage);
            setStagedImage(room.stagedImage);
            setStagedRoomId(room.id);
            setSelectedRoom(room.roomType);
            setSelectedStyle(room.designStyle);
            setUserPrompt(room.userPrompt || "");
            setSliderPosition(50);
          } else {
            loadExample(EXAMPLES[0]);
          }
        } catch (e) {
          console.error("Error loading saved room:", e);
          loadExample(EXAMPLES[0]);
        }
      };
      loadSavedRoom();
    } else {
      loadExample(EXAMPLES[0]);
    }
  }, []);

  const lastGenerated = useRef("");

  const resetPrompt = () => {
    const roomName = ROOM_TYPES.find(t => t.id === selectedRoom)?.name || "Room";
    const styleName = STYLES.find(s => s.id === selectedStyle)?.name || "Modern Minimal";
    const newPrompt = `Virtually stage this empty vacant space, transforming it into a photorealistic, fully furnished ${roomName} with a premium${styleName} design. Include elegant matching furniture, wall decor, indoor plants, and warm ambient lighting. Professional interior design, high resolution, clean architectural staging.`;
    setUserPrompt(newPrompt);
    lastGenerated.current = newPrompt;
  };

  useEffect(() => {
    const roomName = ROOM_TYPES.find(t => t.id === selectedRoom)?.name || "Room";
    const styleName = STYLES.find(s => s.id === selectedStyle)?.name || "Modern Minimal";
    const newPrompt = `Virtually stage this empty vacant space, transforming it into a photorealistic, fully furnished ${roomName} with a premium${styleName} design. Include elegant matching furniture, wall decor, indoor plants, and warm ambient lighting. Professional interior design, high resolution, clean architectural staging.`;
    
    if (!userPrompt || userPrompt === lastGenerated.current) {
      setUserPrompt(newPrompt);
      lastGenerated.current = newPrompt;
    }
  }, [selectedRoom, selectedStyle]);

  const loadExample = (ex) => {
    setOriginalImage(ex.before);
    setStagedImage(ex.after);
    setSliderPosition(50);
    // Find matched IDs
    const matchedType = ROOM_TYPES.find(t => t.name === ex.type)?.id || ROOM_TYPES[0].id;
    const matchedStyle = STYLES.find(s => s.name === ex.style)?.id || STYLES[0].id;
    setSelectedRoom(matchedType);
    setSelectedStyle(matchedStyle);
    setUserPrompt("");
    setStagedRoomId("");
  };

  // Draggable Slider logic
  const handleMove = (clientX) => {
    if (!sliderRef.current) return;
    const rect = sliderRef.current.getBoundingClientRect();
    const x = clientX - rect.left;
    const percentage = Math.max(0, Math.min(100, (x / rect.width) * 100));
    setSliderPosition(percentage);
  };

  const handleTouchMove = (e) => {
    if (!isDragging.current) return;
    handleMove(e.touches[0].clientX);
  };

  const handleMouseMove = (e) => {
    if (!isDragging.current) return;
    handleMove(e.clientX);
  };

  const handleMouseDown = () => {
    isDragging.current = true;
  };

  const handleMouseUp = () => {
    isDragging.current = false;
  };

  useEffect(() => {
    const handleGlobalMouseUp = () => {
      isDragging.current = false;
    };
    window.addEventListener("mouseup", handleGlobalMouseUp);
    return () => window.removeEventListener("mouseup", handleGlobalMouseUp);
  }, []);

  // Image Uploading logic
  const handleImageUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setIsUploading(true);
    const fd = new FormData();
    fd.append("file", file);
    try {
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      if (res.ok) {
        const d = await res.json();
        if (d.url) {
          setOriginalImage(d.url);
          setStagedImage(""); // Clear previous staged image
        }
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsUploading(false);
    }
  };

  // Staging trigger logic
  const handleStageRoom = async () => {
    if (!session?.user) { signIn("google"); return; }
    if (!originalImage) { alert("Please upload a room photo first!"); return; }
    if ((session.user.credits ?? 0) < 6) { alert("You need at least 6 credits to stage a room."); return; }

    setStagingStatus("staging");
    setStagingError("");
    setStagingTimer(15);

    // Dynamic timer ticker
    const timerInterval = setInterval(() => {
      setStagingTimer(t => (t > 1 ? t - 1 : 1));
    }, 1000);

    try {
      const res = await fetch("/api/stage", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          roomType: selectedRoom,
          designStyle: selectedStyle,
          originalImage,
          userPrompt
        })
      });

      if (res.ok) {
        const data = await res.json();
        
const pollInterval = setInterval(async () => {
          try {
            const statusRes = await fetch(`/api/rooms?id=${data.roomId}`);
            if (statusRes.ok) {
              const room = await statusRes.json();
              if (room.status === "completed") {
                clearInterval(pollInterval);
                clearInterval(timerInterval);
                setStagedImage(room.stagedImage);
                setStagedRoomId(room.id);
                setStagingStatus("success");

                setTimeout(() => {
                  window.history.pushState(null, "", `/?id=${room.id}`);
                  window.location.reload();
                }, 1500);
              } else if (room.status === "failed") {
                clearInterval(pollInterval);
                clearInterval(timerInterval);
                setStagingStatus("error");
                setStagingError("Virtual staging failed on the AI server.");
              }
            }
          } catch (e) {
            console.error("Client polling error:", e);
          }
        }, 2000);
              }
            }
          } catch (e) {
            console.error("Client polling error:", e);
          }
        }, 2000);
      } else {
        clearInterval(timerInterval);
        const errText = await res.text();
        setStagingStatus("error");
        setStagingError(errText || "Failed to stage room");
      }
    } catch (e) {
      clearInterval(timerInterval);
      setStagingStatus("error");
      setStagingError(e.message);
    }
  };

  const handleDownload = async () => {
    if (!stagedImage) return;
    try {
      const response = await fetch(stagedImage);
      const blob = await response.blob();
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = blobUrl;
      a.download = `staged-${selectedRoom}-${selectedStyle}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(blobUrl);
    } catch (e) {
      console.error("Download failed, opening in new tab:", e);
      window.open(stagedImage, "_blank");
    }
  };

  return (
    <div className="flex-1 flex flex-col md:flex-row md:overflow-hidden overflow-y-auto bg-slate-50">
      {/* ─── LEFT: Form Controls ────────────────────────────────────── */}
      <div className="w-full md:w-[400px] border-r border-slate-200 bg-white flex flex-col overflow-y-auto flex-shrink-0">
        {/* Workspace Title */}
        <div className="px-5 py-4 border-b border-slate-100 flex-shrink-0">
          <h1 className="text-base font-bold text-slate-900 flex items-center gap-1.5 leading-none">
            <FaMagic className="text-indigo-600 text-xs" /> Design Studio
          </h1>
          <p className="text-[11px] text-slate-400 mt-1">Configure parameters to stage vacant spaces</p>
        </div>
        {/* Form Body */}
        <div className="p-5 flex-1 space-y-6">
          {/* 1. Upload Room Photo */}
          <div>
            <label className="block text-[11px] font-bold text-slate-400 mb-2">
              1. Upload Room Photo
            </label>
            <div className="relative border-2 border-dashed border-slate-200 rounded p-4 text-center hover:border-indigo-400 transition-colors bg-slate-50/50 flex flex-col items-center justify-center min-h-[140px] group">
              {isUploading ? (
                <div className="flex flex-col items-center gap-2">
                  <FaSpinner className="animate-spin text-xl text-indigo-600" />
                  <span className="text-xs text-slate-500 font-semibold">Uploading photo...</span>
                </div>
              ) : originalImage ? (
                <div className="relative w-full aspect-video rounded overflow-hidden border border-slate-200 shadow-inner group">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={originalImage} alt="Uploaded Empty Room" className="w-full h-full object-cover" />
                  <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                    <label className="px-3 py-1.5 bg-white rounded text-[10px] font-bold text-slate-700 shadow hover:bg-slate-50 cursor-pointer">
                      Change Photo
                      <input type="file" accept="image/*" className="hidden" onChange={handleImageUpload} />
                    </label>
                  </div>
                </div>
              ) : (
                <label className="w-full h-full flex flex-col items-center justify-center gap-2 cursor-pointer py-4">
                  <div className="h-10 w-10 rounded bg-indigo-50 border border-indigo-100/50 flex items-center justify-center text-indigo-600 group-hover:scale-105 transition-transform">
                    <FaUpload className="text-xs" />
                  </div>
                  <div className="text-center">
                    <p className="text-xs font-bold text-slate-700">Drag photo here, or browse</p>
                    <p className="text-[10px] text-slate-400 mt-0.5">Supports PNG, JPG (vacant room preferred)</p>
                  </div>
                  <input type="file" accept="image/*" className="hidden" onChange={handleImageUpload} />
                </label>
              )}
            </div>
          </div>
          {/* 2. Select Room Type */}
          <div>
            <label className="block text-[11px] font-bold text-slate-400 mb-2">
              2. Select Room Type
            </label>
            <div className="grid grid-cols-2 gap-1.5">
              {ROOM_TYPES.map((type) => {
                const isSelected = selectedRoom === type.id;
                return (
                  <button
                    key={type.id}
                    onClick={() => setSelectedRoom(type.id)}
                    className={`flex items-center gap-2 px-3 py-2 rounded text-left border text-xs font-bold transition-all cursor-pointer ${
                      isSelected
                        ? "bg-indigo-50 border-indigo-200 text-indigo-700"
                        : "bg-white border-slate-200 text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    <span className="text-sm">{type.emoji}</span>
                    <span className="truncate">{type.name}</span>
                  </button>
                );
              })}
            </div>
          </div>
          {/* 3. Select Staging Style */}
          <div>
            <label className="block text-[11px] font-bold text-slate-400 mb-2">
              3. Staging Style
            </label>
            <div className="grid grid-cols-2 gap-1.5">
              {STYLES.map((style) => {
                const isSelected = selectedStyle === style.id;
                return (
                  <button
                    key={style.id}
                    onClick={() => setSelectedStyle(style.id)}
                    className={`flex flex-col items-start px-3 py-2.5 rounded text-left border text-xs transition-all cursor-pointer ${
                      isSelected
                        ? "bg-indigo-50 border-indigo-200 text-indigo-700 font-bold"
                        : "bg-white border-slate-200 text-slate-600 hover:bg-slate-50"
                    }`}
                    title={style.desc}
                  >
                    <div className="flex items-center gap-1.5">
                      <span>{style.emoji}</span>
                      <span className="font-bold truncate">{style.name}</span>
                    </div>
                    <span className={`text-[9px] truncate mt-0.5 max-w-full ${isSelected ? "text-indigo-500 font-medium" : "text-
