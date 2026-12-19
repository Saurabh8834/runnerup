export type DefaultEvent = {
  title: string;
  slug: string;
  description: string;
  startsAt: Date;
  endsAt: Date;
  proofClosesAt: Date;
  distances: string[];
  priceInPaise: number;
  status: "DRAFT" | "OPEN" | "CLOSED" | "COMPLETED" | "CANCELLED";
  city: string;
  medalIncluded?: boolean;
  benefits?: string[];
  featured?: boolean;
  bannerImageUrl?: string;
  medalImageUrl?: string;
  banner?: string;
  reward?: string;
  highlight?: string;
  finishers?: number;
  verifiedResults?: number;
  cities?: number;
  resultNote?: string;
  activityTypes?: string[];
  couponCode?: string;
};

export const defaultEvents: DefaultEvent[] = [
  {
    title: "Farmers Day Virtual Challenge 2026",
    slug: "farmers-day-virtual-challenge-2026",
    description:
      "Honor India's farmers with every step. Run, walk, or cycle anywhere across India between 23–30 December during National Farmers Day week, celebrate the hands that feed us, and earn your limited-edition 3D sculpted Farmers Day Finisher Medal.",
    startsAt: new Date("2026-12-23T00:00:00.000Z"),
    endsAt: new Date("2026-12-30T23:59:59.000Z"),
    proofClosesAt: new Date("2027-01-01T23:59:59.000Z"),
    distances: ["1.5 km", "3 km", "5 km", "10 km", "21 km"],
    priceInPaise: 59900, // ₹599
    couponCode: "FARMERS50",
    status: "OPEN",
    city: "Virtual (All India)",
    featured: true,
    medalIncluded: true,
    activityTypes: ["running", "walking", "cycling"],
    bannerImageUrl: "/images/farmers-day-medal-front.webp",
    medalImageUrl: "/images/farmers-day-medal-front.webp",
    banner: "Farmers Day Virtual Challenge",
    reward: "Die-Cast Solid Metal Farmers Day Finisher Medal + Custom Keychain + Fridge Magnet + Premium Podium Hoodie + Digital Bib + E-Certificate",
    highlight: "National Farmers Day Challenge · 23–30 Dec · Respect the Hands That Feed Us",
    benefits: [
      "Die-Cast Solid Metal Farmers Day Finisher Medal with Green RunnerUp™ Ribbon",
      "Dual-Sided Crest: 'Respect the Hands That Feed Us' & 'Live Long Farmers'",
      "Custom Keepsake Keychain & Collectible Fridge Magnet Included",
      "Official Digital Race Bib with Unique Runner Number",
      "Exclusive Premium Hoodie Award for Top 3 Podium Finishers",
      "100% Free Doorstep Courier Delivery Across India",
      "Works with Strava, Garmin, Apple & NRC",
      "Official Verifiable E-Certificate with Instant QR Verification",
    ],
  },
  {
    title: "Kinetic Run Virtual Challenge 2026",
    slug: "kinetic-run-virtual-challenge-2026",
    description:
      "Turn your energy into unstoppable momentum. Challenge your limits across India, conquer your distance, and claim your exclusive 3D sculpted Kinetic Finisher Medal.",
    startsAt: new Date("2026-12-10T00:00:00.000Z"),
    endsAt: new Date("2026-12-20T23:59:59.000Z"),
    proofClosesAt: new Date("2026-12-21T06:29:59.000Z"),
    distances: ["1.5 km", "3 km", "5 km", "10 km", "21 km"],
    priceInPaise: 49900, // ₹499
    status: "CLOSED",
    city: "Virtual (All India)",
    featured: true,
    medalIncluded: true,
    activityTypes: ["running", "cycling", "walking"],
    bannerImageUrl: "/images/kinetic-run-medal-front.webp?v=2",
    medalImageUrl: "/images/kinetic-run-medal-front.webp?v=2",
    banner: "Kinetic Run Virtual Challenge 2026 · 100% Slots Booked",
    reward: "Die-Cast Solid Metal Finisher Medal + Digital Race Bib + E-Certificate",
    highlight: "100% Slots Booked · Registrations Closed · 10–20 Dec 2026",
    benefits: [
      "100% Solid Metal Kinetic Finisher Medal Included",
      "Official Digital Race Bib with Unique Number",
      "Free Doorstep Delivery Across India",
      "Works with Strava, Garmin, NRC, Smartwatch",
      "Official Verifiable E-Certificate",
      "Live GPS-Verified Leaderboard Ranking",
    ],
  },
  {
    title: "National Cancer Awareness Day Virtual Challenge 2026",
    slug: "national-cancer-awareness-day-virtual-run-2026",
    description:
      "Honoring the brave fighters, celebrating the survivors, and remembering our loved ones. Run, walk, or jog pan-India to bring hope. Every step is dedicated to cancer awareness and courage.",
    startsAt: new Date("2026-11-07T00:00:00.000Z"),
    endsAt: new Date("2026-11-17T23:59:59.000Z"),
    proofClosesAt: new Date("2026-11-20T23:59:59.000Z"),
    distances: ["1.5 km", "3 km", "5 km", "10 km", "21 km"],
    priceInPaise: 49900, // ₹499
    status: "CLOSED",
    city: "Virtual (All India)",
    featured: true,
    medalIncluded: true,
    activityTypes: ["running", "cycling", "walking"],
    bannerImageUrl: "/images/cancer-awareness-medal-front-card.webp",
    medalImageUrl: "/images/cancer-awareness-medal-front.webp",
    banner: "National Cancer Awareness Day 2026 · Concluded",
    reward: "100% Solid Metal Finisher Medal + Digital Race Bib + E-Certificate",
    highlight: "National Virtual Challenge · Concluded · Limited Edition 3D Metal Medal",
    benefits: [
      "100% Solid Metal Finisher Medal Included",
      "Official Digital Race Bib with Unique Number",
      "Free Doorstep Delivery Across India",
      "Works with Strava, Garmin, NRC, Smartwatch",
      "Official Verifiable E-Certificate",
      "Live GPS-Verified Leaderboard Ranking",
    ],
  },
  {
    title: "Indian Air Force Day Virtual Challenge 2026",
    slug: "indian-air-force-day-virtual-challenge",
    description:
      "🇮🇳 Indian Air Force Day Virtual Run 2026 ✈️\n\nRun with courage, rise with pride, and salute the heroes who guard our skies. Every kilometre is a tribute to their bravery and dedication.\n\nRun for Glory. Run for India. Jai Hind! 🇮🇳",
    startsAt: new Date("2026-10-25T00:00:00.000Z"),
    endsAt: new Date("2026-10-30T23:59:59.000Z"),
    proofClosesAt: new Date("2026-11-05T23:59:59.000Z"),
    distances: ["1.5 km", "3 km", "5 km", "10 km", "21 km"],
    priceInPaise: 49900, // Rs. 499
    status: "CLOSED",
    city: "Virtual (All India)",
    featured: true,
    medalIncluded: true,
    activityTypes: ["running", "cycling", "walking"],
    bannerImageUrl: "/images/event-medal.webp",
    medalImageUrl: "/images/event-medal.webp",
    banner: "Air Force Day Virtual Challenge",
    reward: "100% Solid Metal Finisher Medal + Digital Race Bib + E-Certificate",
    highlight: "Salute the Air Warriors · Run, Walk or Ride on 25–30 Oct",
    benefits: [
      "100% Solid Metal Finisher Medal Included",
      "Official Digital Race Bib with Unique Number",
      "Free delivery across India",
      "Works with Strava, Garmin, NRC",
      "Official Verifiable E-Certificate",
      "Live GPS-Verified Leaderboard Ranking",
    ],
  },

  {
    title: "Independence Day Virtual Run 2026 🇮🇳",
    slug: "independence-day-virtual-run-2026",
    description:
      "Celebrate India's Independence Day by running from anywhere in the country. Complete your chosen distance at your own pace during the event window. Every finisher receives an official digital certificate, premium finisher medal, exclusive event T-shirt and exciting goodies.",
    startsAt: new Date("2026-08-15T00:00:00.000Z"),
    endsAt: new Date("2026-08-20T23:59:59.000Z"),
    proofClosesAt: new Date("2026-08-25T23:59:59.000Z"),
    distances: ["1.5 km", "3 km", "5 km", "10 km", "15 km", "20 km", "25 km", "30 km"],
    priceInPaise: 34900,
    status: "COMPLETED",
    city: "Virtual (All India)",
    featured: false,
    bannerImageUrl: "/events/independence-day-virtual-run-2026.webp",
    medalImageUrl: "/images/medals/independence-day-virtual-run-2026.jpg",
    banner: "Flagship run",
    reward: "Premium medal + T-shirt + certificate",
    highlight: "Flagship virtual run with official finisher medals and e-certificates.",
    benefits: [
      "Official Physical Heavy Metal Finisher Medal",
      "Instant Verifiable QR E-Certificate",
      "Official Bib with Name & Number",
      "Exclusive Runner Up Quick-Dry T-Shirt",
      "Free Express Courier Across India",
    ],
  },
  {
    title: "Monsoon Mountain Miles",
    slug: "monsoon-mountain-miles",
    description:
      "A premium virtual running challenge with GPS proof verification, e-certificate, leaderboard placement, and medal delivery.",
    startsAt: new Date("2026-07-11T00:00:00.000Z"),
    endsAt: new Date("2026-07-17T23:59:59.000Z"),
    proofClosesAt: new Date("2026-07-20T23:59:59.000Z"),
    distances: ["3 km", "5 km", "10 km", "21 km"],
    priceInPaise: 49900,
    status: "COMPLETED",
    city: "Virtual",
    featured: false,
    bannerImageUrl: "/events/monsoon-mountain-miles.webp",
    medalImageUrl: "/images/medals/monsoon-mountain-miles.jpg",
    banner: "Rain-ready challenge",
    reward: "Medal + certificate",
    highlight: "Ideal for first virtual races and running clubs.",
    benefits: [
      "GPS Verified Leaderboard",
      "Commemorative Trail Finisher Medal",
      "Digital Certificate of Achievement",
      "Free Home Delivery",
    ],
  },
  {
    title: "Himalayan Winter Sprint",
    slug: "himalayan-winter-sprint",
    description:
      "A fast winter sprint challenge with elegant certificates, QR verification, and community leaderboard.",
    startsAt: new Date("2025-12-05T00:00:00.000Z"),
    endsAt: new Date("2025-12-09T23:59:59.000Z"),
    proofClosesAt: new Date("2025-12-12T23:59:59.000Z"),
    distances: ["2 km", "5 km", "10 km"],
    priceInPaise: 39900,
    status: "COMPLETED",
    city: "Virtual",
    featured: false,
    bannerImageUrl: "/events/himalayan-winter-sprint.webp",
    medalImageUrl: "/images/medals/himalayan-winter-sprint.jpg",
    banner: "Fast festive sprint",
    reward: "Digital kit + medal",
    highlight: "Quick, beginner-friendly participation.",
    benefits: [
      "Finisher Medal with Ribbon",
      "Instant Digital Bib",
      "QR Verified Certificate",
    ],
  },
  {
    title: "Independence Endurance Run",
    slug: "independence-endurance-run",
    description:
      "A pan-India endurance event built for verified finish times, fair ranking, and medal delivery tracking.",
    startsAt: new Date("2026-08-10T00:00:00.000Z"),
    endsAt: new Date("2026-08-16T23:59:59.000Z"),
    proofClosesAt: new Date("2026-08-20T23:59:59.000Z"),
    distances: ["5 km", "10 km", "25 km"],
    priceInPaise: 64900,
    status: "COMPLETED",
    city: "Virtual",
    featured: false,
    bannerImageUrl: "/events/independence-endurance-run.webp",
    medalImageUrl: "/images/medals/independence-endurance-run.jpg",
    banner: "Flagship endurance week",
    reward: "Premium medal + T-shirt",
    highlight: "Built for runners chasing a longer verified effort.",
    benefits: [
      "Heavy Cast 3D Finisher Medal",
      "Technical Running Tee",
      "Custom E-Certificate with Split Times",
      "Tracked Postal Delivery",
    ],
  },
  {
    title: "Spring Valley Dash",
    slug: "spring-valley-dash",
    description:
      "A spring season virtual dash with city-wide participation, GPS proof checks, and finisher medals shipped nationwide.",
    startsAt: new Date("2026-03-14T00:00:00.000Z"),
    endsAt: new Date("2026-03-20T23:59:59.000Z"),
    proofClosesAt: new Date("2026-03-21T23:59:59.000Z"),
    distances: ["3 km", "5 km", "10 km"],
    priceInPaise: 44900,
    status: "COMPLETED",
    city: "Virtual",
    bannerImageUrl: "/events/spring-valley-dash.webp",
    medalImageUrl: "/images/medals/spring-valley-dash.jpg",
    banner: "Season opener",
    reward: "Medal + certificate",
    highlight: "Completed · Strong beginner turnout across 40+ cities.",
    finishers: 1842,
    verifiedResults: 1620,
    cities: 48,
    resultNote: "This event is closed. Browse the recap below or open an upcoming race to register.",
  },
  {
    title: "Holi Color Virtual Run",
    slug: "holi-color-virtual-run",
    description:
      "A festive family-friendly virtual run celebrating Holi with digital kits, fun finish photos, and verified 2 km and 5 km results.",
    startsAt: new Date("2026-03-05T00:00:00.000Z"),
    endsAt: new Date("2026-03-09T23:59:59.000Z"),
    proofClosesAt: new Date("2026-03-10T23:59:59.000Z"),
    distances: ["2 km", "5 km"],
    priceInPaise: 34900,
    status: "COMPLETED",
    city: "Virtual",
    bannerImageUrl: "/events/holi-color-virtual-run.webp",
    medalImageUrl: "/images/medals/holi-color-virtual-run.jpg",
    banner: "Festival run",
    reward: "Digital kit + medal",
    highlight: "Completed · Festival favorite for clubs and first-timers.",
    finishers: 2560,
    verifiedResults: 2314,
    cities: 62,
    resultNote: "Registration is closed. View what finishers received, then join the next open event.",
  },
  {
    title: "New Year Night Miles",
    slug: "new-year-night-miles",
    description:
      "A year-end virtual challenge for runners chasing a strong close to the season with verified times and premium finisher medals.",
    startsAt: new Date("2025-12-28T00:00:00.000Z"),
    endsAt: new Date("2026-01-02T23:59:59.000Z"),
    proofClosesAt: new Date("2026-01-03T23:59:59.000Z"),
    distances: ["5 km", "10 km", "21 km"],
    priceInPaise: 54900,
    status: "COMPLETED",
    city: "Virtual",
    bannerImageUrl: "/events/new-year-night-miles.webp",
    medalImageUrl: "/images/medals/new-year-night-miles.jpg",
  },
];
