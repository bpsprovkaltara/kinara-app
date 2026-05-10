# Fix Aktivitas Update Bugs — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fix 4 bugs in the Aktivitas update flow so that nullable fields can be cleared, jumlahTarget empty stays null, completedAt auto-sets on DONE, and select "Tidak ada" sends null not undefined.

**Architecture:** Fix threads through every layer bottom-up: DTO → Zod schema → Prisma repo → use case → route handler → UI. The root cause is conflating "field omitted from PATCH" (no-op) with "field explicitly cleared" (set to NULL). The fix uses `null` as the sentinel for "clear this field" and `undefined` for "don't touch".

**Tech Stack:** TypeScript, Zod, Prisma, Next.js 15 App Router, React Hook Form + Controller.

---

## File Map

| File | Change |
|------|--------|
| `src/core/repositories/IAktivitasRepository.ts` | Allow `null` in `UpdateAktivitasDTO` for clearable fields |
| `src/shared/validations/aktivitas.validation.ts` | Zod schema: empty string/undefined → `null` for optional enum + date + number fields |
| `src/infrastructure/database/repositories/PrismaAktivitasRepository.ts` | `update()`: pass `null` to Prisma for cleared fields |
| `src/core/use-cases/aktivitas/UpdateAktivitas.ts` | Auto-set `completedAt` when status → DONE; clear when status ← DONE |
| `src/app/api/v1/aktivitas/[id]/route.ts` | Route: propagate `null` dates instead of collapsing to `undefined` |
| `src/app/(dashboard)/task/page.tsx` | UI: select `onChange` sends `null`; jumlahTarget empty → `null`; date empty → `null` |
| `src/app/(dashboard)/proyek/[id]/page.tsx` | Same UI fix for the lighter local-state form |

---

### Task 1: Fix UpdateAktivitasDTO to accept null for clearable fields

**Files:**
- Modify: `src/core/repositories/IAktivitasRepository.ts`

Context: `UpdateAktivitasDTO` currently only allows `T | undefined` for optional fields. `undefined` means "omit field from PATCH". We need `null` to mean "clear field to NULL in DB". Affected fields: `jenisAktivitas`, `jumlahTarget`, `satuanTarget`, `startDate`, `dueDate`, `completedAt`.

- [ ] **Step 1: Update DTO types**

Open `src/core/repositories/IAktivitasRepository.ts` and replace `UpdateAktivitasDTO`:

```typescript
export interface UpdateAktivitasDTO {
  code?: string;
  name?: string;
  description?: string;
  status?: string;
  jenisAktivitas?: string | null;
  jumlahTarget?: number | null;
  satuanTarget?: string | null;
  buktiUrl?: string;
  buktiFilePath?: string;
  startDate?: Date | null;
  dueDate?: Date | null;
  completedAt?: Date | null;
  sortOrder?: number;
}
```

- [ ] **Step 2: Type-check**

```bash
npm run type-check 2>&1 | grep -E "error|IAktivitas" | head -20
```

Expected: errors only in repo/route/use-case (not yet updated). Fix those in subsequent tasks.

---

### Task 2: Fix Zod validation schema

**Files:**
- Modify: `src/shared/validations/aktivitas.validation.ts`

Context: Three problems in `updateAktivitasSchema`:
1. `jenisAktivitas`/`satuanTarget`: `.optional()` — selecting "Tidak ada" sends `undefined` (omit) not `null` (clear). Need empty string or absent → `null`.
2. `jumlahTarget`: `z.coerce.number()` — empty string `""` coerces to `0`. Need `""` → `null`.
3. `startDate`/`dueDate`: `z.string().optional()` — empty string `""` stays as `""`, not `null`. Need `""` → `null`.

- [ ] **Step 1: Rewrite updateAktivitasSchema**

Replace the entire `updateAktivitasSchema` in `src/shared/validations/aktivitas.validation.ts`:

```typescript
export const updateAktivitasSchema = z
  .object({
    code: z
      .string()
      .max(50)
      .refine((v) => !v || /^AKT-\d{2,}$/.test(v), 'Code harus berformat AKT-XX')
      .optional(),
    name: z.string().min(1).max(500),
    description: z.string().max(2000).optional(),
    status: AktivitasStatusEnum,
    jenisAktivitas: JenisAktivitasEnum.nullable().optional(),
    jumlahTarget: z
      .preprocess(
        (v) => (v === '' || v === undefined ? undefined : v === null ? null : Number(v)),
        z.number().min(0).nullable().optional(),
      ),
    satuanTarget: SatuanTargetEnum.nullable().optional(),
    buktiUrl: z
      .string()
      .url('URL tidak valid')
      .max(2000)
      .optional()
      .or(z.literal(''))
      .transform((v) => (v === '' ? undefined : v)),
    buktiFilePath: z.string().max(500).optional(),
    startDate: z
      .string()
      .optional()
      .nullable()
      .transform((v) => (v === '' ? null : v ?? undefined)),
    dueDate: z
      .string()
      .optional()
      .nullable()
      .transform((v) => (v === '' ? null : v ?? undefined)),
    completedAt: z
      .string()
      .optional()
      .nullable()
      .transform((v) => (v === '' ? null : v ?? undefined)),
    sortOrder: z.number().optional(),
  })
  .partial();
```

- [ ] **Step 2: Update exported type**

`UpdateAktivitasInput` will be inferred from the new schema — no manual change needed, but verify:

```bash
npm run type-check 2>&1 | grep aktivitas.validation | head -10
```

Expected: no errors in this file.

---

### Task 3: Fix repository update() to propagate null to Prisma

**Files:**
- Modify: `src/infrastructure/database/repositories/PrismaAktivitasRepository.ts`

Context: `update()` uses `if (data.xxx !== undefined)` guards. This pattern correctly skips absent fields. But now that `null` means "clear", we need to pass `null` to Prisma for fields that are set to `null`. Prisma accepts `null` to set a column to NULL.

- [ ] **Step 1: Replace update() method**

In `PrismaAktivitasRepository.ts`, replace the `update()` method (lines 116–137):

```typescript
async update(id: string, data: UpdateAktivitasDTO): Promise<Aktivitas> {
  const updateData: any = {};
  if (data.code !== undefined) updateData.code = data.code;
  if (data.name !== undefined) updateData.name = data.name;
  if (data.description !== undefined) updateData.description = data.description;
  if (data.status !== undefined) updateData.status = data.status as StatusAktivitas;
  if (data.jenisAktivitas !== undefined)
    updateData.jenisAktivitas = data.jenisAktivitas as JenisAktivitas | null;
  if (data.jumlahTarget !== undefined) updateData.jumlahTarget = data.jumlahTarget;
  if (data.satuanTarget !== undefined)
    updateData.satuanTarget = data.satuanTarget as SatuanTarget | null;
  if (data.buktiUrl !== undefined) updateData.buktiUrl = data.buktiUrl || null;
  if (data.buktiFilePath !== undefined) updateData.buktiFilePath = data.buktiFilePath || null;
  if (data.startDate !== undefined) updateData.startDate = data.startDate;
  if (data.dueDate !== undefined) updateData.dueDate = data.dueDate;
  if (data.completedAt !== undefined) updateData.completedAt = data.completedAt;
  if (data.sortOrder !== undefined) updateData.sortOrder = data.sortOrder;

  const r = await this.prisma.aktivitas.update({
    where: { id },
    data: updateData,
  });
  return this.toDomain(r);
}
```

Key change: removed the `|| null` coercions for jenisAktivitas/satuanTarget (Prisma now gets the actual `null` from DTO directly) and removed spurious `|| null` for buktiUrl/buktiFilePath that caused unintentional clears when value was falsy string.

Wait — `buktiUrl` logic `data.buktiUrl || null`: if user sends `buktiUrl: ""`, it becomes `null`. That's fine for buktiUrl. But keep it as-is since buktiUrl is not in the bug report. Leave buktiUrl/buktiFilePath unchanged.

- [ ] **Step 2: Type-check**

```bash
npm run type-check 2>&1 | grep PrismaAktivitas | head -10
```

Expected: no errors.

---

### Task 4: Auto-set completedAt in UpdateAktivitas use case

**Files:**
- Modify: `src/core/use-cases/aktivitas/UpdateAktivitas.ts`

Context: Bug 3 — when form sets status to DONE, `completedAt` should automatically be set to now. When status changes away from DONE, `completedAt` should be cleared. This is business logic and belongs in the use case.

- [ ] **Step 1: Add completedAt auto-logic**

Replace `execute()` in `src/core/use-cases/aktivitas/UpdateAktivitas.ts`:

```typescript
async execute(req: UpdateAktivitasRequest): Promise<UpdateAktivitasResponse> {
  try {
    const existing = await this.repo.findById(req.id);
    if (!existing || existing.isDeleted) {
      return { success: false, error: 'Aktivitas tidak ditemukan' };
    }
    if (req.data.code && req.data.code !== existing.code) {
      const dup = await this.repo.codeExists(existing.kegiatanRKAnggotaId, req.data.code, req.id);
      if (dup) return { success: false, error: 'Kode aktivitas sudah dipakai' };
    }

    // Auto completedAt: set when DONE, clear when leaving DONE
    const newStatus = req.data.status ?? existing.status;
    if (req.data.completedAt === undefined) {
      if (newStatus === 'DONE' && !existing.completedAt) {
        req.data.completedAt = new Date();
      } else if (newStatus !== 'DONE' && existing.completedAt) {
        req.data.completedAt = null;
      }
    }

    const aktivitas = await this.repo.update(req.id, req.data);
    return { success: true, aktivitas };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to update aktivitas',
    };
  }
}
```

- [ ] **Step 2: Type-check**

```bash
npm run type-check 2>&1 | grep UpdateAktivitas | head -10
```

Expected: no errors (DTO now accepts `null` for completedAt).

---

### Task 5: Fix route handler to propagate null dates

**Files:**
- Modify: `src/app/api/v1/aktivitas/[id]/route.ts`

Context: The PATCH handler converts dates: `startDate: startDate ? new Date(startDate) : undefined`. If `startDate` is `null` (user cleared it), this evaluates to `undefined` (no-op), never reaching the DB. Fix: explicitly pass `null` when schema emits `null`.

- [ ] **Step 1: Fix date handling in PATCH**

Replace the PATCH handler's `result` block in `src/app/api/v1/aktivitas/[id]/route.ts`:

```typescript
export async function PATCH(request: NextRequest, { params }: Params) {
  try {
    const session = await auth();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const { id } = await params;
    const body = await request.json();
    const v = updateAktivitasSchema.safeParse(body);
    if (!v.success) {
      return NextResponse.json(
        { error: 'Validation failed', details: v.error.errors },
        { status: 400 },
      );
    }
    const repo = new PrismaAktivitasRepository(prisma);
    const useCase = new UpdateAktivitasUseCase(repo);
    const { startDate, dueDate, completedAt, ...rest } = v.data;
    const result = await useCase.execute({
      id,
      data: {
        ...rest,
        startDate:
          startDate === null ? null : startDate ? new Date(startDate) : undefined,
        dueDate:
          dueDate === null ? null : dueDate ? new Date(dueDate) : undefined,
        completedAt:
          completedAt === null ? null : completedAt ? new Date(completedAt) : undefined,
      },
    });
    if (!result.success) return NextResponse.json({ error: result.error }, { status: 400 });
    return NextResponse.json({ success: true, data: result.aktivitas?.toJSON() });
  } catch (error) {
    console.error('Error updating aktivitas:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
```

- [ ] **Step 2: Type-check**

```bash
npm run type-check 2>&1 | grep "aktivitas/\[id\]" | head -10
```

Expected: no errors.

---

### Task 6: Fix UI — task/page.tsx

**Files:**
- Modify: `src/app/(dashboard)/task/page.tsx`

Context: Three UI fixes needed:
1. `jenisAktivitas` and `satuanTarget` selects: `field.onChange(v === "" ? undefined : v)` → `field.onChange(v === "" ? null : v)` (2 places each: create form + edit form)
2. `jumlahTarget` input: `{...register("jumlahTarget")}` — when user clears input, HTML sends `""`. With `z.preprocess`, the schema now handles `""` → `undefined`. No UI change needed here (schema handles it), **but** we should use `setValueAs` in register to prevent the old coerce behavior at the RHF layer:
   - In the create form: `{...createForm.register("jumlahTarget", { setValueAs: (v) => (v === '' ? undefined : Number(v)) })}`
   - In the edit form: `{...editForm.register("jumlahTarget", { setValueAs: (v) => (v === '' ? null : Number(v)) })}`
3. `startDate`/`dueDate` in edit form: already use `register` which passes the raw string. The schema transform handles `""` → `null`. No extra UI change needed — the schema transform covers it.

- [ ] **Step 1: Fix jenisAktivitas select in create form (line ~562)**

Find:
```typescript
onValueChange={(v) =>
  field.onChange(v === "" ? undefined : v)
}
```
(inside the create form Controller for `jenisAktivitas`)

Replace with:
```typescript
onValueChange={(v) =>
  field.onChange(v === "" ? undefined : v)
}
```
Note: In create form, `undefined` is correct (we don't want to send `null` when creating — just omit). Leave create form as-is.

**Only the edit form** needs `null`. Find the edit form Controller for `jenisAktivitas` (around line 673):

```typescript
onValueChange={(v) =>
  field.onChange(v === "" ? undefined : v)
}
```

Replace with:
```typescript
onValueChange={(v) =>
  field.onChange(v === "" ? null : v)
}
```

- [ ] **Step 2: Fix satuanTarget select in edit form (around line 723)**

Find the edit form Controller for `satuanTarget`:
```typescript
onValueChange={(v) =>
  field.onChange(v === "" ? undefined : v)
}
```

Replace with:
```typescript
onValueChange={(v) =>
  field.onChange(v === "" ? null : v)
}
```

- [ ] **Step 3: Fix jumlahTarget register in edit form (around line 711)**

Find:
```typescript
{...editForm.register("jumlahTarget")}
```

Replace with:
```typescript
{...editForm.register("jumlahTarget", {
  setValueAs: (v) => (v === '' ? null : v === undefined ? undefined : Number(v)),
})}
```

This ensures RHF sends `null` (not `0`) to Zod when the input is cleared.

- [ ] **Step 4: Type-check**

```bash
npm run type-check 2>&1 | grep "task/page" | head -10
```

Expected: no errors. If `null` assignment to typed field causes error, it means `UpdateAktivitasInput` isn't reflecting the new nullable schema yet — recheck Task 2.

- [ ] **Step 5: Commit Tasks 1–6**

```bash
git add \
  src/core/repositories/IAktivitasRepository.ts \
  src/shared/validations/aktivitas.validation.ts \
  src/infrastructure/database/repositories/PrismaAktivitasRepository.ts \
  src/core/use-cases/aktivitas/UpdateAktivitas.ts \
  src/app/api/v1/aktivitas/[id]/route.ts \
  src/app/(dashboard)/task/page.tsx
git commit -m "fix(aktivitas): allow null clearing, fix jumlahTarget coerce, auto completedAt on DONE"
```

---

### Task 7: Fix proyek/[id]/page.tsx — same clearing bug

**Files:**
- Modify: `src/app/(dashboard)/proyek/[id]/page.tsx`

Context: The proyek detail page has a lighter local-state form for aktivitas (not react-hook-form). `handleEditAktivitas` sends `jenisAktivitas: (aktForm.jenisAktivitas as any) || undefined` — empty string → `undefined` (no-op, old value stays). Same issue as task/page.tsx.

- [ ] **Step 1: Fix handleEditAktivitas**

Find in `src/app/(dashboard)/proyek/[id]/page.tsx`:
```typescript
async function handleEditAktivitas() {
  if (!selectedAkt) return;
  try {
    await updateAktivitasMutation.mutateAsync({
      id: selectedAkt.id,
      name: aktForm.name,
      status: aktForm.status as any,
      dueDate: aktForm.dueDate || undefined,
      jenisAktivitas: (aktForm.jenisAktivitas as any) || undefined,
    });
    setEditAktivitasOpen(false);
  } catch {}
}
```

Replace with:
```typescript
async function handleEditAktivitas() {
  if (!selectedAkt) return;
  try {
    await updateAktivitasMutation.mutateAsync({
      id: selectedAkt.id,
      name: aktForm.name,
      status: aktForm.status as any,
      dueDate: aktForm.dueDate === '' ? null : aktForm.dueDate || undefined,
      jenisAktivitas: aktForm.jenisAktivitas === '' ? null : (aktForm.jenisAktivitas as any) || undefined,
    });
    setEditAktivitasOpen(false);
  } catch {}
}
```

- [ ] **Step 2: Fix handleAddAktivitas** (send `undefined` for empty — correct for create, no null needed)

No change needed for create — `undefined` correctly omits the field on create.

- [ ] **Step 3: Type-check + commit**

```bash
npm run type-check 2>&1 | grep "proyek/\[id\]" | head -10
git add src/app/(dashboard)/proyek/[id]/page.tsx
git commit -m "fix(proyek): send null instead of undefined when clearing jenisAktivitas/dueDate"
```

---

### Task 8: Manual smoke test

No automated test files exist for aktivitas update yet. Run a manual verification.

- [ ] **Step 1: Start dev server**

```bash
npm run dev
```

- [ ] **Step 2: Verify Bug 1 — null clearing**

1. Open `/task`, edit any aktivitas that has `jenisAktivitas` set
2. Change "Jenis Aktivitas" to "— Tidak ada —", save
3. Verify the field clears in the list (shows blank/empty)
4. API: `GET /api/v1/aktivitas/<id>` → `jenisAktivitas` should be `null`

- [ ] **Step 3: Verify Bug 2 — jumlahTarget empty**

1. Edit aktivitas with `jumlahTarget` = 5
2. Clear the input field, save
3. Verify `jumlahTarget` becomes `null` (not 0) in GET response

- [ ] **Step 4: Verify Bug 3 — auto completedAt**

1. Edit aktivitas, change status to DONE, save
2. GET response: `completedAt` should be a datetime string (not null)
3. Edit same aktivitas, change status back to TODO, save
4. GET response: `completedAt` should be `null`

- [ ] **Step 5: Verify Bug 4 — satuanTarget clear**

1. Edit aktivitas with `satuanTarget` = DOKUMEN
2. Change to "— Tidak ada —", save
3. GET response: `satuanTarget` should be `null`

---

## Self-Review

**Spec coverage:**
- Bug 1 (null clearing — jenisAktivitas, satuanTarget, startDate, dueDate): ✅ Tasks 1, 2, 3, 5, 6
- Bug 2 (jumlahTarget → 0): ✅ Tasks 2, 6 (schema preprocess + RHF setValueAs)
- Bug 3 (completedAt auto-set): ✅ Task 4 (use case logic)
- Bug 4 (select "Tidak ada" sends undefined): ✅ Tasks 6, 7 (null in onChange)

**Placeholder scan:** All steps have concrete code. No TBD/TODO.

**Type consistency:** `UpdateAktivitasDTO.completedAt?: Date | null` — use case sets `req.data.completedAt = new Date()` (Date) or `null` — matches. Route converts `completedAt: string | null | undefined` → `Date | null | undefined` — matches DTO.
