import Link from "next/link";
import { MoneyPlantLogo } from "@/components/layout/logo";

interface AuthShellProps {
  title: string;
  description: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}

export function AuthShell({
  title,
  description,
  children,
  footer,
}: AuthShellProps) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#FAF9F6] px-4 py-10">
      <div className="w-full max-w-[420px] space-y-6">
        <div className="flex flex-col items-center text-center">
          <Link href="/" className="mb-5 focus:outline-none">
            <MoneyPlantLogo />
          </Link>
          <h1 className="text-[22px] font-semibold tracking-tight text-[#181A18]">
            {title}
          </h1>
          <p className="mt-1.5 text-[13.5px] leading-relaxed text-[#737A74]">
            {description}
          </p>
        </div>

        <div className="rounded-xl border border-[#E7E5DF] bg-white p-6 shadow-[0_1px_2px_rgba(17,22,17,0.03)]">
          {children}
        </div>

        {footer && (
          <div className="text-center text-[13px] text-[#737A74]">{footer}</div>
        )}
      </div>
    </div>
  );
}
