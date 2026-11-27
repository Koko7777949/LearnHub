"use client";

import React, { useState } from "react";
import { useI18n, trCategory, trLevel } from "@/lib/i18n";
import { useApp } from "@/store/app";
import { useApi, apiPatch } from "@/hooks/use-api";
import { DashboardShell } from "@/components/platform/app-shell";
import { CourseCover, EmptyState, LevelBadge, Rating, StatCard, StatusBadge } from "@/components/platform/ui-bits";
import { CouponManager } from "@/components/platform/coupon-manager";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { toast } from "sonner";
import { BookOpen, Eye, EyeOff, LineChart, Loader2, Pencil, Plus, Star, Trash2, Users, Wallet, LayoutDashboard } from "lucide-react";
import type { CourseWithInstructor } from "@/lib/types";
import type { LedgerSummary } from "@/lib/types";
import { fmtMoney, fmtMoneyShort, fmtMonth, fmtNumber } from "@/lib/format";

const CATEGORIES = ["Development", "Business", "Design", "Data Science", "Marketing", "IT & Software"];
const LEVELS = ["BEGINNER", "INTERMEDIATE", "ADVANCED"];

export function InstructorDashboard() {
  const { t, lang } = useI18n();
  const { user, openCourse, setView, setLedgerTab } = useApp();

  const { data: coursesData, loading: coursesLoading, refetch: refetchCourses } = useApi<{ courses: CourseWithInstructor[] }>(
    user ? `/api/courses?instructorId=${user.id}&sort=popular` : null,
  );
  const { data: ledgerData, loading: ledgerLoading } = useApi<{ summary: LedgerSummary }>(
    user ? `/api/ledger?instructorId=${user.id}` : null,
  );

  const courses = coursesData?.courses || [];
  const summary = ledgerData?.summary;

  // course management state
  const [editTarget, setEditTarget] = useState<CourseWithInstructor | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editSubtitle, setEditSubtitle] = useState("");
  const [editPrice, setEditPrice] = useState("");
  const [editLevel, setEditLevel] = useState("BEGINNER");
  const [editCategory, setEditCategory] = useState("Development");
  const [editSaving, setEditSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<CourseWithInstructor | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [busyRow, setBusyRow] = useState<string | null>(null);

  function openEdit(c: CourseWithInstructor) {
    setEditTarget(c);
    setEditTitle(c.title);
    setEditSubtitle(c.subtitle);
    setEditPrice(String(Math.round(c.price * 100) / 100));
    setEditLevel(c.level);
    setEditCategory(c.category);
  }

  async function saveEdit() {
    if (!editTarget || !user) return;
    setEditSaving(true);
    const { ok, data } = await apiPatch<{ course?: CourseWithInstructor; error?: string }>(
      `/api/instructor/courses/${editTarget.id}`,
      {
        userId: user.id,
        title: editTitle,
        subtitle: editSubtitle,
        price: Number(editPrice),
        level: editLevel,
        category: editCategory,
      },
    );
    setEditSaving(false);
    if (ok && data?.course) {
      toast.success(t("courseUpdated"));
      setEditTarget(null);
      refetchCourses();
    } else {
      toast.error(data?.error === "INVALID_PRICE" ? t("priceLabel") : t("error"));
    }
  }

  async function togglePublish(c: CourseWithInstructor) {
    if (!user) return;
    setBusyRow(c.id);
    const next = c.status === "PUBLISHED" ? "DRAFT" : "PUBLISHED";
    const { ok, data } = await apiPatch<{ course?: CourseWithInstructor; error?: string }>(
      `/api/instructor/courses/${c.id}`,
      { userId: user.id, status: next },
    );
    setBusyRow(null);
    if (ok && data?.course) {
      toast.success(t("courseUpdated"));
      refetchCourses();
    } else {
      toast.error(t("error"));
    }
  }

  async function confirmDelete() {
    if (!deleteTarget || !user) return;
    setDeleting(true);
    const res = await fetch(`/api/instructor/courses/${deleteTarget.id}?userId=${user.id}`, {
      method: "DELETE",
    });
    let body: { error?: string } | null = null;
    try {
      body = await res.json();
    } catch {
      /* no body */
    }
    setDeleting(false);
    if (res.ok) {
      toast.success(t("courseDeleted"));
      setDeleteTarget(null);
      refetchCourses();
    } else if (body?.error === "HAS_ENROLLMENTS") {
      toast.error(t("cannotDeleteEnrolled"));
      setDeleteTarget(null);
    } else {
      toast.error(t("error"));
    }
  }

  const netByCourse = new Map((summary?.byCourse || []).map((c) => [c.courseId, c]));
  const totalStudents = courses.reduce((s, c) => s + c.studentsCount, 0);
  const avgRating = courses.length ? courses.reduce((s, c) => s + c.rating, 0) / courses.length : 0;

  const chartData = (summary?.monthly || []).map((m) => ({
    name: fmtMonth(m.month, lang),
    net: m.net,
  }));

  if (!user) return null;

  return (
    <DashboardShell
      title={t("instructorTitle")}
      subtitle={t("instructorSubtitle")}
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            className="gap-1.5"
            onClick={() => setView("studio")}
          >
            <Plus className="h-4 w-4" />
            {t("createCourse")}
          </Button>
          <Button
            className="gap-1.5 bg-indigo-600 hover:bg-indigo-700"
            onClick={() => {
              setLedgerTab("overview");
              setView("ledger");
            }}
          >
            <LineChart className="h-4 w-4" />
            {t("openLedger")}
          </Button>
        </div>
      }
    >
      {/* stats */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard label={t("statTotalStudents")} value={fmtNumber(totalStudents)} icon={Users} tone="info" />
        <StatCard
          label={t("statTotalRevenue")}
          value={ledgerLoading ? "…" : fmtMoney(summary?.lifetimeNet || 0)}
          icon={Wallet}
          tone="positive"
          sub={`${t("statAvailable")}: ${fmtMoney(summary?.availableBalance || 0)}`}
        />
        <StatCard label={t("statAvgRating")} value={avgRating.toFixed(1)} icon={Star} tone="warning" />
        <StatCard label={t("statCourses")} value={courses.length} icon={BookOpen} />
      </div>

      {/* earnings chart + breakdown */}
      <div className="mt-6 grid grid-cols-1 gap-4 xl:grid-cols-[1fr_360px]">
        <div className="rounded-2xl border bg-white p-4 shadow-sm sm:p-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900">{t("revenueTrend")}</h3>
              <p className="text-xs text-muted-foreground">{t("revenueTrendHint")}</p>
            </div>
            <Button
              variant="ghost"
              size="sm"
              className="gap-1 text-xs text-indigo-600"
              onClick={() => {
                setLedgerTab("transactions");
                setView("ledger");
              }}
            >
              {t("viewAll")} →
            </Button>
          </div>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="instNet" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#6366f1" stopOpacity={0.28} />
                    <stop offset="100%" stopColor="#6366f1" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#64748b" }} axisLine={false} tickLine={false} />
                <YAxis
                  tick={{ fontSize: 11, fill: "#64748b" }}
                  axisLine={false}
                  tickLine={false}
                  width={48}
                  tickFormatter={(v: number) => fmtMoneyShort(v)}
                />
                <Tooltip
                  formatter={(v: number | string) => [fmtMoney(Number(v)), t("colNet")]}
                  contentStyle={{ borderRadius: 12, border: "1px solid #e2e8f0", fontSize: 12 }}
                />
                <Area type="monotone" dataKey="net" stroke="#6366f1" strokeWidth={2.5} fill="url(#instNet)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border bg-white p-4 shadow-sm sm:p-5">
          <h3 className="mb-4 text-sm font-bold text-slate-900">{t("revenueSplit")}</h3>
          <div className="space-y-4">
            <div>
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-slate-600">{t("splitYou")}</span>
                <span className="font-bold tabular-nums text-indigo-600">{fmtMoney(summary?.lifetimeNet || 0)}</span>
              </div>
              <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-slate-100">
                <div className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-violet-500" style={{ width: "70%" }} />
              </div>
            </div>
            <div>
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-slate-600">{t("splitPlatform")}</span>
                <span className="font-bold tabular-nums text-slate-500">{fmtMoney(summary?.platformFees || 0)}</span>
              </div>
              <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-slate-100">
                <div className="h-full rounded-full bg-slate-300" style={{ width: "30%" }} />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2 border-t pt-4 text-center">
              <div>
                <p className="text-lg font-bold tabular-nums text-slate-900">{fmtNumber(summary?.salesCount || 0)}</p>
                <p className="text-[10px] text-muted-foreground">{t("statSaleCount")}</p>
              </div>
              <div>
                <p className="text-lg font-bold tabular-nums text-red-600">{fmtMoney(summary?.totalRefunds || 0)}</p>
                <p className="text-[10px] text-muted-foreground">{t("statRefunds")}</p>
              </div>
              <div>
                <p className="text-lg font-bold tabular-nums text-emerald-600">{fmtMoney(summary?.availableBalance || 0)}</p>
                <p className="text-[10px] text-muted-foreground">{t("statAvailable")}</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* my courses */}
      <section className="mt-6" aria-label={t("myCourses")}>
        <h2 className="mb-3 text-base font-bold text-slate-900">{t("myCourses")}</h2>
        <div className="overflow-hidden rounded-2xl border bg-white shadow-sm">
          {coursesLoading ? (
            <div className="space-y-3 p-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-12" />
              ))}
            </div>
          ) : courses.length === 0 ? (
            <div className="p-10">
              <EmptyState icon={LayoutDashboard} title={t("noCoursesYet")} />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("colCourse")}</TableHead>
                    <TableHead className="hidden sm:table-cell">{t("colLevel")}</TableHead>
                    <TableHead className="hidden md:table-cell">{t("colCategory")}</TableHead>
                    <TableHead className="text-right">{t("colStudents")}</TableHead>
                    <TableHead className="hidden text-right sm:table-cell">{t("colRating")}</TableHead>
                    <TableHead className="text-right">{t("colRevenue")}</TableHead>
                    <TableHead className="hidden text-right lg:table-cell">{t("colPrice")}</TableHead>
                    <TableHead className="hidden text-right lg:table-cell">{t("colStatus")}</TableHead>
                    <TableHead className="text-right">{t("colActions")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {courses.map((c) => {
                    const bc = netByCourse.get(c.id);
                    return (
                      <TableRow key={c.id} className="cursor-pointer" onClick={() => openCourse(c.id)}>
                        <TableCell className="max-w-[320px]">
                          <div className="flex items-center gap-3">
                            <CourseCover gradient={c.coverGradient} category="" className="hidden h-10 w-14 shrink-0 rounded-lg sm:block" iconSize={18} />
                            <div className="min-w-0">
                              <p className="line-clamp-1 text-sm font-semibold text-slate-900">{c.title}</p>
                              <p className="mt-0.5 sm:hidden">{trLevel(c.level, lang)}</p>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="hidden sm:table-cell">
                          <LevelBadge level={c.level} />
                        </TableCell>
                        <TableCell className="hidden text-xs text-muted-foreground md:table-cell">{trCategory(c.category, lang)}</TableCell>
                        <TableCell className="text-right text-sm tabular-nums text-slate-700">
                          {fmtNumber(c.studentsCount)}
                        </TableCell>
                        <TableCell className="hidden text-right sm:table-cell">
                          <Rating value={c.rating} />
                        </TableCell>
                        <TableCell className="text-right text-sm font-bold tabular-nums text-emerald-700">
                          {fmtMoney(bc?.net || 0)}
                        </TableCell>
                        <TableCell className="hidden text-right text-sm tabular-nums text-slate-600 lg:table-cell">
                          ${c.price.toFixed(2)}
                        </TableCell>
                        <TableCell className="hidden text-right lg:table-cell">
                          <StatusBadge status={c.status} />
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="inline-flex items-center gap-1">
                            <Button
                              size="icon"
                              variant="ghost"
                              className="h-8 w-8 text-slate-500 hover:text-indigo-700"
                              aria-label={t("editCourse")}
                              title={t("editCourse")}
                              disabled={busyRow === c.id}
                              onClick={(e) => {
                                e.stopPropagation();
                                openEdit(c);
                              }}
                            >
                              <Pencil className="h-4 w-4" />
                            </Button>
                            <Button
                              size="icon"
                              variant="ghost"
                              className="h-8 w-8 text-slate-500 hover:text-amber-600"
                              aria-label={c.status === "PUBLISHED" ? t("unpublish") : t("publish")}
                              title={c.status === "PUBLISHED" ? t("unpublish") : t("publish")}
                              disabled={busyRow === c.id}
                              onClick={(e) => {
                                e.stopPropagation();
                                togglePublish(c);
                              }}
                            >
                              {busyRow === c.id ? (
                                <Loader2 className="h-4 w-4 animate-spin" />
                              ) : c.status === "PUBLISHED" ? (
                                <EyeOff className="h-4 w-4" />
                              ) : (
                                <Eye className="h-4 w-4" />
                              )}
                            </Button>
                            <Button
                              size="icon"
                              variant="ghost"
                              className="h-8 w-8 text-slate-500 hover:text-red-600"
                              aria-label={t("deleteCourse")}
                              title={t("deleteCourse")}
                              disabled={busyRow === c.id}
                              onClick={(e) => {
                                e.stopPropagation();
                                setDeleteTarget(c);
                              }}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </div>
      </section>

      {/* my coupons */}
      <section className="mt-6 rounded-2xl border bg-white p-4 shadow-sm sm:p-5" aria-label={t("couponsTitle")}>
        <CouponManager role="INSTRUCTOR" />
      </section>

      {/* edit course dialog */}
      <Dialog open={!!editTarget} onOpenChange={(o) => !o && setEditTarget(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{t("editCourse")}</DialogTitle>
            <DialogDescription className="line-clamp-1">{editTarget?.title}</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid gap-1.5">
              <Label htmlFor="ec-title">{t("colCourse")}</Label>
              <Input id="ec-title" value={editTitle} onChange={(e) => setEditTitle(e.target.value)} maxLength={200} />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="ec-sub">{t("fieldSubtitle")}</Label>
              <Input id="ec-sub" value={editSubtitle} onChange={(e) => setEditSubtitle(e.target.value)} maxLength={300} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-1.5">
                <Label htmlFor="ec-price">{t("priceLabel")}</Label>
                <Input
                  id="ec-price"
                  type="number"
                  min="0"
                  max="999"
                  step="0.01"
                  value={editPrice}
                  onChange={(e) => setEditPrice(e.target.value)}
                />
              </div>
              <div className="grid gap-1.5">
                <Label>{t("colLevel")}</Label>
                <Select value={editLevel} onValueChange={setEditLevel}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {LEVELS.map((l) => (
                      <SelectItem key={l} value={l}>
                        {trLevel(l, lang)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid gap-1.5">
              <Label>{t("colCategory")}</Label>
              <Select value={editCategory} onValueChange={setEditCategory}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CATEGORIES.map((cat) => (
                    <SelectItem key={cat} value={cat}>
                      {trCategory(cat, lang)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setEditTarget(null)}>
                {t("cancel")}
              </Button>
              <Button className="bg-indigo-600 hover:bg-indigo-700" onClick={saveEdit} disabled={editSaving || !editTitle.trim()}>
                {editSaving ? "…" : t("saveChanges")}
              </Button>
            </DialogFooter>
          </div>
        </DialogContent>
      </Dialog>

      {/* delete confirm dialog */}
      <Dialog open={!!deleteTarget} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{t("deleteCourse")}</DialogTitle>
            <DialogDescription>
              {t("confirmDeleteCourse")}
              {deleteTarget && deleteTarget.studentsCount > 0 ? ` (${t("cannotDeleteEnrolled")})` : ""}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteTarget(null)}>
              {t("cancel")}
            </Button>
            <Button variant="destructive" onClick={confirmDelete} disabled={deleting}>
              {deleting ? "…" : t("confirm")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </DashboardShell>
  );
}
