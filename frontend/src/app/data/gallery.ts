export type GalleryCategory =
  | "All"
  | "Trail Run"
  | "Marathon"
  | "Training"
  | "Community"
  | "Nature"
  | "Awards";

export type GalleryItem = {
  id: string;
  title: string;
  event: string;
  location: string;
  date: string;
  category: Exclude<GalleryCategory, "All">;
  image: string;
  featured?: boolean;
  submittedBy?: string | null;
  isVerifiedFinisher?: boolean;
};

/** Premium SVG illustrations kept as fallback references */
export const galleryImagePool = [
  "/images/runners-hub/iaf-top3-finisher.webp",
  "/images/runners-hub/kinetic-run-10km-coach-surinder.webp",
  "/images/runners-hub/cancer-awareness-medal-closeup.webp",
  "/images/runners-hub/iaf-day-finisher-medal.webp",
  "/images/runners-hub/kinetic-run-medal-unboxing.webp",
  "/images/runners-hub/cancer-awareness-10km-medal.webp",
  "/images/runners-hub/kinetic-medal-collection.webp",
] as const;

export const galleryCategories: GalleryCategory[] = [
  "All",
  "Awards",
  "Marathon",
  "Community",
  "Trail Run",
  "Training",
  "Nature",
];

/** Curated real runner & medal photos featured on Runners Hub */
export const galleryItems: GalleryItem[] = [
  {
    id: "rh-1",
    title: "Top 3 Finisher — IAF Day Medal",
    event: "Indian Air Force Day Virtual Challenge",
    location: "India",
    date: "Nov 2026",
    category: "Awards",
    image: "/images/runners-hub/iaf-top3-finisher.webp?v=2",
    featured: true,
    submittedBy: "RunnerUp Finisher",
    isVerifiedFinisher: true,
  },
  {
    id: "rh-2",
    title: "10 km Finisher — Coach Surinder",
    event: "Kinetic Run Virtual Challenge 2026",
    location: "India",
    date: "Dec 2026",
    category: "Marathon",
    image: "/images/runners-hub/kinetic-run-10km-coach-surinder.webp?v=2",
    featured: true,
    submittedBy: "coach_surinder",
    isVerifiedFinisher: true,
  },
  {
    id: "rh-3",
    title: "Every Step Brings Hope",
    event: "Cancer Awareness Day Challenge 2026",
    location: "India",
    date: "Nov 2026",
    category: "Awards",
    image: "/images/runners-hub/cancer-awareness-medal-closeup.webp?v=2",
    featured: true,
    submittedBy: "iam_nithinnair",
    isVerifiedFinisher: true,
  },
  {
    id: "rh-4",
    title: "Indian Air Force Day 2026 Medal",
    event: "Indian Air Force Day Virtual Challenge",
    location: "India",
    date: "Nov 2026",
    category: "Awards",
    image: "/images/runners-hub/iaf-day-finisher-medal.webp?v=2",
    featured: true,
    submittedBy: "runnerup.in",
    isVerifiedFinisher: true,
  },
  {
    id: "rh-5",
    title: "Kinetic Run Medal Delivered",
    event: "Kinetic Run Virtual Challenge 2026",
    location: "India",
    date: "Dec 2026",
    category: "Awards",
    image: "/images/runners-hub/kinetic-run-medal-unboxing.webp?v=2",
    submittedBy: "RunnerUp Finisher",
    isVerifiedFinisher: true,
  },
  {
    id: "rh-6",
    title: "10 km Cancer Awareness Finisher",
    event: "Cancer Awareness Day Challenge 2026",
    location: "India",
    date: "Nov 2026",
    category: "Awards",
    image: "/images/runners-hub/cancer-awareness-10km-medal.webp?v=2",
    submittedBy: "jeets_art_academy",
    isVerifiedFinisher: true,
  },
  {
    id: "rh-7",
    title: "Adding Two More to the Wall",
    event: "Kinetic Run Virtual Challenge 2026",
    location: "India",
    date: "Dec 2026",
    category: "Community",
    image: "/images/runners-hub/kinetic-medal-collection.webp?v=2",
    submittedBy: "ashragas_ragas",
    isVerifiedFinisher: true,
  },
];

export const galleryStats = [
  { label: "Photos Shared", value: galleryItems.length },
  {
    label: "Verified Finishers",
    value: galleryItems.filter((item) => item.isVerifiedFinisher).length,
  },
  {
    label: "Events Featured",
    value: new Set(galleryItems.map((item) => item.event)).size,
  },
  {
    label: "Categories",
    value: new Set(galleryItems.map((item) => item.category)).size,
  },
];
