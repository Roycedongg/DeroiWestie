"use client";
import { useState, use } from "react";
export default function Confirm({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [status, set] = useState("");
  return (
    <main className="min-h-screen bg-[#f4f7f2] px-6 py-32 text-center text-[#173d2b]">
      <h1 className="text-2xl font-semibold">DeRoi Grooming</h1>
      <p className="my-4" role="status">
        {status || "Please confirm you received your pickup reminder."}
      </p>
      {!status && (
        <button
          className="rounded-full bg-[#173d2b] px-8 py-4 text-white"
          onClick={async () => {
            set("…");
            try {
              const r = await fetch("/api/grooming/notifications", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ action: "confirm", group: id }),
              });
              if (!r.ok) throw Error();
              set("Thank you. Your pickup reminder is confirmed.");
            } catch {
              set("Unable to confirm. Please contact DeRoi.");
            }
          }}
        >
          Confirm · 确认收到
        </button>
      )}
    </main>
  );
}
