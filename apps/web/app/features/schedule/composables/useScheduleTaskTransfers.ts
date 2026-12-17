import { ref } from "vue";
import {
  workTasksControllerCandidates,
  workTasksControllerList,
} from "@indiebar/api-client/work-tasks";
import { useIdentityFlow } from "~/features/identity/composables/useIdentityFlow";
import { requestApi } from "~/utils/api-response";
import type { ScheduleValue } from "./useSchedule";

type Cell = {
  membershipId: string;
  date: string;
  value: ScheduleValue;
  taskTransfers?: Array<{ taskId: string; memberId: string | null }>;
};
type Transfer = { taskId: string; title: string; memberId: string | undefined };
export function useScheduleTaskTransfers(
  companyId: string,
  venueId: string,
  canManageTasks: boolean,
) {
  const identity = useIdentityFlow();
  const visible = ref(false);
  const transfers = ref<Transfer[]>([]);
  const candidates = ref<Array<{ id: string; label: string }>>([]);
  let resolve: ((accepted: boolean) => void) | undefined;

  async function prepare(cells: Cell[]): Promise<Cell[] | null> {
    const removed = cells.filter((c) => c.value.kind !== "SHIFT");
    if (!removed.length || !canManageTasks) return cells;
    const tasks = await requestApi(
      workTasksControllerList(companyId, venueId, { credentials: "include" }, identity.apiFetch),
    );
    const affected = removed.flatMap((cell) =>
      tasks
        .filter(
          (t) =>
            t.status === "OPEN" &&
            t.assignment === "MEMBERS" &&
            t.dueDate.slice(0, 10) === cell.date &&
            t.recipients.some((r) => r.memberId === cell.membershipId && !r.completedAt),
        )
        .map((t) => ({ cell, task: t })),
    );
    if (!affected.length) return cells;
    const members = await requestApi(
      workTasksControllerCandidates(
        companyId,
        venueId,
        { credentials: "include" },
        identity.apiFetch,
      ),
    );
    candidates.value = (
      members as Array<{ id: string; user: { profile: { fullName: string } | null } }>
    ).map((m) => ({ id: m.id, label: m.user.profile?.fullName ?? m.id }));
    transfers.value = affected.map(({ task }) => ({
      taskId: task.id,
      title: task.title,
      memberId: undefined,
    }));
    visible.value = true;
    const accepted = await new Promise<boolean>((done) => {
      resolve = done;
    });
    if (!accepted) return null;
    return cells.map((cell) => ({
      ...cell,
      taskTransfers: affected
        .filter((a) => a.cell === cell)
        .map(({ task }) => ({
          taskId: task.id,
          memberId:
            transfers.value.find((t) => t.taskId === task.id)?.memberId === "none"
              ? null
              : (transfers.value.find((t) => t.taskId === task.id)?.memberId ?? null),
        })),
    }));
  }
  function finish(accepted: boolean) {
    visible.value = false;
    resolve?.(accepted);
    resolve = undefined;
  }
  return { visible, transfers, candidates, prepare, finish };
}
