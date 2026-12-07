import { List, Icon, showToast, Toast, ActionPanel, Action, Color } from "@raycast/api";
import { useCachedPromise } from "@raycast/utils";
import api from "./api";
import OncallViewPage from "./components/OncallViewPage";
import AddOverride from "./addOverride";
import moment from "moment-timezone";
import shortcut from "./config/shortcut";
import config from "./config";
import type { ActiveShift, MyOnCallState, ScheduleListItem } from "./api/oncallTypes";
import {
  activeShiftsOf,
  describeEntry,
  entryOf,
  firstNamesOf,
  fullNameOf,
  isUserOnCall,
  myShiftOn,
  personOf,
  positionNameOf,
  showsPositions,
} from "./oncall/onCallPeople";

interface User {
  _id: string;
}

interface ApiResponse {
  user: User;
  oncalls: ScheduleListItem[];
  myOnCallState?: MyOnCallState;
}

/**
 * Everyone on call on a listed schedule, in position order. A list without
 * `activeShifts` falls back to the schedule's active shift.
 */
const onCallNowOn = (schedule: ScheduleListItem): ActiveShift[] =>
  activeShiftsOf({
    activeShifts: schedule.activeShifts,
    activeShift: schedule.activeShift ?? schedule.shifts?.find((shift) => shift.active),
  });

const isOnCallOn = (schedule: ScheduleListItem, user: User): boolean =>
  entryOf(user._id, onCallNowOn(schedule)) !== undefined;

// "Ada is on-call", or with positions "Primary: Ada, Secondary: Grace"
function othersOnCallText(others: ActiveShift[], withPositions: boolean): string {
  if (others.length === 0) return "";
  if (withPositions) return others.map((entry) => describeEntry(entry, true, "first")).join(", ");
  const firstNames = firstNamesOf(others);
  if (!firstNames) return "";
  return `${firstNames} ${others.length > 1 ? "are" : "is"} on-call`;
}

function ScheduleItem({
  schedule,
  user,
  myOnCallState,
}: {
  schedule: ScheduleListItem;
  user: User;
  myOnCallState?: MyOnCallState;
}) {
  const onCallNow = onCallNowOn(schedule);
  const withPositions = showsPositions(onCallNow, schedule);
  const myEntry = entryOf(user._id, onCallNow);
  const myShift = myEntry ? myShiftOn(schedule._id, user._id, myOnCallState, onCallNow) : undefined;
  const others = onCallNow.filter((entry) => entry !== myEntry);
  const othersText = othersOnCallText(others, withPositions);

  const accessories: List.Item.Accessory[] = myEntry
    ? [
        {
          tag: {
            value: withPositions ? `You are on-call · ${positionNameOf(myEntry)}` : "You are on-call",
            color: Color.Green,
          },
        },
        ...(othersText ? [{ text: othersText }] : []),
      ]
    : [{ text: othersText }];

  const peopleOnCall = onCallNow.map((entry) => fullNameOf(personOf(entry))).filter(Boolean);

  return (
    <List.Item
      keywords={[schedule.name || "", ...peopleOnCall]}
      title={schedule.name || "Unknown"}
      subtitle={myShift?.end ? `Ends at ${moment(myShift.end).format("h:mm A, Do MMMM")}` : ""}
      accessories={accessories}
      actions={
        <ActionPanel>
          <Action.Push title="Show Details" icon={Icon.Info} target={<OncallViewPage oncallId={schedule._id} />} />
          <Action.Open icon={Icon.Globe} title="Open in Spike" target={`${config!.spike}/on-calls/${schedule._id}`} />
          <Action.Push
            title="Add Override"
            shortcut={shortcut.ADD_OVERRIDE}
            icon={Icon.Person}
            target={<AddOverride oncallId={schedule._id} />}
          />
        </ActionPanel>
      }
    />
  );
}

export default function MyOncalls() {
  const { data, isLoading, error } = useCachedPromise<() => Promise<ApiResponse>>(
    async () => {
      try {
        const [oncallsResponse, userResponse, myOnCallResponse] = await Promise.all([
          api.oncall.getMyOncalls(),
          api.users.getUser(),
          api.oncall.amIOncall(),
        ]);

        return {
          oncalls: oncallsResponse.oncalls,
          user: userResponse,
          myOnCallState: myOnCallResponse.oncallData,
        };
      } catch (err) {
        const errorMessage = err instanceof Error ? err.message : "An unexpected error occurred";
        await showToast({
          style: Toast.Style.Failure,
          title: "Failed to fetch on-call schedules",
          message: errorMessage,
        });
        throw err;
      }
    },
    [],
    {
      onError: (err) => {
        console.error("Error fetching oncall data:", err);
      },
    },
  );

  if (error) {
    return (
      <List>
        <List.EmptyView
          icon={Icon.XMarkCircle}
          title="Error"
          description={error instanceof Error ? error.message : "Failed to load oncall data"}
        />
      </List>
    );
  }

  const user = data?.user;
  const myOncalls = data?.oncalls || [];
  const isOnCall = isUserOnCall(data?.myOnCallState);

  return (
    <List
      navigationTitle={isOnCall ? "You are oncall" : "You are not oncall"}
      searchBarPlaceholder="Search user..."
      isLoading={isLoading}
    >
      <List.Section title="My Oncalls">
        {user &&
          myOncalls
            .filter((schedule) => isOnCallOn(schedule, user))
            .map((schedule, index) => (
              <ScheduleItem
                key={`${schedule._id}-${index}`}
                schedule={schedule}
                user={user}
                myOnCallState={data?.myOnCallState}
              />
            ))}
        {user &&
          myOncalls
            .filter((schedule) => !isOnCallOn(schedule, user))
            .map((schedule, index) => (
              <ScheduleItem
                key={`${schedule._id}-${index}`}
                schedule={schedule}
                user={user}
                myOnCallState={data?.myOnCallState}
              />
            ))}
      </List.Section>
    </List>
  );
}
