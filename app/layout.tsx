import type { Metadata } from "next";
import { getDistrictName } from "@/lib/env";
import "./globals.css";

export function generateMetadata(): Metadata {
  return {
    title: `CampusDesk — ${getDistrictName()}`,
    description:
      "Education operations helpdesk for technology tickets, maintenance work orders, and campus events.",
  };
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var p=localStorage.getItem('campusdesk-theme');if(p!=='light'&&p!=='dark'&&p!=='system')p='system';var d=p==='dark'||(p==='system'&&window.matchMedia('(prefers-color-scheme: dark)').matches);var r=document.documentElement;r.dataset.theme=d?'dark':'light';r.dataset.themePreference=p;r.style.colorScheme=d?'dark':'light';}catch(e){}})();`,
          }}
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
