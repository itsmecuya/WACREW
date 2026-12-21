"use client";

import { type FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { Button, Icone, Input } from "@/app/components/ui";

function safeNextPath(raw: string | null): string {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//")) return "/";
  return raw;
}

export function LanPairForm({ nextPath }: { nextPath: string | null }) {
  const router = useRouter();
  const [pin, setPin] = useState("");
  const [deviceName, setDeviceName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const cleanPin = pin.replace(/\D+/g, "");
    if (cleanPin.length !== 6) {
      setError("Masukkan PIN pairing 6 digit yang tampil di perangkat utama.");
      return;
    }

    setBusy(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await fetch("/api/lan/pair", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          pin: cleanPin,
          deviceName: deviceName.trim() || "Perangkat LAN",
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        device?: { name?: string };
      };
      if (!res.ok) {
        setError(data.error || "Gagal menautkan perangkat. Periksa kembali PIN Anda.");
        return;
      }
      setSuccess(`Perangkat "${data.device?.name || "Perangkat LAN"}" berhasil ditautkan.`);
      router.replace(safeNextPath(nextPath));
      router.refresh();
    } catch {
      setError("Tidak dapat menghubungi server WA-CREW. Pastikan WiFi masih terhubung.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <label htmlFor="lan-pin" className="mb-1.5 block text-[12.5px] font-medium text-fg">
          PIN Pairing 6 Digit
        </label>
        <Input
          id="lan-pin"
          inputMode="numeric"
          autoComplete="one-time-code"
          placeholder="000000"
          maxLength={6}
          value={pin}
          onChange={(e) => setPin(e.target.value.replace(/\D+/g, "").slice(0, 6))}
          className="text-center font-mono text-[20px] tracking-[0.28em] placeholder:tracking-[0.28em] placeholder:text-fg-faint"
          required
        />
        <p className="mt-2.5 text-[12px] leading-relaxed text-fg-faint">
          Buka WA-CREW di ponsel utama → <strong>Pengaturan → Android &amp; LAN → Buat PIN Pairing</strong>.
        </p>
      </div>

      <div>
        <label htmlFor="lan-device-name" className="mb-1.5 block text-[12.5px] font-medium text-fg">
          Nama Perangkat Ini
        </label>
        <Input
          id="lan-device-name"
          placeholder="Mis. Laptop Admin atau Tablet Kasir"
          maxLength={64}
          value={deviceName}
          onChange={(e) => setDeviceName(e.target.value)}
        />
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-[10px] border border-danger-line bg-danger-soft px-3 py-2.5 text-[12.5px] text-danger"
        >
          <Icone nome="alert" tamanho={15} className="mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div
          role="status"
          className="flex items-start gap-2 rounded-[10px] border border-ok-line bg-ok-soft px-3 py-2.5 text-[12.5px] text-ok"
        >
          <Icone nome="check" tamanho={15} className="mt-0.5 shrink-0" />
          <span>{success}</span>
        </div>
      )}

      <Button type="submit" variant="primary" size="md" loading={busy} className="w-full justify-center">
        <Icone nome="shield" tamanho={15} />
        Tautkan Perangkat
      </Button>
    </form>
  );
}
