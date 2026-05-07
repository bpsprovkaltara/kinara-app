"use client";

import { useState, useMemo, useCallback, useEffect } from "react";
import {
  Plus,
  Search,
  Loader2,
  ListTodo,
  Clock,
  CheckCircle2,
  AlertCircle,
  List,
  Columns3,
  Calendar,
  GanttChart,
  X,
  User,
  Users,
} from "lucide-react";
import { useSession } from "next-auth/react";
import { cn } from "@/shared/utils/cn";
import { AppShell } from "@/presentation/components/layout/app-shell";
import { StatCard } from "@/presentation/components/shared/stat-card";
import { Button } from "@/presentation/components/ui/button";
import { Card } from "@/presentation/components/ui/card";
import { Input } from "@/presentation/components/ui/input";
import { Label } from "@/presentation/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/presentation/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/presentation/components/ui/select";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/presentation/components/ui/tooltip";
import {
  useTaskItemList,
  useCreateTaskItem,
  useUpdateTaskItem,
  useDeleteTaskItem,
  useBulkUpdateTaskItem,
} from "@/presentation/hooks/use-task-item";
import { useRKAnggotaList } from "@/presentation/hooks/use-rk-anggota";
import { useTimList } from "@/presentation/hooks/use-tim";

import { TaskTableView } from "@/presentation/components/task/task-table-view";
import { TaskKanbanView } from "@/presentation/components/task/task-kanban-view";
import { TaskCalendarView } from "@/presentation/components/task/task-calendar-view";
import { TaskGanttView } from "@/presentation/components/task/task-gantt-view";
import { TaskErrorBoundary } from "@/presentation/components/task/task-error-boundary";
import { Combobox } from "@/presentation/components/ui/combobox";
import { Textarea } from "@/presentation/components/ui/textarea";
import { DatePicker } from "@/presentation/components/ui/date-picker";
import { format } from "date-fns";

type TaskStatus = "TODO" | "IN_PROGRESS" | "DONE" | "BLOCKED";
type ViewMode = "table" | "kanban" | "calendar" | "gantt";

const statusOptions: { value: TaskStatus; label: string; color: string }[] = [
  { value: "TODO", label: "Todo", color: "bg-slate-400" },
  { value: "IN_PROGRESS", label: "In Progress", color: "bg-blue-500" },
  { value: "DONE", label: "Done", color: "bg-emerald-500" },
  { value: "BLOCKED", label: "Blocked", color: "bg-red-500" },
];

const viewModes: { value: ViewMode; label: string; icon: typeof List }[] = [
  { value: "table", label: "Table", icon: List },
  { value: "kanban", label: "Board", icon: Columns3 },
  { value: "calendar", label: "Calendar", icon: Calendar },
  { value: "gantt", label: "Gantt", icon: GanttChart },
];

import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { createTaskItemSchema, updateTaskItemSchema, type CreateTaskItemInput, type UpdateTaskItemInput } from "@/shared/validations/task-item.validation";
import { FormError } from "@/presentation/components/ui/form-error";
export default function TaskPage() {
  const { data: session, status: sessionStatus } = useSession();

  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [rkAnggotaFilter, setRkAnggotaFilter] = useState<string>("all");
  const [activeView, setActiveView] = useState<ViewMode>("table");
  const [viewScope, setViewScope] = useState<"personal" | "team">("personal");
  const [timFilter, setTimFilter] = useState<string>("all");
  
  const [createOpen, setCreateOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [selectedTask, setSelectedTask] = useState<any>(null);

  // Persistence: Load from localStorage
  useEffect(() => {
    const saved = localStorage.getItem("task-view-preferences");
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (parsed.statusFilter) setStatusFilter(parsed.statusFilter);
        if (parsed.rkAnggotaFilter) setRkAnggotaFilter(parsed.rkAnggotaFilter);
        if (parsed.activeView) setActiveView(parsed.activeView || "table");
        if (parsed.viewScope) setViewScope(parsed.viewScope || "personal");
        if (parsed.timFilter) setTimFilter(parsed.timFilter || "all");
      } catch (e) {
        console.error("Failed to parse task-view-preferences", e);
      }
    }
  }, []);

  // Persistence: Save to localStorage
  useEffect(() => {
    localStorage.setItem(
      "task-view-preferences",
      JSON.stringify({ statusFilter, rkAnggotaFilter, activeView, viewScope, timFilter })
    );
  }, [statusFilter, rkAnggotaFilter, activeView, viewScope, timFilter]);

  const currentPegawaiId = (session?.user as any)?.pegawai?.id;
  const userRole = (session?.user as any)?.pegawai?.role;
  const isManager = userRole === "ADMIN_HR" || userRole === "PPK" || userRole === "ATASAN";

  const apiFilters = useMemo(() => {
    const filters: Record<string, string> = {};
    if (statusFilter !== "all") filters.status = statusFilter;

    if (viewScope === "personal") {
      if (rkAnggotaFilter !== "all") {
        filters.rkAnggotaId = rkAnggotaFilter;
      } else if (currentPegawaiId) {
        filters.pegawaiId = currentPegawaiId; 
      }
    } else {
      if (timFilter !== "all") {
        filters.timId = timFilter;
      }
    }
    return filters;
  }, [statusFilter, viewScope, rkAnggotaFilter, currentPegawaiId, timFilter]);

  const { data: taskListData, isLoading: isTaskLoading, error: taskError } = useTaskItemList(apiFilters, { enabled: sessionStatus === "authenticated" });
  const { data: timListData, isLoading: isTimLoading } = useTimList({}, { enabled: sessionStatus === "authenticated" });
  
  const rkListParams = useMemo(() => 
    !isManager && currentPegawaiId ? { pegawaiId: currentPegawaiId } : {}
  , [isManager, currentPegawaiId]);
  
  const { data: rkAnggotaListData, isLoading: isRkLoading } = useRKAnggotaList(rkListParams, { enabled: sessionStatus === "authenticated" });

  const isLoading = isTaskLoading || isTimLoading || isRkLoading || sessionStatus === "loading";

  const createMutation = useCreateTaskItem();
  const updateMutation = useUpdateTaskItem();
  const deleteMutation = useDeleteTaskItem();
  const bulkUpdateMutation = useBulkUpdateTaskItem();

  const taskList = useMemo(() => taskListData?.data || [], [taskListData?.data]);
  const rkAnggotaList = useMemo(() => rkAnggotaListData?.data || [], [rkAnggotaListData?.data]);
  const timList = useMemo(() => timListData?.data || [], [timListData?.data]);
  const totalTasks = taskListData?.total || 0;

  const createForm = useForm<CreateTaskItemInput>({
    resolver: zodResolver(createTaskItemSchema),
    defaultValues: { status: "TODO", code: "" },
  });

  const editForm = useForm<UpdateTaskItemInput>({
    resolver: zodResolver(updateTaskItemSchema),
  });

  const rkOptions = useMemo(() => 
    rkAnggotaList.map((rk: any) => ({
      value: rk.id,
      label: rk.code,
      description: `${rk.name}${rk.pegawai?.namaLengkap ? ` (${rk.pegawai.namaLengkap})` : ""}`
    })), [rkAnggotaList]);

  const rkFilterOptions = useMemo(() => [
    { value: "all", label: "Semua RK Anggota" },
    ...rkOptions
  ], [rkOptions]);

  const timFilterOptions = useMemo(() => [
    { value: "all", label: "Semua Tim Saya" },
    ...timList.map((tim: any) => ({ value: tim.id, label: tim.name }))
  ], [timList]);

  // Client-side search
  const filteredTasks = useMemo(() => {
    if (!searchQuery) return taskList;
    const query = searchQuery.toLowerCase();
    return taskList.filter(
      (task: any) =>
        task.name.toLowerCase().includes(query) ||
        task.code.toLowerCase().includes(query) ||
        task.description?.toLowerCase().includes(query),
    );
  }, [taskList, searchQuery]);

  // Stats
  const stats = useMemo(() => {
    const all = taskList;
    return {
      total: all.length,
      inProgress: all.filter((t: any) => t.status === "IN_PROGRESS").length,
      completed: all.filter((t: any) => t.status === "DONE").length,
      blocked: all.filter((t: any) => t.status === "BLOCKED").length,
    };
  }, [taskList]);

  const handleViewTabKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      const currentIndex = viewModes.findIndex((m) => m.value === activeView);
      let nextIndex = -1;

      if (e.key === "ArrowRight") {
        nextIndex = (currentIndex + 1) % viewModes.length;
      } else if (e.key === "ArrowLeft") {
        nextIndex = (currentIndex - 1 + viewModes.length) % viewModes.length;
      } else if (e.key === "Home") {
        nextIndex = 0;
      } else if (e.key === "End") {
        nextIndex = viewModes.length - 1;
      }

      if (nextIndex >= 0) {
        e.preventDefault();
        setActiveView(viewModes[nextIndex].value);
        const buttons =
          e.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]');
        buttons[nextIndex]?.focus();
      }
    },
    [activeView],
  );

  function handleCreate() {
    createForm.reset();
    setCreateOpen(true);
  }

  function handleEdit(task: any) {
    setSelectedTask(task);
    editForm.reset({
      code: task.code || "",
      name: task.name || "",
      description: task.description || "",
      status: task.status || "TODO",
      startDate: task.startDate ? String(task.startDate).split("T")[0] : undefined,
      dueDate: task.dueDate ? String(task.dueDate).split("T")[0] : undefined,
      jumlahTarget: task.jumlahTarget ? Number(task.jumlahTarget) : undefined,
      satuanTarget: task.satuanTarget || undefined,
      buktiUrl: task.buktiUrl || "",
    });
    setEditOpen(true);
  }

  function handleDelete(task: any) {
    setSelectedTask(task);
    setDeleteOpen(true);
  }

  async function handleStatusChange(taskId: string, newStatus: string) {
    await updateMutation.mutateAsync({ id: taskId, status: newStatus as any });
  }

  async function handleDirectCreate(data: Record<string, unknown>) {
    await createMutation.mutateAsync({
      rkAnggotaId: data.rkAnggotaId as string,
      name: data.name as string,
      status: (data.status as any) || "TODO",
      jenisTask: (data.jenisTask as any) || undefined,
      jumlahTarget: data.jumlahTarget ? Number(data.jumlahTarget) : undefined,
      satuanTarget: (data.satuanTarget as any) || undefined,
      dueDate: (data.dueDate as string) || undefined,
    });
  }

  function handleDateChange(
    taskId: string,
    updates: { startDate?: any; dueDate?: any },
  ) {
    updateMutation.mutate({ 
      id: taskId, 
      ...updates,
     });
  }

  async function handleBulkUpdateStatus(ids: string[], status: string) {
    await bulkUpdateMutation.mutateAsync({ ids, status, action: "UPDATE_STATUS" });
  }

  async function handleBulkDelete(ids: string[]) {
    await bulkUpdateMutation.mutateAsync({ ids, action: "DELETE" });
  }

  async function handleQuickCreate(defaults: Record<string, unknown>) {
    const fallbackRkAnggotaId =
      rkAnggotaFilter !== "all" ? rkAnggotaFilter : rkAnggotaList[0]?.id;

    await handleDirectCreate({
      rkAnggotaId: (defaults.rkAnggotaId as string) || fallbackRkAnggotaId,
      name: (defaults.name as string) || "Task Baru",
      status: (defaults.status as string) || "TODO",
      dueDate: (defaults.dueDate as string) || undefined,
    });
  }

  const submitCreate = createForm.handleSubmit(async (values) => {
    try {
      await createMutation.mutateAsync({
        ...values,
        description: values.description || undefined,
      });
      setCreateOpen(false);
      createForm.reset();
    } catch (error: any) {
      // Handled by createMutation state
    }
  });

  const submitEdit = editForm.handleSubmit(async (values) => {
    if (!selectedTask) return;
    try {
      await updateMutation.mutateAsync({
        id: selectedTask.id,
        ...values,
        description: values.description || undefined,
      });
      setEditOpen(false);
      setSelectedTask(null);
    } catch (error: any) {
      // Handled by updateMutation state
    }
  });

  async function submitDelete() {
    if (!selectedTask) return;
    try {
      await deleteMutation.mutateAsync(selectedTask.id);
      setDeleteOpen(false);
      setSelectedTask(null);
    } catch (error: any) {
      // Handled by deleteMutation state
    }
  }

  const isSubmitting =
    createMutation.isPending ||
    updateMutation.isPending ||
    deleteMutation.isPending;

  return (
    <AppShell title={viewScope === "personal" ? "Task Saya" : "Monitoring Task Tim"} description={viewScope === "personal" ? "Kelola task pekerjaan Anda" : "Pantau progres pekerjaan tim Anda"}>
      <div className="space-y-6">
        <div className="flex items-center gap-2 p-1 bg-warm-100/50 rounded-xl w-fit border border-warm-200 backdrop-blur-sm">
           <button 
             onClick={() => setViewScope("personal")}
             className={cn(
               "flex items-center gap-2 px-5 py-2 text-sm font-medium rounded-lg transition-all",
               viewScope === "personal" 
                 ? "bg-white text-navy-900 shadow-sm ring-1 ring-warm-200" 
                 : "text-navy-400 hover:text-navy-600 hover:bg-warm-100"
             )}
           >
             <User className="h-4 w-4" />
             Tugas Saya
           </button>
           <button 
             onClick={() => setViewScope("team")}
             className={cn(
               "flex items-center gap-2 px-5 py-2 text-sm font-medium rounded-lg transition-all",
               viewScope === "team" 
                 ? "bg-white text-navy-900 shadow-sm ring-1 ring-warm-200" 
                 : "text-navy-400 hover:text-navy-600 hover:bg-warm-100"
             )}
           >
             <Users className="h-4 w-4" />
             Tugas Tim
           </button>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            title="Total Tasks"
            value={stats.total}
            icon={ListTodo}
            iconColor="text-navy-500"
            iconBgColor="bg-navy-50"
          />
          <StatCard
            title="In Progress"
            value={stats.inProgress}
            icon={Clock}
            iconColor="text-blue-500"
            iconBgColor="bg-blue-50"
          />
          <StatCard
            title="Completed"
            value={stats.completed}
            icon={CheckCircle2}
            iconColor="text-emerald-500"
            iconBgColor="bg-emerald-50"
          />
          <StatCard
            title="Blocked"
            value={stats.blocked}
            icon={AlertCircle}
            iconColor="text-red-500"
            iconBgColor="bg-red-50"
          />
        </div>

        {/* Toolbar */}
        <Card
          className="overflow-hidden"
          role="toolbar"
          aria-label="Toolbar task"
        >
          {/* View mode tabs */}
          <div
            className="flex items-center gap-1 px-5 pt-4 pb-0"
            role="tablist"
            aria-label="Tampilan task"
            onKeyDown={handleViewTabKeyDown}
          >
            <TooltipProvider delayDuration={300}>
              {viewModes.map((mode) => {
                const Icon = mode.icon;
                const isActive = activeView === mode.value;
                return (
                  <Tooltip key={mode.value}>
                    <TooltipTrigger asChild>
                      <button
                        role="tab"
                        aria-selected={isActive}
                        tabIndex={isActive ? 0 : -1}
                        onClick={() => setActiveView(mode.value)}
                        className={`relative flex items-center gap-1.5 px-3 py-2.5 text-sm font-medium transition-colors motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy-500 focus-visible:ring-offset-1 rounded-t-md ${
                          isActive
                            ? "text-navy-900"
                            : "text-navy-400 hover:text-navy-600"
                        }`}
                      >
                        <Icon className="h-4 w-4" />
                        <span className="hidden sm:inline">{mode.label}</span>
                        {isActive && (
                          <span className="absolute bottom-0 left-2 right-2 h-0.5 bg-navy-800 rounded-full" />
                        )}
                      </button>
                    </TooltipTrigger>
                    <TooltipContent className="sm:hidden">
                      {mode.label}
                    </TooltipContent>
                  </Tooltip>
                );
              })}
            </TooltipProvider>
          </div>

          {/* Separator */}
          <div className="border-t border-warm-200" />

          {/* Search + Filters + Action */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-3 px-5 py-3">
            <div className="relative w-full sm:w-[220px] shrink-0">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-navy-400" />
              <Input
                placeholder="Cari task..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9 h-9 border-warm-200 rounded-lg"
                aria-label="Cari task"
              />
            </div>
            <div className="flex flex-wrap items-center gap-2 flex-1">
              {viewScope === "team" && (
                <Combobox
                  options={timFilterOptions}
                  value={timFilter}
                  onValueChange={setTimFilter}
                  placeholder="Pilih Tim"
                  searchPlaceholder="Cari nama tim..."
                  leftIcon={<Users className="h-3.5 w-3.5 text-navy-400" />}
                  className={cn(
                    "w-full sm:w-[220px] h-9 border-warm-200 rounded-lg transition-colors",
                    timFilter !== "all" && "border-navy-400 bg-navy-50"
                  )}
                />
              )}
              
              {viewScope === "personal" && (
                <>
                  <Combobox
                    options={rkFilterOptions}
                    value={rkAnggotaFilter}
                    onValueChange={setRkAnggotaFilter}
                    placeholder="Semua RK Anggota"
                    searchPlaceholder="Cari kode/nama RK..."
                    leftIcon={<User className="h-3.5 w-3.5 text-navy-400" />}
                    className={cn(
                      "w-full sm:w-[220px] h-9 border-warm-200 rounded-lg transition-colors",
                      rkAnggotaFilter !== "all" && "border-navy-400 bg-navy-50"
                    )}
                  />

                  <Select value={statusFilter} onValueChange={setStatusFilter}>
                    <SelectTrigger className={cn(
                      "w-full sm:w-[150px] h-9 border-warm-200 rounded-lg transition-colors",
                      statusFilter !== "all" && "border-navy-400 bg-navy-50"
                    )}>
                      <SelectValue placeholder="Semua Status" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Semua Status</SelectItem>
                      {statusOptions.map((opt) => (
                        <SelectItem key={opt.value} value={opt.value}>
                          <div className="flex items-center gap-2">
                            <div className={cn("h-2 w-2 rounded-full", opt.color)} />
                            <span>{opt.label}</span>
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>

                  {(rkAnggotaFilter !== "all" || statusFilter !== "all") && (
                    <button
                      onClick={() => {
                        setRkAnggotaFilter("all");
                        setStatusFilter("all");
                      }}
                      className="inline-flex items-center gap-1 text-xs text-navy-400 hover:text-red-500 transition-colors whitespace-nowrap"
                    >
                      <X className="h-3 w-3" />
                      Reset filter
                    </button>
                  )}
                </>
              )}
            </div>
            <Button
              onClick={handleCreate}
              className="whitespace-nowrap shrink-0 bg-navy-800 hover:bg-navy-700 text-white shadow-sm transition-all active:scale-95 gap-2"
            >
              <Plus className="h-4 w-4" />
              Tambah Task
            </Button>
          </div>
        </Card>

        {taskError && (
          <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg mb-6 flex items-center gap-3">
            <AlertCircle className="h-5 w-5" />
            <div className="text-sm font-medium">
              Gagal memuat data task: {(taskError as any)?.message || "Terjadi kesalahan sistem"}
            </div>
          </div>
        )}

        {/* Views with Error Boundary */}
        <TaskErrorBoundary>
          {activeView === "table" && (
            <TaskTableView
              tasks={filteredTasks}
              rkAnggotaList={rkAnggotaList}
              isLoading={isLoading}
              total={totalTasks}
              onEdit={handleEdit}
              onDelete={handleDelete}
              onStatusChange={handleStatusChange}
              onCreate={handleDirectCreate}
              onBulkUpdateStatus={handleBulkUpdateStatus}
              onBulkDelete={handleBulkDelete}
            />
          )}

          {activeView === "kanban" && (
            <TaskKanbanView
              tasks={filteredTasks}
              rkAnggotaList={rkAnggotaList}
              isLoading={isLoading}
              onEdit={handleEdit}
              onDelete={handleDelete}
              onStatusChange={handleStatusChange}
              onQuickCreate={handleQuickCreate}
            />
          )}

          {activeView === "calendar" && (
            <TaskCalendarView
              tasks={filteredTasks}
              rkAnggotaList={rkAnggotaList}
              isLoading={isLoading}
              onEdit={handleEdit}
              onDelete={handleDelete}
              onDateChange={handleDateChange}
              onQuickCreate={handleQuickCreate}
            />
          )}

          {activeView === "gantt" && (
            <TaskGanttView
              tasks={filteredTasks}
              rkAnggotaList={rkAnggotaList}
              isLoading={isLoading}
              onEdit={handleEdit}
              onDelete={handleDelete}
              onDateChange={handleDateChange}
            />
          )}
        </TaskErrorBoundary>

        {/* Create Dialog */}
        <Dialog open={createOpen} onOpenChange={setCreateOpen}>
          <DialogContent className="sm:max-w-2xl rounded-2xl">
            <DialogHeader>
              <DialogTitle>Tambah Task Baru</DialogTitle>
              <DialogDescription>
                Tambahkan task pekerjaan baru untuk RK Anggota
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={submitCreate} className="space-y-4 py-2">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label className="text-navy-700 mb-1.5">
                    RK Anggota <span className="text-red-500">*</span>
                  </Label>
                  <Controller
                    name="rkAnggotaId"
                    control={createForm.control}
                    render={({ field }) => (
                      <Combobox
                        options={rkOptions}
                        value={field.value}
                        onValueChange={field.onChange}
                        placeholder="Pilih RK Anggota"
                        searchPlaceholder="Cari kode/nama RK..."
                        className={cn("rounded-xl border-warm-200", createForm.formState.errors.rkAnggotaId && "border-red-400")}
                      />
                    )}
                  />
                  <FormError message={createForm.formState.errors.rkAnggotaId?.message} />
                </div>
                <div>
                  <Label className="text-navy-700 mb-1.5">
                    Kode <span className="text-navy-400">(opsional)</span>
                  </Label>
                  <Input
                    {...createForm.register("code")}
                    placeholder="Auto-generated (misal: TSK-01)"
                    className={cn("rounded-xl border-warm-200", createForm.formState.errors.code && "border-red-400")}
                  />
                  <FormError message={createForm.formState.errors.code?.message} />
                </div>
              </div>
              <div>
                <Label className="text-navy-700 mb-1.5">
                  Nama Task <span className="text-red-500">*</span>
                </Label>
                <Input
                  {...createForm.register("name")}
                  placeholder="Nama task"
                  className={cn("rounded-xl border-warm-200", createForm.formState.errors.name && "border-red-400")}
                />
                <FormError message={createForm.formState.errors.name?.message} />
              </div>
              <div>
                <Label className="text-navy-700 mb-1.5">Deskripsi</Label>
                <Textarea
                  {...createForm.register("description")}
                  placeholder="Deskripsi task (opsional)"
                  rows={3}
                  className="rounded-xl border-warm-200"
                />
                <FormError message={createForm.formState.errors.description?.message} />
              </div>
              <div className="grid grid-cols-3 gap-4">
                <div>
                  <Label className="text-navy-700 mb-1.5">Status</Label>
                  <Controller
                    name="status"
                    control={createForm.control}
                    render={({ field }) => (
                      <Select
                        value={field.value}
                        onValueChange={field.onChange}
                      >
                        <SelectTrigger className="rounded-xl border-warm-200">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {statusOptions.map((opt) => (
                            <SelectItem key={opt.value} value={opt.value}>
                              <div className="flex items-center gap-2">
                                <div className={cn("h-2 w-2 rounded-full", opt.color)} />
                                <span>{opt.label}</span>
                              </div>
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  />
                  <FormError message={createForm.formState.errors.status?.message} />
                </div>
                <div>
                  <Label className="text-navy-700 mb-1.5">Tanggal Mulai</Label>
                  <Controller
                    name="startDate"
                    control={createForm.control}
                    render={({ field }) => (
                      <DatePicker
                        date={field.value ? new Date(field.value) : undefined}
                        onSelect={(date) => field.onChange(date ? format(date, "yyyy-MM-dd") : undefined)}
                        className="rounded-xl border-warm-200"
                      />
                    )}
                  />
                  <FormError message={createForm.formState.errors.startDate?.message} />
                </div>
                <div>
                  <Label className="text-navy-700 mb-1.5">
                    Tanggal Selesai
                  </Label>
                  <Controller
                    name="dueDate"
                    control={createForm.control}
                    render={({ field }) => (
                      <DatePicker
                        date={field.value ? new Date(field.value) : undefined}
                        onSelect={(date) => field.onChange(date ? format(date, "yyyy-MM-dd") : undefined)}
                        className="rounded-xl border-warm-200"
                      />
                    )}
                  />
                  <FormError message={createForm.formState.errors.dueDate?.message} />
                </div>
              </div>
              
              <div className="border-t border-warm-100 pt-4 mt-2">
                <Label className="text-navy-900 font-semibold text-xs uppercase tracking-wider mb-3 block">
                  Realisasi Target & Bukti
                </Label>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label className="text-navy-700 mb-1.5 text-xs">Jumlah Target</Label>
                    <Input
                      type="number"
                      {...createForm.register("jumlahTarget")}
                      placeholder="0"
                      className="rounded-xl border-warm-200"
                    />
                  </div>
                  <div>
                    <Label className="text-navy-700 mb-1.5 text-xs">Satuan</Label>
                    <Controller
                      name="satuanTarget"
                      control={createForm.control}
                      render={({ field }) => (
                        <Select value={field.value} onValueChange={field.onChange}>
                          <SelectTrigger className="rounded-xl border-warm-200">
                            <SelectValue placeholder="Pilih satuan" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="DOKUMEN">Dokumen</SelectItem>
                            <SelectItem value="KEGIATAN">Kegiatan</SelectItem>
                            <SelectItem value="LAPORAN">Laporan</SelectItem>
                            <SelectItem value="ORANG">Orang</SelectItem>
                          </SelectContent>
                        </Select>
                      )}
                    />
                  </div>
                </div>
                <div className="mt-3">
                  <Label className="text-navy-700 mb-1.5 text-xs">URL Bukti Dukung (Link Drive/Laporan)</Label>
                  <Input
                    {...createForm.register("buktiUrl")}
                    placeholder="https://..."
                    className="rounded-xl border-warm-200"
                  />
                  <FormError message={createForm.formState.errors.buktiUrl?.message} />
                </div>
              </div>

              {createMutation.isError && (
                <p className="text-sm text-red-600 bg-red-50 p-3 rounded-lg">
                  Gagal membuat task. Silakan coba lagi.
                </p>
              )}

              <DialogFooter>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setCreateOpen(false)}
                >
                  Batal
                </Button>
                <Button type="submit" disabled={isSubmitting}>
                  {isSubmitting && (
                    <Loader2 className="h-4 w-4 animate-spin mr-2" />
                  )}
                  Simpan
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>

        {/* Edit Dialog */}
        <Dialog open={editOpen} onOpenChange={setEditOpen}>
          <DialogContent className="sm:max-w-2xl rounded-2xl">
            <DialogHeader>
              <DialogTitle>Edit Task</DialogTitle>
              <DialogDescription>
                Ubah informasi task pekerjaan
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={submitEdit} className="space-y-4 py-2">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label className="text-navy-700 mb-1.5">
                    Kode <span className="text-red-500">*</span>
                  </Label>
                  <Input
                    {...editForm.register("code")}
                    className={cn("rounded-xl border-warm-200", editForm.formState.errors.code && "border-red-400")}
                  />
                  <FormError message={editForm.formState.errors.code?.message} />
                </div>
                <div>
                  <Label className="text-navy-700 mb-1.5">Status</Label>
                  <Controller
                    name="status"
                    control={editForm.control}
                    render={({ field }) => (
                      <Select
                        value={field.value}
                        onValueChange={field.onChange}
                      >
                        <SelectTrigger className="rounded-xl border-warm-200">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {statusOptions.map((opt) => (
                            <SelectItem key={opt.value} value={opt.value}>
                              {opt.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  />
                  <FormError message={editForm.formState.errors.status?.message} />
                </div>
              </div>
              <div>
                <Label className="text-navy-700 mb-1.5">
                  Nama Task <span className="text-red-500">*</span>
                </Label>
                <Input
                  {...editForm.register("name")}
                  className={cn("rounded-xl border-warm-200", editForm.formState.errors.name && "border-red-400")}
                />
                <FormError message={editForm.formState.errors.name?.message} />
              </div>
              <div>
                <Label className="text-navy-700 mb-1.5">Deskripsi</Label>
                <Textarea
                  {...editForm.register("description")}
                  rows={3}
                  className="rounded-xl border-warm-200"
                />
                <FormError message={editForm.formState.errors.description?.message} />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label className="text-navy-700 mb-1.5">Tanggal Mulai</Label>
                  <Controller
                    name="startDate"
                    control={editForm.control}
                    render={({ field }) => (
                      <DatePicker
                        date={field.value ? new Date(field.value) : undefined}
                        onSelect={(date) => field.onChange(date ? format(date, "yyyy-MM-dd") : undefined)}
                        className="rounded-xl border-warm-200"
                      />
                    )}
                  />
                </div>
                <div>
                  <Label className="text-navy-700 mb-1.5">
                    Tanggal Selesai
                  </Label>
                  <Controller
                    name="dueDate"
                    control={editForm.control}
                    render={({ field }) => (
                      <DatePicker
                        date={field.value ? new Date(field.value) : undefined}
                        onSelect={(date) => field.onChange(date ? format(date, "yyyy-MM-dd") : undefined)}
                        className="rounded-xl border-warm-200"
                      />
                    )}
                  />
                </div>
              </div>

              <div className="border-t border-warm-100 pt-4 mt-2">
                <Label className="text-navy-900 font-semibold text-xs uppercase tracking-wider mb-3 block">
                  Realisasi Target & Bukti
                </Label>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label className="text-navy-700 mb-1.5 text-xs">Jumlah Target</Label>
                    <Input
                      type="number"
                      {...editForm.register("jumlahTarget")}
                      placeholder="0"
                      className="rounded-xl border-warm-200"
                    />
                  </div>
                  <div>
                    <Label className="text-navy-700 mb-1.5 text-xs">Satuan</Label>
                    <Controller
                      name="satuanTarget"
                      control={editForm.control}
                      render={({ field }) => (
                        <Select value={field.value} onValueChange={field.onChange}>
                          <SelectTrigger className="rounded-xl border-warm-200">
                            <SelectValue placeholder="Pilih satuan" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="DOKUMEN">Dokumen</SelectItem>
                            <SelectItem value="KEGIATAN">Kegiatan</SelectItem>
                            <SelectItem value="LAPORAN">Laporan</SelectItem>
                            <SelectItem value="ORANG">Orang</SelectItem>
                          </SelectContent>
                        </Select>
                      )}
                    />
                  </div>
                </div>
                <div className="mt-3">
                  <Label className="text-navy-700 mb-1.5 text-xs">URL Bukti Dukung (Link Drive/Laporan)</Label>
                  <Input
                    {...editForm.register("buktiUrl")}
                    placeholder="https://..."
                    className="rounded-xl border-warm-200"
                  />
                  <FormError message={editForm.formState.errors.buktiUrl?.message} />
                </div>
              </div>

              {updateMutation.isError && (
                <p className="text-sm text-red-600 bg-red-50 p-3 rounded-lg">
                  Gagal mengubah task. Silakan coba lagi.
                </p>
              )}

              <DialogFooter>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setEditOpen(false)}
                >
                  Batal
                </Button>
                <Button type="submit" disabled={isSubmitting}>
                  {isSubmitting && (
                    <Loader2 className="h-4 w-4 animate-spin mr-2" />
                  )}
                  Simpan Perubahan
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>

        {/* Delete Dialog */}
        <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
          <DialogContent className="sm:max-w-md rounded-2xl">
            <DialogHeader>
              <DialogTitle className="text-red-600">Hapus Task</DialogTitle>
              <DialogDescription>
                Apakah Anda yakin ingin menghapus task{" "}
                <strong>{selectedTask?.name}</strong>? Tindakan ini tidak dapat
                dibatalkan.
              </DialogDescription>
            </DialogHeader>
            {deleteMutation.isError && (
              <p className="text-sm text-red-600 bg-red-50 p-3 rounded-lg">
                Gagal menghapus task. Silakan coba lagi.
              </p>
            )}
            <DialogFooter>
              <Button
                variant="ghost"
                onClick={() => setDeleteOpen(false)}
                disabled={isSubmitting}
              >
                Batal
              </Button>
              <Button
                variant="destructive"
                onClick={submitDelete}
                disabled={isSubmitting}
              >
                {isSubmitting && (
                  <Loader2 className="h-4 w-4 animate-spin" />
                )}
                Hapus
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </AppShell>
  );
}
