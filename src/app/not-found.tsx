import Link from "next/link";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-950 px-6 text-center text-slate-100">
      <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-600 text-3xl font-black text-white shadow-lg shadow-indigo-500/30">
        L
      </div>
      <h1 className="mt-8 bg-gradient-to-r from-indigo-400 to-violet-400 bg-clip-text text-7xl font-black text-transparent">
        404
      </h1>
      <p className="mt-4 max-w-md text-lg text-slate-400">
        This page wandered off the syllabus. The course you are looking for may have been moved or
        unpublished.
      </p>
      <Link
        href="/"
        className="mt-8 rounded-xl bg-indigo-600 px-6 py-3 font-semibold text-white transition hover:bg-indigo-500"
      >
        Back to the marketplace
      </Link>
    </div>
  );
}
