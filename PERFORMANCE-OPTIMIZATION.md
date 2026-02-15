# Performance Optimization Todo List

> **Status**: 🔄 In Progress
> **Created**: 2026-02-12
> **Estimated Impact**: 40-60% faster initial load, 30-50% smaller bundles
> **Total Tasks**: 28

---

## 📊 Quick Stats

- [ ] **Phase 1 - Quick Wins**: 0/7 completed
- [ ] **Phase 2 - Server Components**: 0/8 completed
- [ ] **Phase 3 - Caching Strategy**: 0/7 completed
- [ ] **Phase 4 - Advanced**: 0/6 completed

---

## 🚀 Phase 1: Quick Wins (1-2 days)

**Goal**: Immediate improvements with minimal risk
**Priority**: 🔴 High

### Loading States

- [ ] **1.1** Create `src/app/(dashboard)/loading.tsx`
  - Skeleton for dashboard layout
  - Stat cards skeleton
  - Impact: Instant feedback on navigation

- [ ] **1.2** Create `src/app/(dashboard)/task/loading.tsx`
  - Table skeleton with 5-10 rows
  - Filter skeleton
  - Impact: Better UX on task page

- [ ] **1.3** Create `src/app/(dashboard)/iku/loading.tsx`
  - Stats + table skeleton
  - Impact: Consistent loading experience

- [ ] **1.4** Create `src/app/(dashboard)/proyek/loading.tsx`
  - Project grid/list skeleton
  - Impact: Smooth transitions

### Metadata & SEO

- [ ] **1.5** Add metadata to `src/app/(dashboard)/dashboard/page.tsx`
  ```tsx
  export const metadata = {
    title: 'Dashboard | CaKEP',
    description: 'Ringkasan capaian kinerja periode berjalan',
  };
  ```

- [ ] **1.6** Add metadata to all CRUD pages (task, iku, rk-ketua, etc.)
  - task/page.tsx
  - iku/page.tsx
  - rk-ketua/page.tsx
  - rk-anggota/page.tsx
  - iki-anggota/page.tsx
  - proyek/page.tsx
  - tim/page.tsx
  - pegawai/page.tsx

### Sidebar Optimization

- [ ] **1.7** Move Ketua Tim check to session or add caching
  - **Option A**: Add to JWT session in `src/infrastructure/auth/auth.config.ts`
  - **Option B**: Use React Query with staleTime in Sidebar component
  - Impact: -92% API calls

---

## 🔄 Phase 2: Server Components Migration (3-5 days)

**Goal**: Convert client-heavy pages to server components
**Priority**: 🔴 Critical

### AppShell Refactoring

- [ ] **2.1** Create `src/presentation/components/layout/app-shell-server.tsx`
  - Server component wrapper
  - No state, only layout structure

- [ ] **2.2** Create `src/presentation/components/layout/app-shell-client.tsx`
  - Client component for mobile sidebar state
  - Header + MobileSidebar only

- [ ] **2.3** Update `src/presentation/components/layout/app-shell.tsx`
  - Remove "use client" directive
  - Compose server + client components

- [ ] **2.4** Test AppShell changes across all pages
  - Verify no regressions
  - Check mobile sidebar still works
  - Impact: -25-35% bundle size

### Convert Pages to Server Components

- [ ] **2.5** Convert `src/app/(dashboard)/dashboard/page.tsx`
  - Remove "use client"
  - Keep as static with demo data (OK for now)
  - Add route segment config if needed

- [ ] **2.6** Convert `src/app/(dashboard)/iku/page.tsx`
  - Create server component wrapper
  - Create separate client component for CRUD dialogs
  - Fetch data server-side
  - Pass initial data to client component

- [ ] **2.7** Convert `src/app/(dashboard)/task/page.tsx`
  - Server component for data fetching
  - Client component for filters + CRUD
  - Use searchParams for filters

- [ ] **2.8** Test converted pages
  - Verify functionality unchanged
  - Check data fetching works
  - Measure bundle size improvement

---

## ⚡ Phase 3: Caching Strategy (2-3 days)

**Goal**: Implement comprehensive caching to reduce load
**Priority**: 🔴 High

### Route Segment Configuration

- [ ] **3.1** Add caching config to static pages
  ```tsx
  // For semi-static pages
  export const revalidate = 3600; // 1 hour
  ```
  - Apply to: dashboard, tim, pegawai (if read-only)

- [ ] **3.2** Add dynamic config to CRUD pages
  ```tsx
  export const dynamic = 'force-dynamic';
  ```
  - Apply to: task, iku, rk-ketua, rk-anggota, iki-anggota, proyek

### API Route Caching

- [ ] **3.3** Add cache headers to GET endpoints
  - `src/app/api/v1/iku/route.ts`
  - `src/app/api/v1/tim/route.ts`
  - `src/app/api/v1/pegawai/route.ts`
  - Other GET routes with stable data
  ```tsx
  return NextResponse.json(data, {
    headers: {
      'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=7200',
    },
  });
  ```

- [ ] **3.4** Implement tag-based revalidation
  - Add tags to fetch() calls in server components
  - Use revalidateTag() in mutations

- [ ] **3.5** Create server-side data fetching utilities
  - `src/shared/lib/server-api.ts`
  - Functions with built-in caching
  - Replace client-side API calls

### Server Actions for Mutations

- [ ] **3.6** Create Server Actions for task mutations
  - `src/app/(dashboard)/task/actions.ts`
  - createTask, updateTask, deleteTask
  - Use revalidatePath/revalidateTag

- [ ] **3.7** Test caching strategy
  - Verify cache hits/misses
  - Check revalidation works
  - Measure response time improvement

---

## 🎯 Phase 4: Advanced Optimizations (1-2 days)

**Goal**: Fine-tune performance with advanced techniques
**Priority**: 🟡 Medium

### Code Splitting

- [ ] **4.1** Add dynamic imports to dialog components
  ```tsx
  const CreateTaskDialog = dynamic(() => import('./create-task-dialog'), {
    loading: () => <DialogSkeleton />,
  });
  ```
  - Apply to all CRUD dialogs (task, iku, rk-ketua, etc.)

- [ ] **4.2** Lazy load heavy components
  - Charts (if added in future)
  - Rich text editors (if added)
  - Impact: -10-15% initial bundle

### Parallel Data Fetching

- [ ] **4.3** Use Promise.all in server components with multiple fetches
  ```tsx
  const [tasks, ikiList, projects] = await Promise.all([
    fetchTasks(),
    fetchIKIList(),
    fetchProjects(),
  ]);
  ```
  - Apply to dashboard page
  - Apply to pages with multiple data sources
  - Impact: -50% data fetching time

### API Client Enhancement

- [ ] **4.4** Fix `src/shared/lib/api-client.ts` for SSR compatibility
  ```tsx
  const baseUrl = typeof window !== 'undefined'
    ? window.location.origin
    : process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
  ```

- [ ] **4.5** Add request deduplication
  - Prevent duplicate parallel requests
  - Use React cache() or similar

### React 19 Features

- [ ] **4.6** Implement 'use cache' directive for data fetching
  ```tsx
  'use cache';
  export async function getTasks(filters) {
    // Automatically cached
  }
  ```
  - Apply to frequently called functions

---

## 📈 Measurement & Validation

### Before Implementation

- [ ] **M.1** Run Lighthouse audit (baseline)
  - Record: Performance, LCP, TBT, CLS scores

- [ ] **M.2** Measure bundle sizes
  ```bash
  npm run build
  # Record client bundle sizes
  ```

- [ ] **M.3** Test API response times
  - Use browser DevTools Network tab
  - Record average response times

### After Each Phase

- [ ] **M.4** Run Lighthouse after Phase 1
- [ ] **M.5** Run Lighthouse after Phase 2
- [ ] **M.6** Run Lighthouse after Phase 3
- [ ] **M.7** Run Lighthouse after Phase 4

### Final Validation

- [ ] **M.8** Compare before/after metrics
- [ ] **M.9** Test on slow 3G connection
- [ ] **M.10** Verify all features still work
- [ ] **M.11** Document final improvements

---

## 🎯 Priority This Week

**Week 1 Focus** (Highest ROI):

1. ✅ **Task 1.7** - Cache Ketua Tim check (easiest win)
2. ✅ **Tasks 1.1-1.4** - Add all loading states (best UX)
3. ✅ **Tasks 2.1-2.4** - Split AppShell (biggest impact)
4. ✅ **Task 2.5** - Convert dashboard to server component (learn pattern)

**Week 2 Focus**:

5. ✅ **Tasks 2.6-2.8** - Convert remaining pages
6. ✅ **Tasks 3.1-3.3** - Implement basic caching
7. ✅ **Task 4.3** - Add parallel fetching

---

## 📋 Checklist Summary

### By Priority

**🔴 Critical (Do First)**:
- [ ] AppShell refactoring (Tasks 2.1-2.4)
- [ ] Convert pages to server components (Tasks 2.5-2.8)
- [ ] Add loading states (Tasks 1.1-1.4)
- [ ] Implement caching (Tasks 3.1-3.5)

**🟡 High Impact**:
- [ ] Sidebar optimization (Task 1.7)
- [ ] Metadata exports (Tasks 1.5-1.6)
- [ ] Server Actions (Tasks 3.6-3.7)
- [ ] Parallel fetching (Task 4.3)

**🟢 Nice to Have**:
- [ ] Code splitting (Tasks 4.1-4.2)
- [ ] API client fixes (Tasks 4.4-4.5)
- [ ] React 19 features (Task 4.6)

---

## 📊 Expected Results

| Metric | Before | After | Target |
|--------|--------|-------|--------|
| Initial Bundle | ~350KB | ~210KB | -40% |
| TTFB | 200-400ms | 50-150ms | -60% |
| LCP | 1.5-2.5s | 0.8-1.2s | -50% |
| Time to Interactive | 2-3s | 1-1.5s | -45% |
| Lighthouse Score | ~60-70 | ~90-95 | +30pts |

---

## 🚨 Important Notes

1. **Test After Each Phase**: Don't accumulate changes
2. **Backup Before Starting**: Create git branch `feature/performance-optimization`
3. **Monitor Bundle Size**: Run `npm run build` frequently
4. **User Sessions**: Some changes may require re-login
5. **Database**: Caching strategies depend on data freshness requirements

---

## 📚 Resources

- [Next.js Server Components](https://nextjs.org/docs/app/building-your-application/rendering/server-components)
- [Next.js Caching](https://nextjs.org/docs/app/building-your-application/caching)
- [React 19 Caching](https://react.dev/reference/react/cache)
- [Loading UI and Streaming](https://nextjs.org/docs/app/building-your-application/routing/loading-ui-and-streaming)

---

**Last Updated**: 2026-02-12
**Next Review**: After Phase 1 completion
