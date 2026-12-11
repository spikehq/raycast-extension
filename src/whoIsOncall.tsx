import { List, Icon, showToast, Toast, ActionPanel, Action } from "@raycast/api";
import { useCachedPromise } from "@raycast/utils";
import api from "./api";
import OncallViewPage from "./components/OncallViewPage";
import AddOverride from "./addOverride";
import shortcut from "./config/shortcut";
import config from "./config";
import type { ActiveShift, OnCallUser, Profile, ScheduleSummary } from "./api/oncallTypes";
import { fullNameOf, positionNameOf, scheduleIdOf, showsPositions } from "./oncall/onCallPeople";

/** A shift of this list: its person and its schedule are populated. */
type Shift = Omit<ActiveShift, "oncall"> & { oncall?: ScheduleSummary };

/**
 * The shifts grouped by schedule, each schedule's people in position order. The
 * schedules keep the order the API listed them in, so a list of one-person
 * schedules reads exactly as the API sent it.
 */
function groupedBySchedule(shifts: Shift[]): Shift[][] {
  const shiftsBySchedule = new Map<string, Shift[]>();
  for (const shift of shifts) {
    const scheduleId = scheduleIdOf(shift.oncall) ?? "";
    shiftsBySchedule.set(scheduleId, [...(shiftsBySchedule.get(scheduleId) ?? []), shift]);
  }
  return [...shiftsBySchedule.values()].map((scheduleShifts) =>
    [...scheduleShifts].sort((some, other) => (some.position ?? 0) - (other.position ?? 0)),
  );
}

function getFullName(user?: OnCallUser | null): string {
  return fullNameOf(user ?? undefined) || "Unknown User";
}

function getAvatarSource(profile?: Profile | null): string | Icon {
  if (!profile?.baseUrl || !profile.avatar) return Icon.Person;
  return `${profile.baseUrl}${profile.avatar}`;
}

function ShiftListItem({ shift, withPositions }: { shift: Shift; withPositions: boolean }) {
  if (!shift.user || !shift.oncall) return null;

  const avatarSource = getAvatarSource(shift.user.profile);
  const fullName = getFullName(shift.user);
  const positionName = withPositions ? positionNameOf(shift) : undefined;

  return (
    <List.Item
      icon={{ source: avatarSource }}
      title={fullName}
      subtitle={shift.user.email || "No email"}
      accessories={[...(positionName ? [{ tag: positionName }] : []), { text: shift?.oncall?.name || "Unknown" }]}
      keywords={[fullName, shift.user.email, shift?.oncall?.name, positionName].filter((keyword): keyword is string =>
        Boolean(keyword),
      )}
      actions={
        <ActionPanel>
          <Action.Push title="Show Details" icon={Icon.Info} target={<OncallViewPage oncallId={shift.oncall._id} />} />
          {config?.spike && (
            <Action.Open
              icon={Icon.Globe}
              title="Open in Spike"
              target={`${config.spike}/on-calls/${shift?.oncall?._id}`}
            />
          )}
          <Action.Push
            shortcut={shortcut.ADD_OVERRIDE}
            title="Add Override"
            icon={Icon.Person}
            target={<AddOverride oncallId={shift?.oncall?._id} />}
          />
        </ActionPanel>
      }
    />
  );
}

export default function WhoIsOncall() {
  const {
    data: activeShifts = [],
    isLoading,
    error,
  } = useCachedPromise(
    async () => {
      try {
        const response = await api.oncall.getActiveSchedules();
        return (response || []) as Shift[];
      } catch (err) {
        const error = err instanceof Error ? err : new Error("An unknown error occurred");
        await showToast({
          style: Toast.Style.Failure,
          title: "Failed to fetch on-call schedules",
          message: error.message,
        });
        throw error;
      }
    },
    [],
    {
      initialData: [] as Shift[],
      keepPreviousData: true,
      onError: (error) => {
        console.error("Error fetching active schedules:", error);
      },
    },
  );

  if (error) {
    return (
      <List>
        <List.EmptyView
          icon={Icon.XmarkCircle}
          title="Error"
          description={error instanceof Error ? error.message : "Failed to load on-call schedules"}
        />
      </List>
    );
  }
  const validShifts = activeShifts.filter((shift) => shift?.user && shift?.oncall);
  const shiftsBySchedule = groupedBySchedule(validShifts);

  return (
    <List navigationTitle="Current On-Call Members" searchBarPlaceholder="Search by on-call name" isLoading={isLoading}>
      <List.Section
        title="Current On-Call Members"
        subtitle={validShifts.length > 0 ? `${validShifts.length} members` : undefined}
      >
        {shiftsBySchedule.flatMap((scheduleShifts) => {
          const withPositions = showsPositions(scheduleShifts, scheduleShifts[0].oncall);
          return scheduleShifts.map((shift, index) => (
            <ShiftListItem
              key={shift._id ?? `${scheduleIdOf(shift.oncall)}-${index}`}
              shift={shift}
              withPositions={withPositions}
            />
          ));
        })}
      </List.Section>
    </List>
  );
}
