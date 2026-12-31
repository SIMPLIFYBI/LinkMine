"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import toast from "react-hot-toast";

async function readJson(response) {
  const raw = await response.text();
  let body = {};
  if (raw) {
    try {
      body = JSON.parse(raw);
    } catch {
      body = {};
    }
  }
  if (!response.ok) {
    throw new Error(body?.error || body?.message || raw || `Request failed (${response.status}).`);
  }
  return body;
}

async function apiSend(path, method, payload) {
  const response = await fetch(path, {
    method,
    headers: payload == null ? undefined : { "Content-Type": "application/json" },
    body: payload == null ? undefined : JSON.stringify(payload),
  });
  return readJson(response);
}

async function apiGet(path) {
  const response = await fetch(path, { cache: "no-store" });
  return readJson(response);
}

function formatPrice(resource) {
  const amount = Number(resource?.priceCents || 0) / 100;
  const currency = String(resource?.currencyCode || "AUD").toUpperCase();
  try {
    return new Intl.NumberFormat("en-AU", { style: "currency", currency }).format(amount);
  } catch {
    return `${currency} ${amount.toFixed(2)}`;
  }
}

export default function ResourceDetailActions({ resource, requiresAuth = false, hasAccess = false }) {
  const [busy, startBusy] = useTransition();
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [checkoutStarting, setCheckoutStarting] = useState(false);
  const [paymentPending, setPaymentPending] = useState(false);
  const [showAccountPrompt, setShowAccountPrompt] = useState(false);
  const checkoutStartRef = useRef(false);
  const confirmedOrderIdRef = useRef("");
  const router = useRouter();
  const searchParams = useSearchParams();
  const isHosted = resource?.resourceType === "hosted";
  const isPaid = Number(resource?.priceCents || 0) > 0;
  const busyLabel = hasAccess
    ? (isHosted ? "Preparing download..." : "Opening resource...")
    : "Updating your vault...";
  const primaryLabel = hasAccess
    ? (isHosted ? "Download file" : "Open resource")
    : isPaid
      ? `Buy for ${formatPrice(resource)}`
      : "Add to vault";

  useEffect(() => {
    const checkout = searchParams.get("checkout");
    const orderId = searchParams.get("order_id");
    if (checkout !== "success" || !orderId) return undefined;

    let cancelled = false;
    let retryTimer = null;
    let attempts = 0;

    async function confirmPayment() {
      try {
        const result = await apiGet(`/api/resources/orders/${encodeURIComponent(orderId)}`);
        if (cancelled) return;

        if (result.order?.status === "paid") {
          setPaymentPending(false);
          setSuccess("Purchase confirmed. This resource is now in your vault.");
          toast.success("Purchase confirmed. This resource is now in your vault.", { id: "resource-purchase" });
          if (confirmedOrderIdRef.current !== orderId) {
            confirmedOrderIdRef.current = orderId;
            router.refresh();
          }
          return;
        }

        setPaymentPending(true);
        attempts += 1;
        if (attempts < 6) retryTimer = window.setTimeout(confirmPayment, 2000);
      } catch (nextError) {
        if (!cancelled) {
          const message = nextError.message || "Unable to confirm your purchase yet.";
          setError(message);
          toast.error(message, { id: "resource-purchase" });
        }
      }
    }

    void confirmPayment();
    return () => {
      cancelled = true;
      if (retryTimer) window.clearTimeout(retryTimer);
    };
  }, [router, searchParams]);

  if (requiresAuth) {
    if (!showAccountPrompt) {
      return (
        <section className="relative overflow-hidden rounded-[22px] border border-sky-200/20 bg-[linear-gradient(145deg,rgba(56,189,248,0.13),rgba(15,23,42,0.4)_56%,rgba(2,6,23,0.56))] p-5 ring-1 ring-white/[0.06]">
          <div className="pointer-events-none absolute -right-12 -top-12 h-32 w-32 rounded-full border border-sky-100/15 bg-sky-300/10" aria-hidden="true" />
          <div className="relative">
            <div className="text-[10px] font-semibold uppercase tracking-[0.22em] text-sky-100/90">Ready when you are</div>
            <p className="mt-2 text-sm leading-6 text-slate-200">Open this resource to continue.</p>
            <button
              type="button"
              onClick={() => setShowAccountPrompt(true)}
              className="group mt-5 inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full border border-sky-100/55 bg-[linear-gradient(135deg,rgba(56,189,248,0.95),rgba(59,130,246,0.92))] px-5 text-sm font-semibold text-white shadow-[0_16px_34px_-18px_rgba(14,165,233,0.95)] transition hover:-translate-y-0.5 hover:brightness-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-100/70"
            >
              Open this resource
              <span className="text-base leading-none transition-transform group-hover:translate-x-0.5" aria-hidden="true">↗</span>
            </button>
          </div>
        </section>
      );
    }

    return (
      <section className="relative overflow-hidden rounded-[22px] border border-sky-200/25 bg-[linear-gradient(145deg,rgba(56,189,248,0.18),rgba(15,23,42,0.42)_48%,rgba(2,6,23,0.56))] p-5 shadow-[0_24px_54px_-38px_rgba(56,189,248,0.9)] ring-1 ring-white/10">
        <div className="pointer-events-none absolute -right-12 -top-12 h-32 w-32 rounded-full border border-sky-100/15 bg-sky-300/10" aria-hidden="true" />
        <div className="relative">
          <div className="text-[10px] font-semibold uppercase tracking-[0.22em] text-sky-100/90">Free account</div>
          <h2 className="mt-2 text-xl font-semibold leading-tight text-white">Open this resource and build your Vault.</h2>
          <p className="mt-2.5 max-w-md text-sm leading-6 text-slate-200/90">
            Creating an account is fast and free. Save resources to your Vault, return to them anytime, and keep your mining tools in one place.
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <Link href={`/login?redirect=${encodeURIComponent(`/vault/${resource.id}`)}`} className="inline-flex min-h-[48px] items-center justify-center rounded-full border border-white/25 bg-white px-5 text-sm font-semibold text-slate-950 shadow-[0_14px_28px_-16px_rgba(255,255,255,0.8)] transition hover:-translate-y-0.5 hover:bg-sky-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-100/70">
              Log in
            </Link>
            <Link href={`/signup?redirect=${encodeURIComponent(`/vault/${resource.id}`)}`} className="inline-flex min-h-[48px] items-center justify-center rounded-full border border-sky-200/45 bg-sky-400/15 px-5 text-sm font-semibold text-sky-50 transition hover:-translate-y-0.5 hover:border-sky-100/70 hover:bg-sky-400/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-100/70">
              Create free account
            </Link>
          </div>
        </div>
      </section>
    );
  }

  function handlePrimary(openDirectly = false) {
    if (checkoutStartRef.current || busy || checkoutStarting) return;
    setError("");
    setSuccess("");

    startBusy(async () => {
      try {
        if (!hasAccess && !openDirectly) {
          if (isPaid) {
            checkoutStartRef.current = true;
            setCheckoutStarting(true);
            const orderResult = await apiSend("/api/resources/orders", "POST", { resourceIds: [resource.id] });
            const orderId = orderResult.order?.id;
            if (!orderId) throw new Error("Order creation did not return an order ID.");

            const checkoutResult = await apiSend(`/api/resources/orders/${orderId}/checkout`, "POST");
            if (!checkoutResult.url) throw new Error("Stripe did not return a Checkout URL.");
            window.location.assign(checkoutResult.url);
            return;
          }

          const orderResult = await apiSend("/api/resources/orders", "POST", { resourceIds: [resource.id] });
          if (orderResult.order?.status !== "paid") throw new Error("Free resource access was not confirmed.");
          setSuccess("Added to your vault.");
          toast.success("Added to your vault.", { id: "resource-action" });
          router.refresh();
          return;
        }

        const result = await apiSend(`/api/resources/${resource.id}/access`, "POST", {
          sourceSurface: "resource_detail",
        });
        const targetUrl = result.signedUrl || result.sourceUrl;
        if (!targetUrl) throw new Error("No access URL returned.");

        if (isHosted) {
          const link = document.createElement("a");
          link.href = targetUrl;
          link.rel = "noopener noreferrer";
          link.style.display = "none";
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
          setSuccess("Download started.");
          toast.success("Download started.", { id: "resource-action" });
          return;
        }

        window.open(targetUrl, "_blank", "noopener,noreferrer");
      } catch (nextError) {
        const message = nextError.message || "Unable to open resource.";
        setError(message);
        toast.error(message, { id: "resource-action" });
      } finally {
        checkoutStartRef.current = false;
        setCheckoutStarting(false);
      }
    });
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          onClick={() => handlePrimary()}
          disabled={busy || checkoutStarting}
          className="group relative inline-flex min-h-[52px] items-center justify-center gap-2 rounded-full border border-sky-200/45 bg-[linear-gradient(135deg,rgba(56,189,248,0.95),rgba(59,130,246,0.92)_46%,rgba(14,165,233,0.95))] px-6 py-3 text-sm font-semibold tracking-[0.02em] text-white shadow-[0_16px_34px_-16px_rgba(14,165,233,0.95)] ring-1 ring-white/30 transition duration-200 hover:-translate-y-0.5 hover:border-sky-100/60 hover:brightness-105 hover:shadow-[0_20px_42px_-16px_rgba(14,165,233,1)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-200/50 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <span className="pointer-events-none absolute inset-0 rounded-full bg-[radial-gradient(circle_at_18%_12%,rgba(255,255,255,0.24),transparent_48%)]" aria-hidden="true" />
          <span className="relative">{checkoutStarting ? "Opening secure Checkout..." : busy ? busyLabel : primaryLabel}</span>
          {busy ? null : <span className="relative text-base leading-none transition-transform duration-200 group-hover:translate-x-0.5" aria-hidden="true">↗</span>}
        </button>
        {!hasAccess && !isPaid ? (
          <button
            type="button"
            onClick={() => handlePrimary(true)}
            disabled={busy || checkoutStarting}
            className="group inline-flex min-h-[52px] items-center justify-center gap-2 rounded-full border border-white/20 bg-white/[0.08] px-6 py-3 text-sm font-semibold tracking-[0.02em] text-white transition duration-200 hover:-translate-y-0.5 hover:border-sky-200/55 hover:bg-white/[0.14] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-200/50 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <span>{busy ? "Opening resource..." : "Open resource"}</span>
            {busy ? null : <span className="text-base leading-none transition-transform duration-200 group-hover:translate-x-0.5" aria-hidden="true">↗</span>}
          </button>
        ) : null}
      </div>
      {busy && hasAccess && isHosted ? <div className="text-xs text-slate-400">Your file is being prepared and should download shortly.</div> : null}
      {paymentPending ? <div className="rounded-2xl border border-amber-400/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-100">Payment received. Confirming it with the secure payment service...</div> : null}
      {error ? <div className="rounded-2xl border border-red-400/30 bg-red-500/10 px-4 py-3 text-sm text-red-100">{error}</div> : null}
      {success ? <div className="rounded-2xl border border-emerald-400/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-100">{success}</div> : null}
    </div>
  );
}
