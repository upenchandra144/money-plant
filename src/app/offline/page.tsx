import Link from "next/link";
import { WifiOff } from "lucide-react";
import { MoneyPlantLogo } from "@/components/layout/logo";
import { Button } from "@/components/ui/button";

export default function OfflinePage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#FAF9F6] px-4 py-12 text-center">
      <div className="w-full max-w-[420px] space-y-5 rounded-xl border border-[#E7E5DF] bg-white p-7 shadow-xs">
        <div className="flex justify-center">
          <MoneyPlantLogo />
        </div>
        <div className="mx-auto flex size-12 items-center justify-center rounded-full bg-[#EBF3EE] text-[#1B4332]">
          <WifiOff className="size-6" />
        </div>
        <div className="space-y-1.5">
          <h1 className="text-[20px] font-semibold tracking-tight text-[#181A18]">
            You&apos;re offline
          </h1>
          <p className="text-[13.5px] leading-relaxed text-[#737A74]">
            Money Plant does not cache private financial or portfolio data offline for security. Reconnect to the internet to continue viewing and recording transactions.
          </p>
        </div>
        <div className="flex justify-center gap-2.5 pt-1">
          <Button
            nativeButton={false}
            render={<Link href="/" />}
            className="bg-[#1B4332] text-white hover:bg-[#143326]"
          >
            Try again
          </Button>
        </div>
      </div>
    </div>
  );
}
