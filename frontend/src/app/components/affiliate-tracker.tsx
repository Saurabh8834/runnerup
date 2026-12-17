"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { Suspense, useEffect } from "react";
import { captureAffiliateFromUrl } from "../../lib/affiliate";
import { captureTrafficSourceFromUrl } from "../../lib/traffic-source";

function AffiliateTrackerInner() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const searchKey = searchParams.toString();

  useEffect(() => {
    const aff = captureAffiliateFromUrl();
    captureTrafficSourceFromUrl(Boolean(aff?.code));
  }, [pathname, searchKey]);

  return null;
}

export function AffiliateTracker() {
  return (
    <Suspense fallback={null}>
      <AffiliateTrackerInner />
    </Suspense>
  );
}
