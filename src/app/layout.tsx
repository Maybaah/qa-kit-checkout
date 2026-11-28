import type { Metadata, Viewport } from "next";
import Link from "next/link";
import Script from "next/script";
import { Geist, Geist_Mono } from "next/font/google";
import { NavLink } from "@/components/nav-link";
import { currentUser } from "@/lib/session";
import { logoutAction } from "./actions";
import "./globals.css";
import "../styles/glass.css";
import "../styles/app-glass.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin", "cyrillic"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin", "cyrillic"] });

export const metadata: Metadata = {
  title: { default: "QA Kit Checkout", template: "%s · QA Kit Checkout" },
  description: "Check out test devices and test accounts to LQA testers, with limits, due dates and a full history.",
  icons: {
    icon: [
      { url: "/favicon-glass-32.png", sizes: "32x32", type: "image/png" },
      { url: "/favicon-glass-64.png", sizes: "64x64", type: "image/png" },
    ],
  },
};

export const viewport: Viewport = { themeColor: "#05060a" };

const REPO = "https://github.com/Maybaah/qa-kit-checkout";

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const user = await currentUser();

  return (
    <html lang="en" className={`glass ${geistSans.variable} ${geistMono.variable}`} suppressHydrationWarning>
      <body>
        <Script src="/assets/glass.js" strategy="afterInteractive" />
        <nav className="site-nav">
          <div className="container">
            <Link href={user ? "/kit" : "/login"} className="wordmark">
              qa-kit<span className="tld">.checkout</span>
            </Link>
            <div className="nav-links">
              {user ? (
                <>
                  <NavLink href="/kit">Kit</NavLink>
                  <NavLink href="/checkouts">{user.role === "admin" ? "Checkouts" : "My checkouts"}</NavLink>
                  {user.role === "admin" ? <NavLink href="/testers">Testers</NavLink> : null}
                  <span className="who">
                    {user.firstName} · {user.role}
                  </span>
                  <form action={logoutAction}>
                    <button type="submit">Sign out</button>
                  </form>
                </>
              ) : (
                <>
                  <NavLink href="/login">Sign in</NavLink>
                  <NavLink href="/register">Register</NavLink>
                </>
              )}
            </div>
          </div>
        </nav>
        <main>{children}</main>
        <footer className="site-footer">
          <div className="container">
            <span>QA Kit Checkout · devices and test accounts for LQA teams</span>
            <a href={REPO}>source</a>
          </div>
        </footer>
      </body>
    </html>
  );
}
