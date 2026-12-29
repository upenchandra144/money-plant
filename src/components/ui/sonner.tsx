"use client";

import { Toaster as Sonner, type ToasterProps } from "sonner";
import {
  CircleCheckIcon,
  InfoIcon,
  TriangleAlertIcon,
  OctagonXIcon,
  Loader2Icon,
} from "lucide-react";

const Toaster = ({ ...props }: ToasterProps) => {
  return (
    <Sonner
      theme="light"
      position="bottom-right"
      className="toaster group"
      icons={{
        success: <CircleCheckIcon className="size-4 text-[#1E6F49]" />,
        info: <InfoIcon className="size-4 text-[#2D6A4F]" />,
        warning: <TriangleAlertIcon className="size-4 text-[#9B7218]" />,
        error: <OctagonXIcon className="size-4 text-[#B53D3D]" />,
        loading: <Loader2Icon className="size-4 animate-spin text-[#1B4332]" />,
      }}
      style={
        {
          "--normal-bg": "#FFFFFF",
          "--normal-text": "#181A18",
          "--normal-border": "#E7E5DF",
          "--border-radius": "0.5rem",
        } as React.CSSProperties
      }
      {...props}
    />
  );
};

export { Toaster };
