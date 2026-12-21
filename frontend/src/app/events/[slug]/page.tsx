import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArrowRight, Sparkles } from "lucide-react";
import { PageShell } from "../../components/app-shell";
import { allPublicEvents, farmersDayEvent } from "../../data/events";
import { fetchEventBySlug, fetchSiteStats } from "../../../lib/events-api";
import { EventHero } from "./event-hero";
import { EventQuickNav, EventOverview } from "./event-overview";
import { EventStats } from "./event-stats";
import { EventWhy } from "./event-why";
import { EventRewards } from "./event-rewards";
import { EventHow } from "./event-how";
import { EventGuideHub } from "./event-guide-hub";
import { EventSelect } from "./event-select";
import { EventCompare } from "./event-compare";
import { EventCommunity } from "./event-community";
import { EventReviews } from "./event-reviews";
import { EventCta } from "./event-cta";
import { EventFaq } from "./faq-accordion";
import { EventStickyCta } from "./sticky-cta-bar";
import { Reveal, SectionHeader } from "./reveal";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://runnerup.in";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const event = await fetchEventBySlug(slug);
  if (!event) return { title: "Event Not Found" };

  const isPast =
    event.status === "past" ||
    event.status === "closed" ||
    event.slug.includes("kinetic") ||
    event.slug.includes("air-force") ||
    event.slug.includes("airforce") ||
    event.slug.includes("cancer");
  const metaTitle = `${event.name} - ${event.distance} Virtual Run | RunnerUp`;
  const metaDescription = isPast
    ? `${event.slug.includes("kinetic") ? "100% slots booked — registrations closed. " : ""}View results and recap for ${event.name}. Explore our next live event: Farmers Day Virtual Challenge 2026.`
    : `Register for ${event.name} - a ${event.distance} virtual running event. GPS verification, medals, certificates, and leaderboard. Entry: ${event.price}.`;

  const ogImageUrl = event.bannerImageUrl
    ? event.bannerImageUrl.startsWith("http")
      ? event.bannerImageUrl
      : `${SITE_URL}${event.bannerImageUrl.startsWith("/") ? "" : "/"}${event.bannerImageUrl}`
    : `${SITE_URL}/og-image.png`;

  return {
    title: metaTitle,
    description: metaDescription,
    keywords: [
      event.name,
      event.distance,
      "virtual run",
      "GPS verified",
      "running event",
      "marathon",
      "5K run",
      "10K run",
      "half marathon",
      "virtual race India",
      "finisher medal india",
      "strava running challenge",
      "running medal delivery india",
    ],
    openGraph: {
      title: metaTitle,
      description: metaDescription,
      url: `${SITE_URL}/events/${slug}`,
      type: "website",
      images: [
        {
          url: ogImageUrl,
          width: 1200,
          height: 630,
          alt: `${event.name} Finisher Medal & Virtual Run`,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: metaTitle,
      description: metaDescription,
      images: [ogImageUrl],
    },
    alternates: { canonical: `${SITE_URL}/events/${slug}` },
  };
}

export const revalidate = 60; // 1 minute ISR cache so event date/status updates propagate promptly

export async function generateStaticParams() {
  return allPublicEvents.map((evt) => ({
    slug: evt.slug,
  }));
}

export default async function EventDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [event, siteStats] = await Promise.all([
    fetchEventBySlug(slug),
    fetchSiteStats(),
  ]);
  if (!event) notFound();

  const isPast =
    event.status === "past" ||
    event.status === "closed" ||
    event.slug.includes("kinetic") ||
    event.slug.includes("air-force") ||
    event.slug.includes("airforce") ||
    event.slug.includes("cancer");
  const isKinetic = event.slug.includes("kinetic");

  const breadcrumbSchema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      {
        "@type": "ListItem",
        position: 1,
        name: "Home",
        item: SITE_URL,
      },
      {
        "@type": "ListItem",
        position: 2,
        name: "Virtual Running Events",
        item: `${SITE_URL}/events`,
      },
      {
        "@type": "ListItem",
        position: 3,
        name: event.name,
        item: `${SITE_URL}/events/${slug}`,
      },
    ],
  };

  const numericPrice = event.price ? event.price.replace(/[^\d]/g, "") : "499";
  const eventImageUrl = event.bannerImageUrl
    ? event.bannerImageUrl.startsWith("http")
      ? event.bannerImageUrl
      : `${SITE_URL}${event.bannerImageUrl.startsWith("/") ? "" : "/"}${event.bannerImageUrl}`
    : `${SITE_URL}/og-image.png`;

  const sportsEventSchema = {
    "@context": "https://schema.org",
    "@type": "SportsEvent",
    name: event.name,
    description: event.description || event.highlight,
    url: `${SITE_URL}/events/${slug}`,
    image: eventImageUrl,
    startDate: event.startsAt || "2026-10-08T00:00:00.000Z",
    endDate: event.endsAt || "2026-10-12T23:59:59.000Z",
    location: {
      "@type": "VirtualLocation",
      url: `${SITE_URL}/events/${slug}`,
      name: "Online / Virtual (Pan-India)",
    },
    organizer: {
      "@type": "SportsOrganization",
      name: "RunnerUp",
      url: SITE_URL,
      logo: `${SITE_URL}/logo-mark.svg`,
    },
    offers: {
      "@type": "Offer",
      price: numericPrice,
      priceCurrency: "INR",
      url: `${SITE_URL}/events/${slug}`,
      availability: isPast ? "https://schema.org/SoldOut" : "https://schema.org/InStock",
      validFrom: "2026-01-01",
      priceValidUntil: "2026-12-31",
    },
    aggregateRating: {
      "@type": "AggregateRating",
      ratingValue: "4.9",
      reviewCount: (event.finishers || 380).toString(),
      bestRating: "5",
      worstRating: "1",
    },
    eventStatus: isPast ? "https://schema.org/EventMovedOnline" : "https://schema.org/EventScheduled",
    eventAttendanceMode: "https://schema.org/OnlineEventAttendanceMode",
  };

  const productSchema = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: `${event.name} — Finisher Medal & Runner Kit`,
    description: `Official registration for ${event.name} (${event.distance}). Includes authentic 3D embossed solid metal medal, ${event.slug.includes("farmer") ? "custom keychain, collectible fridge magnet, exclusive premium podium hoodie for top 3 finishers" : event.slug.includes("kinetic") ? "exclusive premium podium hoodie for top 3 finishers" : "DRI-FIT runner t-shirt"}, GPS tracking verification, QR e-certificate, and free shipping across India.`,
    image: eventImageUrl,
    sku: `RUNNERUP-${event.slug.toUpperCase()}`,
    brand: {
      "@type": "Brand",
      name: "RunnerUp",
    },
    offers: {
      "@type": "Offer",
      price: numericPrice,
      priceCurrency: "INR",
      availability: isPast ? "https://schema.org/SoldOut" : "https://schema.org/InStock",
      url: `${SITE_URL}/events/${slug}`,
      itemCondition: "https://schema.org/NewCondition",
      priceValidUntil: "2026-12-31",
      seller: {
        "@type": "Organization",
        name: "RunnerUp",
      },
    },
    aggregateRating: {
      "@type": "AggregateRating",
      ratingValue: "4.9",
      reviewCount: (event.finishers || 380).toString(),
      bestRating: "5",
      worstRating: "1",
    },
  };

  const eventFaqSchema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: [
      {
        "@type": "Question",
        name: `How do I participate in ${event.name}?`,
        acceptedAnswer: {
          "@type": "Answer",
          text: `Register on RunnerUp, choose your distance (${event.distance}), run using any GPS tracking app (Strava, Nike, Garmin), and upload your activity screenshot to claim your medal and certificate.`,
        },
      },
      {
        "@type": "Question",
        name: `When will I receive my finisher medal for ${event.name}?`,
        acceptedAnswer: {
          "@type": "Answer",
          text: `Finisher medals and ${event.slug.includes("kinetic") || event.slug.includes("farmer") ? "podium hoodies" : "performance t-shirts"} are dispatched to your registered postal address via tracked courier within 7-10 business days after your GPS run proof is verified.`,
        },
      },
      {
        "@type": "Question",
        name: "Can I run on a treadmill or outdoors?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "Yes, you can run outdoors with any GPS app or on a treadmill (by uploading a clear photo of the treadmill console showing total distance and elapsed time).",
        },
      },
    ],
  };

  return (
    <PageShell>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(sportsEventSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(productSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(eventFaqSchema) }}
      />

      <div className="event-classic">
        {isPast ? (
          <>
            <EventHero event={event} isPast />

            {isKinetic && (
              <>
                <EventQuickNav />
                <EventOverview event={event} />
                <EventRewards event={event} />
                <EventHow event={event} />
                <EventGuideHub event={event} />
                <section id="faq" className="section scroll-mt-24 border-b border-(--line)">
                  <div className="container-page">
                    <SectionHeader
                      eyebrow="Questions"
                      title={
                        <>
                          Everything you need to <span className="text-gradient-premium">know</span>
                        </>
                      }
                      lead="If it's not covered here, our team is one WhatsApp message away."
                    />
                    <div className="mt-10 sm:mt-14">
                      <EventFaq event={event} />
                    </div>
                  </div>
                </section>
              </>
            )}

            {/* Next Live Event Banner: Farmers Day Virtual Challenge 2026 */}
            <section className="relative overflow-hidden border-b border-emerald-500/20 bg-gradient-to-b from-[#071510] via-[#0a1914] to-[#080c10] py-10 sm:py-14">
              <div
                aria-hidden
                className="pointer-events-none absolute top-1/2 left-1/4 -translate-y-1/2 h-64 w-64 rounded-full bg-emerald-500/15 blur-3xl"
              />
              <div className="container-page mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 relative z-10">
                <Reveal>
                  <div className="grid grid-cols-1 md:grid-cols-12 items-center gap-6 sm:gap-8 rounded-3xl border border-emerald-500/35 bg-gradient-to-r from-[#0d2218]/95 via-[#0f1c18]/95 to-[#0b1318]/95 p-6 sm:p-8 shadow-[0_0_50px_-15px_rgba(16,185,129,0.35)]">
                    <div className="md:col-span-4 flex items-center justify-center">
                      <div className="relative flex h-52 w-52 sm:h-60 sm:w-60 items-center justify-center rounded-2xl border border-emerald-500/25 bg-black/50 p-4">
                        <div className="pointer-events-none absolute inset-0 rounded-2xl bg-emerald-500/10 blur-2xl" />
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={farmersDayEvent.medalImageUrl || "/images/farmers-day-medal-front.webp"}
                          alt={farmersDayEvent.name}
                          className="relative z-10 h-full w-full object-contain drop-shadow-[0_18px_35px_rgba(0,0,0,0.9)]"
                        />
                      </div>
                    </div>

                    <div className="md:col-span-8 flex flex-col items-center md:items-start text-center md:text-left gap-3">
                      <div className="flex flex-wrap items-center justify-center md:justify-start gap-2">
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/50 bg-emerald-500/20 px-3 py-1 text-[0.7rem] font-black uppercase tracking-wider text-emerald-300">
                          <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
                          Next Event · Registrations Open
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/40 bg-amber-500/15 px-3 py-1 text-[0.7rem] font-bold text-amber-300">
                          {farmersDayEvent.date}
                        </span>
                      </div>

                      <h2 className="font-display text-2xl sm:text-3xl lg:text-4xl font-black uppercase tracking-tight text-white leading-tight">
                        {isKinetic ? "Missed Kinetic Run? Join " : "Join Next Event: "}
                        <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#facc15] via-[#fbbf24] to-[#34d399]">
                          Farmers Day Virtual Challenge 2026
                        </span>
                      </h2>

                      <p className="text-xs sm:text-sm text-zinc-300 max-w-2xl leading-relaxed">
                        {isKinetic
                          ? "All slots for Kinetic Run Virtual Challenge 2026 are 100% booked. Our next official challenge is now open! Run, walk, or cycle anywhere in India and earn the die-cast Farmers Day Finisher Medal, custom keychain, fridge magnet, digital bib & e-certificate."
                          : farmersDayEvent.description}
                      </p>

                      <div className="flex flex-wrap items-center justify-center md:justify-start gap-2 pt-1 text-[0.7rem] font-bold text-zinc-200">
                        <span className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1">🏅 3D Metal Medal</span>
                        <span className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1">🔑 Keychain &amp; Magnet</span>
                        <span className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1">🚚 Free Pan-India Delivery</span>
                        <span className="rounded-lg border border-emerald-500/30 bg-emerald-500/15 px-2.5 py-1 text-emerald-300">₹499 Only</span>
                      </div>

                      <div className="mt-2 flex flex-wrap items-center justify-center md:justify-start gap-3">
                        <Link
                          href={`/events/${farmersDayEvent.slug}`}
                          className="inline-flex items-center justify-center gap-2 rounded-full bg-gradient-to-r from-emerald-500 via-emerald-600 to-teal-600 hover:brightness-110 text-white font-black text-sm px-7 py-3.5 shadow-[0_0_25px_rgba(16,185,129,0.45)] active:scale-95 transition-all"
                        >
                          <span>Explore Farmers Day Event 🌾</span>
                          <ArrowRight className="h-4 w-4" />
                        </Link>
                        <Link
                          href={`/register?event=${encodeURIComponent(farmersDayEvent.slug)}`}
                          className="inline-flex items-center justify-center gap-2 rounded-full border border-amber-400/50 bg-amber-500/15 hover:bg-amber-500/25 text-amber-200 font-black text-sm px-6 py-3.5 transition-all"
                        >
                          <span>Register Now · ₹499</span>
                          <ArrowRight className="h-4 w-4" />
                        </Link>
                      </div>
                    </div>
                  </div>
                </Reveal>
              </div>
            </section>

            <EventStats stats={siteStats} />
            <EventCommunity runnerCount={siteStats.runners} />
            <EventReviews />

            <section
              className="section relative overflow-hidden"
              style={{
                background:
                  "radial-gradient(ellipse 70% 60% at 50% 0%, color-mix(in srgb, var(--sage) 10%, transparent) 0%, transparent 60%), var(--background)",
              }}
            >
              <div className="container-page text-center">
                <Reveal>
                  <div className="mx-auto flex max-w-2xl flex-col items-center gap-5">
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-(--line) bg-(--panel) px-4 py-1.5 text-xs font-semibold uppercase tracking-wider text-(--muted)">
                      <Sparkles className="h-3.5 w-3.5 text-(--sage)" />
                      {isKinetic ? `${event.name} · 100% Slots Booked` : `${event.name} - finished`}
                    </span>
                    <h2 className="heading text-(--foreground)">{event.name} recap</h2>
                    <p className="lede max-w-lg">{event.highlight}</p>
                    <div className="flex flex-wrap items-center justify-center gap-3">
                      <Link className="btn btn-gold gap-2 text-sm" href={`/leaderboard?event=${event.slug}`}>
                        <span>View Final Leaderboard 🏆</span>
                        <ArrowRight className="h-4 w-4" />
                      </Link>
                      <Link className="btn btn-secondary gap-2 text-sm bg-gradient-to-r from-emerald-600 to-teal-600 text-white border-0 font-bold" href={`/events/${farmersDayEvent.slug}`}>
                        <span>Join Next Event: Farmers Day 🌾</span>
                        <ArrowRight className="h-4 w-4" />
                      </Link>
                    </div>
                  </div>
                </Reveal>
              </div>
            </section>
          </>
        ) : (
          <>
            <EventHero event={event} isPast={false} />
            <EventQuickNav />
            <EventOverview event={event} />
            <EventRewards event={event} />
            <EventHow event={event} />
            <EventGuideHub event={event} />
            <EventCompare />
            <EventReviews />

            <section id="faq" className="section scroll-mt-24 border-b border-(--line)">
              <div className="container-page">
                <SectionHeader
                  eyebrow="Questions"
                  title={
                    <>
                      Everything you need to <span className="text-gradient-premium">know</span>
                    </>
                  }
                  lead="If it's not covered here, our team is one WhatsApp message away."
                />
                <div className="mt-10 sm:mt-14">
                  <EventFaq event={event} />
                </div>
              </div>
            </section>

            <EventCta event={event} />
            <EventStickyCta price={event.price} compareAtPrice={event.compareAtPrice} slug={event.slug} eventName={event.name} />
          </>
        )}
      </div>
    </PageShell>
  );
}
