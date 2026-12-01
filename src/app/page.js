"use client";

import { useState, useEffect, useRef } from "react";
import { useSession, signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import {
  FaUpload, FaSpinner, FaMagic, FaDownload,
  FaArrowLeft, FaArrowRight, FaCoins, FaExclamationTriangle,
  FaBroom, FaCouch, FaCheckSquare, FaSquare
} from "react-icons/fa";

const ROOM_TYPES = [
  { id: "living-room", name: "Living Room", emoji: "🛋️" },
  { id: "bedroom", name: "Bedroom", emoji: "🛏️" },
  { id: "kitchen", name: "Kitchen", emoji: "🍳" },
  { id: "office", name: "Office", emoji: "💼" },
  { id: "dining-room", name: "Dining Room", emoji: "🍽️" },
  { id: "bathroom", name: "Bathroom", emoji: "🚿" },
];

const STYLES = [
  { id: "modern", name: "Modern Minimal", emoji: "✨", desc: "Clean lines, neutral colors" },
  { id: "scandinavian", name: "Scandinavian", emoji: "🌿", desc: "Warm wood, airy, cozy rugs" },
  { id: "bohemian", name: "Boho Chic", emoji: "🌻", desc: "Rich textures, plants, warm tones" },
  { id: "industrial", name: "Industrial Loft", emoji: "🏭", desc: "Exposed brick, metal accents" },
  { id: "mid-century", name: "Mid-Century", emoji: "🪵", desc: "Retro wood legs, organic curves" },
  { id: "rustic", name: "Rustic Cabin", emoji: "🌲", desc: "Rough timbers, natural stone" },
];

const EXAMPLES = [
  {
    id: "scandinavian-living",
    name: "Scandinavian Living Room",
    type: "Living Room",
    style: "Scandinavian",
    before: "https://images.unsplash.com/photo-1600585154526-990dced4db0d?q=80&w=800",
    after: "https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?q=80&w=800",
  },
  {
    id: "boho-bedroom",
    name: "Bohemian Bedroom",
    type: "Bedroom",
    style: "Bohemian",
    before: "https://images.unsplash.com/photo-1600566752355-35792bedcfea?q=80&w=800",
    after: "https://images.unsplash.com/photo-1616594039964-ae9021a400a0?q=80&w=800",
  },
  {
    id: "modern-study",
    name: "Modern Study / Office",
    type: "Office",
    style: "Modern",
    before: "https://images.unsplash.com/photo-1600607687920-4e2a09cf159d?q=80&w=800",
    after: "https://images.unsplash.com/photo-1524758631624-e2822e304c36?q=80&w=800",
  },
];

export default function RoomStagerPage() {
  const { data: session, update: updateSession } = useSession();
  const router = useRouter();

  const [studioMode, setStudioMode] = useState("stage");
  const [selectedRoom, setSelectedRoom] = useState(ROOM_TYPES[0].id);
  const [selectedStyle, setSelectedStyle] = useState(STYLES[0].id);
  const [userPrompt, setUserPrompt] = useState("");
  const [originalImage, setOriginalImage] = useState("");
  const [stagedImage, setStagedImage] = useState("");
  const [addMlsBadge, setAddMlsBadge] = useState(false);

  const [sliderPosition, setSliderPosition] = useState(50);
  const isDragging = useRef(false);
  const sliderRef = useRef(null);
  const lastGenerated = useRef("");

  const [isUploading, setIsUploading] = useState(false);
  const [stagingStatus, setStagingStatus] = useState("");
  const [stagingError, setStagingError] = useState("");
  const [stagingTimer, setStagingTimer] = useState(15);

  const loadExample = (ex) => {
    setOriginalImage(ex.before);
    setStagedImage(ex.after);
    setSliderPosition(50);
    setStudioMode("stage");
    setSelectedRoom(ROOM_TYPES.find((t) => t.name === ex.type)?.id || ROOM_TYPES[0].id);
    setSelectedStyle(STYLES.find((s) => s.name === ex.style)?.id || STYLES[0].id);
    setUserPrompt("");
  };

  useEffect(() => {
    const idParam = new URLSearchParams(window.location.search).get("id");
    if (!idParam) {
      loadExample(EXAMPLES[0]);
      return;
    }
    fetch(`/api/rooms?id=${idParam}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((room) => {
        if (room) {
          setOriginalImage(room.originalImage);
          setStagedImage(room.stagedImage);
          setSelectedRoom(room.roomType);
          setSelectedStyle(room.designStyle);
          setUserPrompt(room.userPrompt || "");
          setSliderPosition(50);
        } else {
          loadExample(EXAMPLES[0]);
        }
      })
      .catch(() => loadExample(EXAMPLES[0]));
  }, []);

  const buildDefaultPrompt = (mode, roomId, styleId) => {
    const roomName = ROOM_TYPES.find((t) => t.id === roomId)?.name || "Room";
    const styleName = STYLES.find((s) => s.id === styleId)?.name || "Modern Minimal";
    if (mode === "declutter") {
      return `Remove all existing furniture, clutter, boxes, personal items, and decor from this ${roomName}, leaving a completely empty, clean, bright vacant room. Preserve original walls, windows, natural daylight, ceiling, and flooring texture accurately. Photorealistic real estate photography, MLS-ready.`;
    }
    return `Virtually stage this empty vacant space, transforming it into a photorealistic, fully furnished ${roomName} with a premium ${styleName} design. Include elegant matching furniture, wall decor, indoor plants, and warm ambient lighting. Preserve exact architectural structure, windows, and flooring. High resolution, MLS-ready staging.`;
  };

  const resetPrompt = () => {
    const p = buildDefaultPrompt(studioMode, selectedRoom, selectedStyle);
    setUserPrompt(p);
    lastGenerated.current = p;
  };

  useEffect(() => {
    const p = buildDefaultPrompt(studioMode, selectedRoom, selectedStyle);
    if (!userPrompt || userPrompt === lastGenerated.current) {
      setUserPrompt(p);
      lastGenerated.current = p;
    }
  }, [studioMode, selectedRoom, selectedStyle]);

  const updateSlider = (clientX) => {
    if (!sliderRef.current) return;
    const rect = sliderRef.current.getBoundingClientRect();
    const pct = Math.max(0, Math.min(100, ((clientX - rect.left) / rect.width) * 100));
    setSliderPosition(pct);
  };

  const handlePointerDown = (e) => {
    isDragging.current = true;
    updateSlider(e.touches ? e.touches[0].clientX : e.clientX);
  };

  const handlePointerMove = (e) => {
    if (!isDragging.current) return;
    updateSlider(e.touches ? e.touches[0].clientX : e.clientX);
  };

  useEffect(() => {
    const stop = () => { isDragging.current = false; };
    window.addEventListener("mouseup", stop);
    window.addEventListener("touchend", stop);
    window.addEventListener("touchcancel", stop);
    return () => {
      window.removeEventListener("mouseup", stop);
      window.removeEventListener("touchend", stop);
      window.removeEventListener("touchcancel", stop);
    };
  }, []);

  const handleImageUpload = async (e) => {
    const file = e.target.files?.[0];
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
          setStagedImage("");
        }
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsUploading(false);
    }
  };

  const handleStageRoom = async () => {
    if (!session?.user) return signIn("google");
    if (!originalImage) return alert("Please upload a room photo first!");
    if ((session.user.credits ?? 0) < 6) return router.push("/pricing");

    setStagingStatus("staging");
    setStagingError("");
    setStagingTimer(15);

    setTimeout(() => {
      document.getElementById("result-viewer")?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 100);

    const timer = setInterval(() => setStagingTimer((t) => (t > 1 ? t - 1 : 1)), 1000);

    try {
      const res = await fetch("/api/stage", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          roomType: selectedRoom,
          designStyle: studioMode === "declutter" ? "decluttered-empty" : selectedStyle,
          originalImage,
          userPrompt,
        }),
      });
      clearInterval(timer);

      if (res.ok) {
        const data = await res.json();
        if (data.stagedImage) {
          setStagedImage(data.stagedImage);
          setSliderPosition(50);
          setStagingStatus("success");
          window.history.pushState(null, "", `/?id=${data.roomId}`);
          if (typeof updateSession === "function") updateSession();
        }
      } else {
        setStagingStatus("error");
        setStagingError((await res.text()) || "Failed to stage room");
      }
    } catch (e) {
      clearInterval(timer);
      setStagingStatus("error");
      setStagingError(e.message);
    }
  };

  const handleDownload = async () => {
    if (!stagedImage) return;
    const fileName = `stagefast-${selectedRoom}-${studioMode === "declutter" ? "empty" : selectedStyle}.png`;
    try {
      const blob = await (await fetch(stagedImage)).blob();
      if (!addMlsBadge) {
        const url = URL.createObjectURL(blob);
        const a = Object.assign(document.createElement("a"), { href: url, download: fileName });
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
        return;
      }

      const bmp = await createImageBitmap(blob);
      const canvas = Object.assign(document.createElement("canvas"), { width: bmp.width, height: bmp.height });
      const ctx = canvas.getContext("2d");
      ctx.drawImage(bmp, 0, 0);

      const label = studioMode === "declutter" ? "Virtually Decluttered" : "Virtually Staged";
      const fs = Math.max(14, Math.round(canvas.width * 0.018));
      ctx.font = `600 ${fs}px sans-serif`;
      const padX = Math.round(fs * 0.85), padY = Math.round(fs * 0.45), m = Math.round(fs * 0.9);
      const boxW = ctx.measureText(label).width + padX * 2, boxH = fs + padY * 2;
      const boxX = canvas.width - boxW - m, boxY = canvas.height - boxH - m;

      ctx.fillStyle = "rgba(15, 23, 42, 0.72)";
      ctx.beginPath();
      ctx.roundRect(boxX, boxY, boxW, boxH, 6);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.textBaseline = "middle";
      ctx.fillText(label, boxX + padX, boxY + boxH / 2);

      canvas.toBlob((out) => {
        if (!out) return;
        const url = URL.createObjectURL(out);
        const a = Object.assign(document.createElement("a"), { href: url, download: fileName });
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
      }, "image/png");
    } catch {
      window.open(stagedImage, "_blank");
    }
  };

  return (
    <div className="w-full min-h-screen flex flex-col md:flex-row bg-slate-50 pt-16 pb-12">
      {/* LEFT (FIRST ON MOBILE): Studio Controls */}
      <div className="w-full md:w-[400px] border-b md:border-b-0 md:border-r border-slate-200 bg-white flex flex-col flex-shrink-0">
        <div className="px-5 py-4 border-b border-slate-100 space-y-3">
          <div>
            <h1 className="text-base font-bold text-slate-900 flex items-center gap-1.5 leading-none">
              <FaMagic className="text-indigo-600 text-xs" /> StageFast Studio
            </h1>
            <p className="text-[11px] text-slate-400 mt-1">Stage vacant spaces or remove old furniture in seconds</p>
          </div>

          <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => setStudioMode("stage")}
              className={`flex items-center justify-center gap-1.5 py-1.5 rounded-md text-[11px] font-bold cursor-pointer ${
                studioMode === "stage" ? "bg-white text-indigo-600 shadow-sm" : "text-slate-500"
              }`}
            >
              <FaCouch className="text-[11px]" /> <span>Virtual Staging</span>
            </button>
            <button
              type="button"
              onClick={() => setStudioMode("declutter")}
              className={`flex items-center justify-center gap-1.5 py-1.5 rounded-md text-[11px] font-bold cursor-pointer ${
                studioMode === "declutter" ? "bg-white text-indigo-600 shadow-sm" : "text-slate-500"
              }`}
            >
              <FaBroom className="text-[11px]" /> <span>Empty &amp; Declutter</span>
            </button>
          </div>
        </div>

        <div className="p-5 flex-1 space-y-5">
          <div>
            <label className="block text-[11px] font-bold text-slate-400 mb-2">1. Upload Room Photo</label>
            <div className="border-2 border-dashed border-slate-200 rounded p-4 text-center hover:border-indigo-400 bg-slate-50/50 flex flex-col items-center justify-center min-h-[140px]">
              {isUploading ? (
                <div className="flex flex-col items-center gap-2">
                  <FaSpinner className="animate-spin text-xl text-indigo-600" />
                  <span className="text-xs text-slate-500 font-semibold">Uploading...</span>
                </div>
              ) : originalImage ? (
                <div className="space-y-2 w-full">
                  <div className="w-full aspect-video rounded overflow-hidden border border-slate-200">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={originalImage} alt="Uploaded" className="w-full h-full object-cover" />
                  </div>
                  <label className="inline-block px-3 py-1 bg-slate-100 hover:bg-slate-200 rounded text-[11px] font-bold text-slate-700 cursor-pointer">
                    Change Photo
                    <input type="file" accept="image/*" className="hidden" onChange={handleImageUpload} />
                  </label>
                </div>
              ) : (
                <label className="w-full flex flex-col items-center gap-2 cursor-pointer py-4">
                  <div className="h-10 w-10 rounded bg-indigo-50 flex items-center justify-center text-indigo-600">
                    <FaUpload className="text-xs" />
                  </div>
                  <p className="text-xs font-bold text-slate-700">Tap to upload room photo</p>
                  <p className="text-[10px] text-slate-400">PNG, JPG, WEBP</p>
                  <input type="file" accept="image/*" className="hidden" onChange={handleImageUpload} />
                </label>
              )}
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-400 mb-2">2. Select Room Type</label>
            <div className="grid grid-cols-2 gap-1.5">
              {ROOM_TYPES.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setSelectedRoom(t.id)}
                  className={`flex items-center gap-2 px-3 py-2 rounded text-left border text-xs font-bold cursor-pointer ${
                    selectedRoom === t.id ? "bg-indigo-50 border-indigo-200 text-indigo-700" : "bg-white border-slate-200 text-slate-600"
                  }`}
                >
                  <span>{t.emoji}</span> <span className="truncate">{t.name}</span>
                </button>
              ))}
            </div>
          </div>

          {studioMode === "stage" && (
            <div>
              <label className="block text-[11px] font-bold text-slate-400 mb-2">3. Staging Style</label>
              <div className="grid grid-cols-2 gap-1.5">
                {STYLES.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setSelectedStyle(s.id)}
                    className={`flex flex-col items-start px-3 py-2.5 rounded text-left border text-xs cursor-pointer ${
                      selectedStyle === s.id ? "bg-indigo-50 border-indigo-200 text-indigo-700 font-bold" : "bg-white border-slate-200 text-slate-600"
                    }`}
                  >
                    <div className="flex items-center gap-1.5">
                      <span>{s.emoji}</span> <span className="font-bold truncate">{s.name}</span>
                    </div>
                    <span className="text-[9px] truncate mt-0.5 max-w-full text-slate-400">{s.desc}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          <div>
            <div className="flex justify-between items-center mb-1.5">
              <label className="block text-[11px] font-bold text-slate-400">
                {studioMode === "stage" ? "4. AI Prompt (Editable)" : "3. Declutter Prompt"}
              </label>
              <button onClick={resetPrompt} className="text-[9px] font-bold text-indigo-600 cursor-pointer" type="button">
                Reset
              </button>
            </div>
            <textarea
              value={userPrompt}
              onChange={(e) => setUserPrompt(e.target.value)}
              rows={3}
              className="w-full bg-white border border-slate-200 rounded px-3 py-2 text-xs text-slate-700 focus:outline-none focus:border-indigo-400 resize-none"
            />
          </div>
        </div>

        <div className="p-5 border-t border-slate-100 bg-white space-y-3">
          <button
            onClick={handleStageRoom}
            disabled={stagingStatus === "staging" || isUploading}
            className="w-full bg-slate-950 hover:bg-slate-800 text-white rounded-lg py-3 text-xs font-bold flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer shadow-md"
          >
            {stagingStatus === "staging" ? (
              <><FaSpinner className="animate-spin text-xs" /><span>{studioMode === "declutter" ? "Clearing…" : "Staging…"} ({stagingTimer}s)</span></>
            ) : (
              <>{studioMode === "declutter" ? <FaBroom className="text-indigo-400" /> : <FaMagic className="text-indigo-400" />}<span>{studioMode === "declutter" ? "Remove Furniture • 6 Credits" : "Stage Room with AI • 6 Credits"}</span></>
            )}
          </button>

          <div className="flex items-center justify-between text-[9px] font-semibold text-slate-400 px-1">
            <span>High-Res MLS Ready</span>
            <span className="flex items-center gap-1 font-bold text-amber-600 bg-amber-50 border border-amber-100 rounded-full px-2 py-0.5">
              <FaCoins className="text-amber-400" /> {session?.user ? `${session.user.credits ?? 0} Credits` : "10 Free Credits"}
            </span>
          </div>

          {stagingStatus === "error" && (
            <p className="text-[10px] text-red-600 bg-red-50 border border-red-100 rounded px-3 py-2 flex items-start gap-2">
              <FaExclamationTriangle className="text-red-400 flex-shrink-0 mt-0.5" /> <span>{stagingError}</span>
            </p>
          )}
        </div>
      </div>

      {/* RIGHT (BELOW CONTROLS ON MOBILE): Before/After Viewer */}
      <div id="result-viewer" className="flex-1 flex flex-col scroll-mt-16">
        <div className="px-4 sm:px-5 py-3.5 bg-white border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xs sm:text-sm font-bold text-slate-900 leading-none">Before &amp; After Staged Viewer</h2>
            <p className="text-[10px] text-slate-400 mt-1">Drag or tap anywhere on the photo to compare</p>
          </div>
          {stagedImage && (
            <div className="flex items-center gap-3">
              <button type="button" onClick={() => setAddMlsBadge(!addMlsBadge)} className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-600 cursor-pointer">
                {addMlsBadge ? <FaCheckSquare className="text-indigo-600 text-xs" /> : <FaSquare className="text-slate-300 text-xs" />}
                <span>MLS tag</span>
              </button>
              <button onClick={handleDownload} className="flex items-center gap-1.5 text-xs font-bold text-white bg-indigo-600 px-3.5 py-1.5 rounded-lg hover:bg-indigo-700 cursor-pointer shadow-sm">
                <FaDownload className="text-[10px]" /> Download HD
              </button>
            </div>
          )}
        </div>

        <div className="flex-1 p-4 sm:p-5 flex flex-col justify-center items-center max-w-4xl mx-auto w-full space-y-4">
          <div
            ref={sliderRef}
            onMouseDown={handlePointerDown}
            onMouseMove={handlePointerMove}
            onTouchStart={handlePointerDown}
            onTouchMove={handlePointerMove}
            className="relative w-full aspect-[4/3] max-h-[540px] rounded-lg overflow-hidden border border-slate-200 bg-slate-900 shadow-xl select-none touch-none cursor-ew-resize"
          >
            {stagedImage ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={stagedImage} alt="Staged" className="absolute inset-0 w-full h-full object-cover pointer-events-none" />
            ) : stagingStatus === "staging" ? (
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center p-6 bg-slate-900 text-slate-300">
                <FaSpinner className="animate-spin text-3xl text-indigo-500 mb-3" />
                <p className="text-sm font-bold text-white">{studioMode === "declutter" ? "Removing furniture..." : "Generating staged layout..."}</p>
              </div>
            ) : originalImage ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={originalImage} alt="Placeholder" className="absolute inset-0 w-full h-full object-cover pointer-events-none opacity-40 grayscale" />
            ) : null}

            {originalImage && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={originalImage}
                alt="Original"
                className="absolute inset-0 w-full h-full object-cover pointer-events-none"
                style={{ clipPath: `polygon(0 0, ${sliderPosition}% 0, ${sliderPosition}% 100%, 0 100%)` }}
              />
            )}

            <div
              className="absolute top-0 bottom-0 w-1 bg-white pointer-events-none z-10 shadow-2xl flex items-center justify-center"
              style={{ left: `${sliderPosition}%`, transform: "translateX(-50%)" }}
            >
              <div className="h-9 w-9 rounded-full bg-indigo-600 border-2 border-white shadow-lg flex items-center justify-center text-white text-[10px] gap-1">
                <FaArrowLeft /><FaArrowRight />
              </div>
            </div>

            <div className="absolute top-3 left-3 bg-slate-900/75 text-white text-[9px] font-bold px-2.5 py-1 rounded-md z-20 pointer-events-none">Before</div>
            <div className="absolute top-3 right-3 bg-indigo-600/90 text-white text-[9px] font-bold px-2.5 py-1 rounded-md z-20 pointer-events-none">
              {studioMode === "declutter" ? "After (Empty)" : "After (Staged)"}
            </div>
          </div>

          <div className="w-full bg-white border border-slate-100 rounded-lg p-4 shadow-sm">
            <h3 className="text-xs font-bold text-slate-400 mb-3">Interactive Examples Gallery</h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {EXAMPLES.map((ex) => (
                <button
                  key={ex.id}
                  type="button"
                  onClick={() => {
                    loadExample(ex);
                    document.getElementById("result-viewer")?.scrollIntoView({ behavior: "smooth", block: "start" });
                  }}
                  className="flex items-center gap-3 p-2.5 border border-slate-200/70 rounded-lg hover:border-indigo-300 text-left cursor-pointer"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={ex.after} alt={ex.name} className="h-10 w-10 rounded object-cover flex-shrink-0" />
                  <div className="min-w-0">
                    <h4 className="text-[11px] font-bold text-slate-800 truncate">{ex.name}</h4>
                    <p className="text-[9px] text-slate-400 mt-0.5">{ex.type} • {ex.style}</p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
