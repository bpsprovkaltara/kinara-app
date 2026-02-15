import { useQuery } from "@tanstack/react-query";
import { apiGet } from "@/shared/lib/api-client";

interface UnitKerjaData {
  id: string;
  code: string;
  name: string;
  level: number;
}

const unitKerjaKeys = {
  all: ["unit-kerja"] as const,
  lists: () => [...unitKerjaKeys.all, "list"] as const,
  list: (organizationId?: string) =>
    [...unitKerjaKeys.lists(), organizationId] as const,
};

export function useUnitKerjaList(organizationId?: string) {
  return useQuery({
    queryKey: unitKerjaKeys.list(organizationId),
    queryFn: () =>
      apiGet<UnitKerjaData[]>(
        "/unit-kerja",
        organizationId ? { organizationId } : undefined
      ),
    enabled: !!organizationId,
  });
}
