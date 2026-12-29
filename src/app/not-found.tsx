import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="flex min-h-[55vh] flex-col items-center justify-center rounded-lg border border-[#E7E5DF] bg-white px-6 py-14 text-center">
      <p className="text-[12px] font-semibold tracking-wider text-[#2D6A4F] uppercase">
        404 · Page Not Found
      </p>
      <h1 className="mt-2 text-[22px] font-semibold text-[#181A18]">
        We couldn&apos;t find that page
      </h1>
      <p className="mt-1.5 max-w-sm text-[13.5px] text-[#737A74]">
        Return to your Money Plant dashboard to continue tracking family expenses and investments.
      </p>
      <Button
        nativeButton={false}
        render={<Link href="/" />}
        className="mt-5 bg-[#1B4332] text-white hover:bg-[#143326]"
      >
        Back to Dashboard
      </Button>
    </div>
  );
}
