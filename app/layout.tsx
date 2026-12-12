import type { Metadata, Viewport } from "next";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import { Navbar } from "@/components/navbar";
import { Analytics } from "@vercel/analytics/next";
import { releaseManifest } from "@/content/release-manifest";
import "./globals.css";
import "./platform.css";

const structuredData = [
  {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: "ROSClaw",
    applicationCategory: "DeveloperApplication",
    operatingSystem: "Linux, macOS, Windows WSL",
    softwareVersion: releaseManifest.stable.version,
    releaseNotes: "https://www.rosclaw.io/status",
    downloadUrl: "https://www.rosclaw.io/get",
    installUrl: "https://www.rosclaw.io/start",
    license: "https://github.com/ros-claw/rosclaw/blob/main/LICENSE",
    description: "Open-source infrastructure for connecting agents to robots, verifying actions and learning from physical data.",
    url: "https://www.rosclaw.io/",
    codeRepository: releaseManifest.repository,
    offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
  },
  { "@context": "https://schema.org", "@type": "Organization", name: "ROSClaw", url: "https://www.rosclaw.io/", sameAs: ["https://github.com/ros-claw"] },
  { "@context": "https://schema.org", "@type": "WebSite", name: "ROSClaw", url: "https://www.rosclaw.io/" },
];

export const metadata: Metadata = {
  metadataBase: new URL("https://www.rosclaw.io"),
  title: "ROSClaw | Physical AI Infrastructure",
  description:
    "Open-source infrastructure for connecting agents to robots, verifying actions and learning from physical data.",
  keywords: [
    "ROSClaw",
    "Physical AI",
    "Embodied AI",
    "Embodied Agent",
    "Robot Runtime",
    "Robot Safety",
    "MCP Robotics",
    "Model Context Protocol",
    "VLA",
    "Vision Language Action",
    "VLN",
    "Digital Twin",
    "Physical Memory",
    "Robot Data Flywheel",
    "Self-Evolving Skills",
    "e-URDF",
    "ROS 2",
    "ROS2",
    "MuJoCo",
    "OpenClaw",
    "Unitree Robotics",
    "Unitree G1",
    "Unitree Go2",
    "UR5",
    "UR10",
    "Universal Robots",
    "Franka Emika",
    "Dexterous Manipulation",
    "Robot Learning",
    "Sim-to-Real",
  ],
  authors: [{ name: "ROSClaw Team" }],
  creator: "ROSClaw",
  publisher: "ROSClaw",
  verification: { google: process.env.GOOGLE_SITE_VERIFICATION || undefined },
  robots: "index, follow",
  openGraph: {
    title: "ROSClaw | Physical AI Infrastructure",
    description:
      "Open-source infrastructure for connecting agents to robots, verifying actions and learning from physical data.",
    type: "website",
    locale: "en_US",
    siteName: "ROSClaw",
  },
  twitter: {
    card: "summary_large_image",
    title: "ROSClaw | Physical AI Infrastructure",
    description:
      "Open-source infrastructure for connecting agents to robots, verifying actions and learning from physical data.",
    creator: "@rosclaw",
  },
};

export const viewport: Viewport = {
  themeColor: "#050607",
  colorScheme: "dark",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body
        className={`${GeistSans.variable} ${GeistMono.variable} font-sans antialiased bg-background text-foreground`}
      >
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
        />
        <a href="#main-content" className="skip-link">Skip to main content</a>
        <Navbar />
        <div id="main-content" tabIndex={-1}>{children}</div>
        <Analytics />
      </body>
    </html>
  );
}
