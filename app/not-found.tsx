import Link from 'next/link';
import { ArrowLeft, LayoutDashboard, MapPin } from 'lucide-react';

export default function NotFound() {
  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#f7f8fb] px-4 py-16">
      <div className="pointer-events-none absolute -left-24 top-10 h-64 w-64 rounded-full bg-[#e9eefb] blur-3xl" />
      <div className="pointer-events-none absolute -right-20 bottom-0 h-72 w-72 rounded-full bg-[#f7e8e8] blur-3xl" />

      <div className="relative w-full max-w-xl rounded-[28px] border border-[#e4e7ef] bg-white p-8 text-center shadow-[0_18px_50px_rgba(16,24,40,0.08)] sm:p-12">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[#111c3d] text-white shadow-lg shadow-[#111c3d]/20">
          <MapPin className="h-8 w-8" />
        </div>

        <p className="mt-6 font-display text-[13px] font-semibold uppercase tracking-[0.22em] text-[#ca4153]">
          404
        </p>
        <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight text-[#111c3d] sm:text-4xl">
          This page isn&apos;t available
        </h1>
        <p className="mx-auto mt-3 max-w-md text-[14px] leading-6 text-[#5c6478]">
          The listing may still be a draft, may have been removed, or the link
          may be incorrect. If you are the listing owner, open the portal to
          publish it or choose a public website template.
        </p>

        <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
          <Link
            href="/portal"
            className="inline-flex h-10 items-center justify-center gap-2 rounded-full bg-[#111c3d] px-6 text-sm font-semibold text-white transition-colors hover:bg-[#1b2a57]"
          >
            <LayoutDashboard className="h-4 w-4" />
            Open portal
          </Link>
          <Link
            href="/"
            className="inline-flex h-10 items-center justify-center gap-2 rounded-full border border-[#d9deea] bg-white px-6 text-sm font-semibold text-[#111c3d] transition-colors hover:border-[#b9c2d6] hover:bg-[#f7f8fb]"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to GoList.me
          </Link>
        </div>
      </div>
    </div>
  );
}
