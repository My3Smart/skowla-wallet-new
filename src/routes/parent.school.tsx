import { Camera, ImagePlus, X } from "lucide-react";
import { useRef } from "react";
import { CameraCapture } from "@/components/skowla/CameraCapture";
import { useLanguage } from "@/hooks/use-language";
import { localizeNode } from "@/lib/i18n";
import { createFileRoute } from "@tanstack/react-router";
import {
  ArrowRight,
  Bus,
  CheckCircle2,
  Clock,
  Landmark,
  NotebookPen,
  ShieldCheck,
  Users,
  FileText,
  XCircle,
  Loader2,
} from "lucide-react";
import { useState } from "react";
import { toast } from "@/lib/notify";
import { Card, Section } from "@/components/skowla/AppShell";
import { Owl } from "@/components/skowla/Brand";
import { ParentHeader } from "@/components/skowla/ParentHeader";
import { PersonAvatar } from "@/components/skowla/PersonAvatar";
import { StatusPill } from "@/components/skowla/StatusPill";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { actions, rm, transportSummary, useAppState } from "@/lib/store";
import { useSchoolAttendance } from "@/hooks/use-school-attendance";
import { cn } from "@/lib/utils";
import { useLeaveNotes } from "@/hooks/use-leave-notes";
import { submitLeaveNote } from "@/lib/leave-note.functions";
import {
  extractMcText,
  extractMcDates,
} from "@/lib/mc-ocr";

export const Route = createFileRoute("/parent/school")({
  head: () => ({
    meta: [
      { title: "Fees & Attendance — Skowla" },
      {
        name: "description",
        content:
          "Live campus check-in, transport and school fees (PIBG & Yuran) for your children.",
      },
      { property: "og:title", content: "Fees & Attendance — Skowla" },
      { property: "og:description", content: "Attendance tracking and school fees for parents." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: School,
});

function School() {
  const { t: tr, locale } = useLanguage();
  const { children, invoices, walletBalance, leaveNotes, transport } = useAppState();
  const [childId, setChildId] = useState(children[0]?.id ?? "");
  const child = children.find((c) => c.id === childId) ?? children[0];
  const [payIds, setPayIds] = useState<string[] | null>(null);
  const [leaveOpen, setLeaveOpen] = useState(false);

  const {
    attendance,
    loading: attendanceLoading,
    error: attendanceError,
  } = useSchoolAttendance(child?.id ?? "");

  const checkedIn = attendance?.checked_in === true;

  const attendanceStatus = attendance?.status ?? null;

const isAttend = attendanceStatus === "attend";
const isLate = attendanceStatus === "late";
const isAbsent = attendanceStatus === "absent";

const canSubmitLeaveNote =
  !attendanceLoading &&
  !attendanceError &&
  (isLate || isAbsent);

const statusColor = isAttend
  ? "text-green-600"
  : isLate
    ? "text-yellow-600"
    : isAbsent
      ? "text-red-600"
      : "text-muted-foreground";

const statusBadgeClass = isAttend
  ? "bg-green-100 text-green-700"
  : isLate
    ? "bg-yellow-100 text-yellow-700"
    : isAbsent
      ? "bg-red-100 text-red-700"
      : "bg-muted text-muted-foreground";

const statusLabel = attendanceLoading
  ? "CHECKING ATTENDANCE"
  : attendanceError
    ? "STATUS UNAVAILABLE"
    : isAttend
      ? "ATTEND"
      : isLate
        ? "LATE"
        : isAbsent
          ? "ABSENT"
          : checkedIn
            ? "CHECKED IN"
            : "AWAITING CHECK-IN";

  const checkInTime = attendance?.check_in_time ?? "—";

  const lastSeenTime = attendance?.last_seen_time ?? "—";

  const {
    notes,
    loading: notesLoading,
    error: notesError,
    refresh: refreshNotes,
  } = useLeaveNotes(child?.id ?? "");

  if (!child) return null;
  const transportMode = transport[child.id] ?? "bus";
  const trips = transportSummary(transportMode);
  const mine = invoices.filter((i) => i.childId === child.id);
  const outstanding = mine.filter((i) => !i.paid);
  const total = outstanding.reduce((t, i) => t + i.amount, 0);
  const payTotal = invoices.filter((i) => payIds?.includes(i.id)).reduce((t, i) => t + i.amount, 0);
  const firstName = child.name.split(" ")[0];
  const today = (
    attendance?.date
      ? new Date(`${attendance.date}T00:00:00+08:00`)
      : new Date()
  ).toLocaleDateString(locale, {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kuala_Lumpur",
  });

  return (
    <>
      <ParentHeader subtitle={tr("School")} />
      <Section className="space-y-4">
        <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 md:mx-0 md:px-0">
          {localizeNode(
            children.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setChildId(c.id)}
                className={cn(
                  "flex min-w-[10rem] shrink-0 items-center gap-2 rounded-2xl px-3 py-2 text-left transition-colors",
                  c.id === child.id
                    ? "bg-gradient-primary text-primary-foreground shadow-elevated"
                    : "border border-border bg-card hover:bg-muted",
                )}
              >
                <PersonAvatar name={c.name} photo={c.photo} className="size-8" />
                <div className="min-w-0 leading-tight">
                  <p className="truncate text-sm font-bold">
                    {localizeNode(c.name.split(" ")[0], tr)}
                  </p>
                  <p className="truncate text-[10px] opacity-80">{localizeNode(c.school, tr)}</p>
                </div>
              </button>
            )),
            tr,
          )}
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 md:gap-8">
          <div className="space-y-4">
            <Card className="flex items-center gap-3 p-4">
              <Owl className="size-14 shrink-0" />

              <div className="min-w-0 flex-1">

                <span
                  className={cn(
                    "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-bold",
                    statusBadgeClass,
                  )}
                >
                  {isAttend ? (
                    <ShieldCheck className="size-3" />
                  ) : isAbsent ? (
                    <XCircle className="size-3" />
                  ) : (
                    <Clock className="size-3" />
                  )}

                  {tr(statusLabel)}
                </span>

                <p className="mt-1 font-bold">
                  {attendanceLoading
                    ? tr("Checking attendance...")
                    : attendanceError
                      ? tr("Unable to retrieve attendance")
                      : isAbsent
                        ? `${firstName} ${tr("is absent from school")}`
                        : isLate
                          ? `${firstName} ${tr("arrived late to school")}`
                          : checkedIn
                            ? `${firstName} ${tr("has safely entered school")}`
                            : `${firstName} ${tr("has not checked in yet")}`}
                </p>

                <p className="text-xs text-muted-foreground">
                  {attendanceLoading ? (
                    tr("Retrieving attendance records...")
                  ) : attendanceError ? (
                    tr("Attendance will refresh automatically.")
                  ) : isAbsent ? (
                    tr("No check-in recorded today")
                  ) : checkedIn ? (
                    <>
                      {tr("Latest scan")} • {lastSeenTime}
                    </>
                  ) : attendance?.card_registered === false ? (
                    tr("No attendance card registered")
                  ) : (
                    tr("No check-in recorded today")
                  )}
                </p>

              </div>

              {isAbsent ? (
                <XCircle
                  className={cn("size-6 shrink-0", statusColor)}
                />
              ) : isLate ? (
                <Clock
                  className={cn("size-6 shrink-0", statusColor)}
                />
              ) : checkedIn ? (
                <ShieldCheck
                  className={cn("size-6 shrink-0", statusColor)}
                />
              ) : (
                <Clock className="size-6 shrink-0 text-muted-foreground" />
              )}
            </Card>

            <div>
              <div className="mb-2 flex items-center justify-between">
                <h3 className="flex items-center gap-1.5 text-sm font-bold">
                  <Clock className="size-4 text-primary" /> {tr("Live Campus Tracking")}
                </h3>
                <span className="text-[11px] font-semibold text-primary">
                  {tr("Today, ")}
                  {localizeNode(today, tr)}
                </span>
              </div>
              <Card className="space-y-4 p-4">
                <div className="flex items-center gap-3">
                  {isAbsent ? (
                <XCircle className="size-9 shrink-0 text-red-600" />
              ) : isLate ? (
                <Clock className="size-9 shrink-0 text-yellow-600" />
              ) : checkedIn ? (
                <CheckCircle2
                  className={cn("size-9 shrink-0", statusColor)}
                />
              ) : (
                <Clock className="size-9 shrink-0 text-muted-foreground" />
              )}

    <div className="flex-1">
      <p
        className={cn(
        "text-[10px] font-bold tracking-wider uppercase",
        statusColor,
      )}
      >
        {tr(
          isAbsent
            ? "Absent"
            : isLate
              ? "Main Gate Checked In - Late"
              : checkedIn
                ? "Main Gate Checked In"
                : "Main Gate Check-In",
        )}
      </p>

      <p className="text-2xl font-extrabold">
        {attendanceLoading ? "..." : checkInTime}
      </p>
    </div>

    {checkedIn && attendance?.record_id && (
      <span className="rounded-lg bg-primary-soft px-2 py-1 text-[10px] font-bold text-primary">
        {tr("ID")}: {attendance.record_id}
      </span>
    )}
  </div>

  {attendanceError ? (
    <p className="text-xs text-destructive">
      {tr("Unable to retrieve attendance.")}
    </p>
  ) : checkedIn ? (
    <ol className="space-y-3 border-l-2 border-dashed border-border pl-4">
      <li className="relative">
        <CheckCircle2 className="absolute top-0.5 -left-[25px] size-4 rounded-full bg-card text-success" />

        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-sm font-semibold">
              {tr("School Check-In")}
            </p>

            <p className="text-xs text-muted-foreground">
              {tr("Attendance recorded successfully")}
            </p>
          </div>

          <span className="shrink-0 text-xs font-bold">
            {checkInTime}
          </span>
        </div>
      </li>

      <li className="relative">
        <Clock className="absolute top-0.5 -left-[25px] size-4 rounded-full bg-card text-primary" />

        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-sm font-semibold">
              {tr("Latest Attendance Scan")}
            </p>

            <p className="text-xs text-muted-foreground">
              {attendance?.scan_type === "card"
                ? tr("Student card scanned")
                : attendance?.scan_type === "pin"
                  ? tr("PIN check-in")
                  : tr("Attendance recorded")}
            </p>
          </div>

          <span className="shrink-0 text-xs font-bold">
            {lastSeenTime}
          </span>
        </div>
      </li>
    </ol>
  ) : (
    <p className="text-xs text-muted-foreground">
      {attendanceLoading
        ? tr("Retrieving attendance...")
        : tr("Waiting for student check-in.")}
    </p>
  )}
</Card>
            </div>

            {/* <fieldset className="space-y-2">
              <legend className="mb-2 text-sm font-bold">{tr("School transportation")}</legend>
              <div className="grid grid-cols-2 gap-2">
                {localizeNode(
                  (["bus", "parent"] as const).map((mode) => (
                    <Button
                      key={mode}
                      variant={transportMode === mode ? "default" : "outline"}
                      aria-pressed={transportMode === mode}
                      onClick={() => actions.setTransport(child.id, mode)}
                      className="h-11 rounded-xl"
                    >
                      {localizeNode(mode === "bus" ? <Bus /> : <Users />, tr)}
                      {localizeNode(mode === "bus" ? "School bus" : "Parent drop-off", tr)}
                    </Button>
                  )),
                  tr,
                )}
              </div>
            </fieldset> */}
            <Card className="flex flex-wrap items-center gap-3 p-4">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-warning-soft text-warning">
                <Users className="size-5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-xs text-muted-foreground">{tr("Transportation")}</p>
                <p className="text-sm font-bold">
                  {tr("100% On-Time (")}
                  {localizeNode(trips.onTime, tr)}
                  {tr("/")}
                  {localizeNode(trips.total, tr)}
                  {tr(")")}
                </p>
              </div>
              {canSubmitLeaveNote && (
                <Button
                  variant="outline"
                  size="sm"
                  className="rounded-xl border-primary text-primary"
                  onClick={() => setLeaveOpen(true)}
                >
                  <NotebookPen /> {tr("Sick / Leave Note")}
                </Button>
              )}
            </Card>
            {notesLoading && (
  <Card className="flex items-center gap-2 p-4">
    <Loader2 className="size-4 animate-spin" />
    <p className="text-sm text-muted-foreground">
      {tr("Loading leave notes...")}
    </p>
  </Card>
)}

{notesError && (
  <Card className="space-y-2 p-4">
    <p className="text-sm text-destructive">
      {notesError}
    </p>

    <Button
      variant="outline"
      size="sm"
      onClick={refreshNotes}
    >
      {tr("Retry")}
    </Button>
  </Card>
)}

{!notesLoading && !notesError && notes.length > 0 && (
  <div className="space-y-3">
    <h3 className="text-sm font-bold">
      {tr("Leave History")}
    </h3>

    {notes.map((note) => (
      <Card key={note.id} className="space-y-3 p-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <FileText className="size-5 text-primary" />

            <p className="text-sm font-bold">
              {note.type === "Sakit"
                ? tr("Medical Leave (MC)")
                : tr("Leave / Personal Matters")}
            </p>
          </div>

          <StatusPill
            tone={
              note.status === "approved"
                ? "success"
                : note.status === "rejected"
                  ? "info"
                  : "warning"
            }
          >
            {tr(
              note.status === "approved"
                ? "Approved"
                : note.status === "rejected"
                  ? "Rejected"
                  : "Pending"
            )}
          </StatusPill>
        </div>

        <p className="text-xs text-muted-foreground">
          {note.start_date === note.end_date
            ? note.start_date
            : `${note.start_date} – ${note.end_date}`}
        </p>

        <div>
          <p className="text-xs font-semibold text-muted-foreground">
            {tr("Reason")}
          </p>

          <p className="text-sm">
            {note.reason}
          </p>
        </div>

        {note.mc_text && (
          <div className="rounded-xl bg-muted p-3">
            <p className="mb-2 flex items-center gap-2 text-xs font-bold">
              <FileText className="size-4" />
              {tr("Extracted MC Details")}
            </p>

            <p className="whitespace-pre-wrap break-words text-xs">
              {note.mc_text}
            </p>
          </div>
        )}

        {note.mc_text && (
          <p className="flex items-center gap-1 text-[10px] text-muted-foreground">
            <ShieldCheck className="size-3" />
            {tr("Text saved. No photo stored.")}
          </p>
        )}
      </Card>
    ))}
  </div>
)}

{!notesLoading && !notesError && notes.length === 0 && (
  <p className="py-2 text-center text-xs text-muted-foreground">
    {tr("No leave notes submitted yet.")}
  </p>
)}
          </div>

          <div className="space-y-4">
            <div>
              <h3 className="text-base font-bold">{tr("School Fees (PIBG & Yuran)")}</h3>
              <p className="text-[11px] text-muted-foreground">
                {tr("Direct settlement to ")}
                {localizeNode(child.school, tr)} {tr("Account")}
              </p>
            </div>
            <div className={`relative overflow-hidden rounded-3xl border-4 bg-gradient-primary p-5 text-primary-foreground shadow-elevated ${total > 0 ? "border-destructive" : "border-primary"}`}>
              <Landmark className="absolute top-5 right-5 size-6 opacity-80" />
              <p className="text-xs font-medium opacity-90">{tr("Total Outstanding Balance")}</p>
              <p className="mt-1 text-4xl font-extrabold tracking-tight">
                {localizeNode(rm(total), tr)}
              </p>
              <div className="mt-4 flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-[11px] opacity-90">
                  <ShieldCheck className="size-3.5" /> {tr("Secured via FPX / DuitNow QR")}
                </span>
                <button
                  type="button"
                  disabled={total === 0}
                  onClick={() => setPayIds(outstanding.map((i) => i.id))}
                  className="inline-flex items-center gap-1 rounded-full bg-card px-3 py-1.5 text-xs font-bold text-primary disabled:opacity-60"
                >
                  {localizeNode(total === 0 ? "Semua Dibayar" : "Pay All Now", tr)}
                  {localizeNode(" ", tr)}
                  <ArrowRight className="size-3.5" />
                </button>
              </div>
            </div>

            <h4 className="text-xs font-bold tracking-wider text-muted-foreground uppercase">
              {tr("Itemized Invoices")}
            </h4>
            <div className="space-y-3">
              {localizeNode(
                mine.map((i) => (
                  <Card key={i.id} className="flex items-start gap-3 p-4">
                    <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-warning-soft text-warning">
                      <Landmark className="size-5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-sm font-bold">{localizeNode(i.title, tr)}</p>
                        <p className="shrink-0 text-sm font-bold">
                          {localizeNode(rm(i.amount), tr)}
                        </p>
                      </div>
                      <p className="text-[11px] text-muted-foreground">
                        {localizeNode(i.dueLabel, tr)}
                      </p>
                      <div className="mt-2 flex items-center justify-between">
                        {localizeNode(
                          i.paid ? (
                            <StatusPill tone="success">{tr("Dibayar")}</StatusPill>
                          ) : (
                            <StatusPill tone="warning">{tr("Pending Payment")}</StatusPill>
                          ),
                          tr,
                        )}
                        {localizeNode(
                          !i.paid && (
                            <button
                              type="button"
                              onClick={() => setPayIds([i.id])}
                              className="inline-flex items-center gap-1 rounded-full bg-primary px-3 py-1.5 text-[11px] font-bold text-primary-foreground"
                            >
                              {tr("Pay ")}
                              {localizeNode(rm(i.amount), tr)} <ArrowRight className="size-3" />
                            </button>
                          ),
                          tr,
                        )}
                      </div>
                    </div>
                  </Card>
                )),
                tr,
              )}
            </div>
          </div>
        </div>
      </Section>

      <AlertDialog open={!!payIds} onOpenChange={(v) => !v && setPayIds(null)}>
        <AlertDialogContent className="max-w-sm rounded-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle>
              {tr("Sahkan bayaran ")}
              {localizeNode(rm(payTotal), tr)}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {tr("Dibayar dari Dompet Skowla (baki ")}
              {localizeNode(rm(walletBalance), tr)}
              {tr(") terus ke akaun ")}
              {localizeNode(child.school, tr)}
              {tr(".")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{tr("Batal")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                try {
                  actions.payInvoices(payIds ?? []);
                  toast.success(`Bayaran ${rm(payTotal)} berjaya`);
                } catch (e) {
                  toast.error(e instanceof Error ? e.message : "Ralat berlaku");
                }
              }}
            >
              {tr("Bayar Sekarang")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <LeaveDialog
        key={`${child.id}-${leaveOpen}`}
        open={leaveOpen && canSubmitLeaveNote}
        onOpenChange={setLeaveOpen}
        childId={child.id}
        childName={child.name}
        onSubmitted={refreshNotes}
      />
    </>
  );
}

function LeaveDialog({
  open,
  onOpenChange,
  childId,
  childName,
  onSubmitted,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  childId: string;
  childName: string;
  onSubmitted: () => void;
}) {
  const { t: tr } = useLanguage();

  const [type, setType] = useState<"Sakit" | "Cuti">(
    "Sakit"
  );

  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [reason, setReason] = useState("");

  const [mcText, setMcText] = useState("");
  const [scanning, setScanning] = useState(false);
  const [progress, setProgress] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [scanError, setScanError] = useState("");

  const [camOpen, setCamOpen] = useState(false);

  const fileRef = useRef<HTMLInputElement>(null);
  const busyRef = useRef(false);

  // Scan MC without storing the image.
  async function scanMc(image: File | string) {
    if (busyRef.current) return;

    busyRef.current = true;

    setScanning(true);
    setProgress(0);
    setScanError("");

    try {
      const text = await extractMcText(
        image,
        setProgress
      );

      if (!text) {
        throw new Error(
          "No readable text found. Please take a clearer photo."
        );
      }

      setMcText(text);

      const dates = extractMcDates(text);

      console.log("[MC] Extracted text:", text);
      console.log("[MC] Detected dates:", dates);

      if (dates) {
        setStartDate(dates.startDate);
        setEndDate(dates.endDate);

        toast.success(
          "MC text and dates extracted successfully."
        );
      } else {
        setStartDate("");
        setEndDate("");

        toast.error(
          "Unable to detect MC dates. Please enter them manually."
        );
      }
    } catch (error) {
      setScanError(
        error instanceof Error
          ? error.message
          : "Unable to scan MC."
      );
    } finally {
      busyRef.current = false;
      setScanning(false);
    }
  }

  // Select MC image from device.
  async function handleFile(file?: File) {
    if (!file) return;

    const allowedTypes = [
      "image/jpeg",
      "image/png",
      "image/webp",
      "application/pdf",
    ];

    const isPdf =
      file.type === "application/pdf" ||
      file.name.toLowerCase().endsWith(".pdf");

    if (!allowedTypes.includes(file.type) && !isPdf) {
      toast.error(
        "Please select a PDF, JPG, PNG or WebP file."
      );

      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      toast.error(
        "File must not exceed 10 MB."
      );

      return;
    }

    await scanMc(file);
  }

  // Save leave note to Laravel.
  async function handleSubmit(
    e: React.FormEvent<HTMLFormElement>
  ) {
    e.preventDefault();

    if (busyRef.current) return;

    if (!reason.trim()) {
      toast.error("Sila nyatakan sebab.");
      return;
    }

    if (!startDate || !endDate) {
      toast.error("Please select the leave dates.");
      return;
    }

    if (endDate < startDate) {
      toast.error(
        "End date cannot be earlier than start date."
      );
      return;
    }

    if (mcText.length > 10000) {
      toast.error(
        "MC text exceeds the maximum length."
      );
      return;
    }

    const token = localStorage.getItem(
      "cbsAccessToken"
    );

    if (!token) {
      toast.error("Please log in again.");
      return;
    }

    busyRef.current = true;
    setSubmitting(true);

    try {
      const result = await submitLeaveNote({
        data: {
          token,
          childId,
          type,
          startDate,
          endDate,
          reason: reason.trim(),
          mcText:
            type === "Sakit"
              ? mcText.trim() || null
              : null,
        },
      });

      if (!result.ok) {
        toast.error(
          result.error ?? "Unable to submit leave note."
        );

        return;
      }

      toast.success("Leave note submitted successfully.");

      setReason("");
      setMcText("");
      setScanError("");
      setProgress(0);

      onSubmitted();
      onOpenChange(false);
    } catch {
      toast.error(
        "Unable to confirm submission. Check your leave history before retrying."
      );
    } finally {
      busyRef.current = false;
      setSubmitting(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(value) => {
        if (busyRef.current) return;

        if (!value) {
          setMcText("");
          setReason("");
          setScanError("");
        }

        onOpenChange(value);
      }}
    >
      <DialogContent className="max-h-[90dvh] max-w-sm overflow-y-auto rounded-2xl">
        <DialogHeader>
          <DialogTitle>
            {tr("Sick / Leave Note")}
          </DialogTitle>

          <DialogDescription>
            {tr("Maklumkan guru kelas tentang ketidakhadiran")}{" "}
            {childName}.
          </DialogDescription>
        </DialogHeader>

        <form
          className="space-y-4"
          onSubmit={handleSubmit}
        >
          {/* Leave type */}
          <div className="grid grid-cols-2 gap-2">
            {(["Sakit", "Cuti"] as const).map((item) => (
              <button
                key={item}
                type="button"
                disabled={scanning || submitting}
                onClick={() => {
                  setType(item);

                  if (item === "Cuti") {
                    setMcText("");
                    setScanError("");
                  }
                }}
                className={cn(
                  "h-10 rounded-xl border text-sm font-semibold",
                  type === item
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border"
                )}
              >
                {item === "Sakit"
                  ? tr("Sakit (MC)")
                  : tr("Cuti / Urusan")}
              </button>
            ))}
          </div>

          {/* Start and end dates */}
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <label className="text-xs font-semibold">
                {tr("Start Date")}
              </label>

              <Input
                type="date"
                required
                aria-label={tr("Start Date")}
                value={startDate}
                disabled={submitting}
                onChange={(e) => {
                  const value = e.target.value;

                  setStartDate(value);

                  if (endDate < value) {
                    setEndDate(value);
                  }
                }}
                className="h-11 rounded-xl"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold">
                {tr("End Date")}
              </label>

              <Input
                type="date"
                required
                aria-label={tr("End Date")}
                min={startDate}
                value={endDate}
                disabled={submitting}
                onChange={(e) =>
                  setEndDate(e.target.value)
                }
                className="h-11 rounded-xl"
              />
            </div>
          </div>

          {/* Reason */}
          <div className="space-y-1">
            <label className="text-xs font-semibold">
              {tr("Reason for absence")}
            </label>

            <Textarea
              required
              maxLength={2000}
              placeholder={tr("Sebab ketidakhadiran")}
              value={reason}
              disabled={submitting}
              onChange={(e) =>
                setReason(e.target.value)
              }
              className="min-h-20 rounded-xl"
            />
          </div>

          {/* MC scanning - sick leave only */}
          {type === "Sakit" && (
            <div className="space-y-3">
              <p className="text-xs font-semibold">
                {tr("Medical Certificate (Optional)")}
              </p>

              <div className="grid grid-cols-2 gap-2">
                <Button
                  type="button"
                  variant="outline"
                  disabled={scanning || submitting}
                  className="h-10 rounded-xl"
                  onClick={() =>
                    fileRef.current?.click()
                  }
                >
                  <FileText className="size-4" />
                    {tr("Attach MC")}
                </Button>

                <Button
                  type="button"
                  variant="outline"
                  disabled={scanning || submitting}
                  className="h-10 rounded-xl"
                  onClick={() => setCamOpen(true)}
                >
                  <Camera className="size-4" />
                  {tr("Take Photo")}
                </Button>

                <p className="text-[10px] text-muted-foreground">
                  {tr("Accepted formats: PDF, JPG, PNG, WebP. Max 10 MB.")}
                </p>

                <input
                  ref={fileRef}
                  type="file"
                  accept=".pdf,application/pdf,image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];

                    e.target.value = "";

                    void handleFile(file);
                  }}
                />
              </div>

              {/* OCR progress */}
              {scanning && (
                <div className="space-y-2 rounded-xl bg-muted p-3">
                  <div className="flex items-center gap-2">
                    <Loader2 className="size-4 animate-spin text-primary" />

                    <p className="text-xs font-semibold">
                      {tr("Scanning MC...")} {progress}%
                    </p>
                  </div>

                  <div className="h-2 overflow-hidden rounded-full bg-border">
                    <div
                      className="h-full rounded-full bg-primary transition-all"
                      style={{
                        width: `${progress}%`,
                      }}
                    />
                  </div>
                </div>
              )}

              {scanError && (
                <p className="text-xs text-destructive">
                  {scanError}
                </p>
              )}

              {/* Extracted text */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold">
                    {tr("Extracted MC Text")}
                  </p>

                  {mcText && (
                    <button
                      type="button"
                      disabled={scanning || submitting}
                      className="text-xs text-destructive"
                      onClick={() => setMcText("")}
                    >
                      {tr("Clear")}
                    </button>
                  )}
                </div>

                <Textarea
                  value={mcText}
                  maxLength={10000}
                  disabled={scanning || submitting}
                  onChange={(e) =>
                    setMcText(e.target.value)
                  }
                  placeholder={tr(
                    "Extracted text will appear here."
                  )}
                  className="min-h-32 rounded-xl text-xs"
                />

                <p className="text-[10px] text-muted-foreground">
                  {tr(
                    "Please review and correct the extracted text before submitting."
                  )}
                </p>
              </div>

              <div className="flex items-start gap-2 rounded-xl bg-muted p-3">
                <ShieldCheck className="size-4 shrink-0 text-primary" />

                <p className="text-[10px] text-muted-foreground">
                  {tr(
                    "Only extracted text will be saved. Your MC photo will not be stored."
                  )}
                </p>
              </div>
            </div>
          )}

          {/* Submit */}
          <Button
            type="submit"
            disabled={scanning || submitting}
            className="h-11 w-full rounded-xl"
          >
            {submitting ? (
              <>
                <Loader2 className="size-4 animate-spin" />
                {tr("Submitting...")}
              </>
            ) : (
              tr("Hantar Nota")
            )}
          </Button>
        </form>

        <CameraCapture
          open={camOpen}
          onOpenChange={setCamOpen}
          onCapture={(image) => {
            setCamOpen(false);
            void scanMc(image);
          }}
          onFallback={() =>
            fileRef.current?.click()
          }
        />
      </DialogContent>
    </Dialog>
  );
}


