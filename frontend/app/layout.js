import "./globals.css";

export const metadata = { title: "SkillBridge AI", description: "Know how job-ready you are." };

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body className="antialiased">{children}</body>
    </html>
  );
}
