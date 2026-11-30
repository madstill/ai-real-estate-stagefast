"use client";

import { useState, useEffect, useRef } from "react";
import { useSession, signIn } from "next-auth/react";
import Link from "next/link";
import {
  FaUpload,
  FaSpinner,
  FaMagic,
  FaDownload,
  FaArrowLeft,
  FaArrowRight,
  FaCoins,
  FaExclamationTriangle,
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
    before: "
