"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";

export default function ErrorBoundary({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Money Plant route error:", error);
  }, [error]);

  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center rounded-lg border border-[#E7E5DF] bg-white px-6 py-12 text-center">
      <h2 className="text-[18px] font-semibold text-[#181A18]">
        Something went wrong
      </h2>
      <p className="mt-1.5 max-w-md text-[13.5px] text-[#737A74]">
        We hit an unexpected issue while rendering this view. Your demo data in memory is safe.
      </p>
      <Button
        onClick={reset}
        className="mt-5 bg-[#1B4332] text-white hover:bg-[#143326]"
      >
        Try again
      </Button>
    </div>
  );
}
