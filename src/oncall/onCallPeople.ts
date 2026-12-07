/**
 * Who is on call, read the same way by every on-call view.
 *
 * Every view reads the people through here, so the lists (`activeShifts`,
 * `nextShifts`) are always read first and the deprecated single-person keys only
 * when a list is absent. The keys leave the API on 8 March 2027.
 *
 * No Raycast imports: this module is plain data in, plain data out.
 */
import type {
  ActiveShift,
  LayerSummary,
  MyOnCallState,
  NextShift,
  OnCallNext,
  OnCallNow,
  OnCallUser,
  Positioned,
  SchedulePositionNaming,
  ScheduleSummary,
} from "../api/oncallTypes";

type Person = Pick<OnCallUser, "firstName" | "lastName"> & { _id?: string };

/** Everyone on call now, in position order. */
export function activeShiftsOf(onCallNow: OnCallNow | undefined): ActiveShift[] {
  if (!onCallNow) return [];
  if (Array.isArray(onCallNow.activeShifts)) return onCallNow.activeShifts;
  return onCallNow.activeShift ? [onCallNow.activeShift] : [];
}

/** Everyone on call next, in position order. */
export function nextShiftsOf(onCallNext: OnCallNext | undefined): NextShift[] {
  if (!onCallNext) return [];
  if (Array.isArray(onCallNext.nextShifts)) return onCallNext.nextShifts;
  return onCallNext.nextShift ? [onCallNext.nextShift] : [];
}

const isNamed = (label: string | null | undefined): label is string => Boolean(label && label.trim());

// How many people a layer puts on call at once; an unpopulated layer (an id) says nothing.
const concurrencyOf = (layer: LayerSummary | string): number =>
  typeof layer === "string" ? 1 : (layer.concurrency ?? 1);

/**
 * Whether a view names the positions: the schedule has more than one, or names
 * one. A schedule with one unnamed position shows its person as it always has.
 */
export function showsPositions(entries: Positioned[], schedule?: SchedulePositionNaming): boolean {
  const entryNamesAPosition = entries.some((entry) => (entry.position ?? 0) > 0 || isNamed(entry.positionLabel));
  if (entryNamesAPosition || !schedule) return entryNamesAPosition;

  const positions = schedule.positions ?? [];
  const hasSeveralPositions = positions.length > 1 || (schedule.layers ?? []).some((layer) => concurrencyOf(layer) > 1);
  const namesAPosition =
    positions.some((position) => isNamed(position.positionLabel)) || (schedule.positionLabels ?? []).some(isNamed);

  return hasSeveralPositions || namesAPosition;
}

/** "Primary", or "Position 2" for an unnamed position 1. */
export function positionNameOf(entry: Positioned): string {
  return isNamed(entry.positionLabel) ? entry.positionLabel.trim() : `Position ${(entry.position ?? 0) + 1}`;
}

/** The person an entry puts on call: a shift's `user`, or a calendar entry's own names. */
export function personOf(entry: ActiveShift | NextShift): Person | undefined {
  if (entry.user) return entry.user;
  const calendarEntry: Partial<NextShift> = entry;
  if (!calendarEntry.firstName && !calendarEntry.lastName) return undefined;
  return { _id: calendarEntry.userId, firstName: calendarEntry.firstName, lastName: calendarEntry.lastName };
}

export function fullNameOf(person: Person | undefined): string {
  return [person?.firstName, person?.lastName].filter(Boolean).join(" ");
}

/**
 * The first names of everyone on call, each person once, in position order:
 * "Ada, Grace". The text the API sent as `usernameOfOnCallPerson`. Null when
 * nobody is on call.
 */
export function firstNamesOf(entries: Array<ActiveShift | NextShift>): string | null {
  const firstNamesByPerson = new Map<string, string>();
  for (const entry of entries) {
    const person = personOf(entry);
    if (!person?.firstName) continue;
    const personKey = person._id ?? person.firstName;
    if (!firstNamesByPerson.has(personKey)) firstNamesByPerson.set(personKey, person.firstName);
  }
  return firstNamesByPerson.size > 0 ? [...firstNamesByPerson.values()].join(", ") : null;
}

/**
 * "Primary: Ada Lovelace" when the view names positions, else "Ada Lovelace".
 * A compact view asks for the first name only: "Primary: Ada".
 */
export function describeEntry(
  entry: ActiveShift | NextShift,
  withPositions: boolean,
  nameStyle: "full" | "first" = "full",
): string {
  const person = personOf(entry);
  const name = (nameStyle === "first" ? person?.firstName : fullNameOf(person)) || "Unknown User";
  return withPositions ? `${positionNameOf(entry)}: ${name}` : name;
}

/** The schedule's id, whether the response sent an id or the populated schedule. */
export function scheduleIdOf(schedule: string | ScheduleSummary | undefined): string | undefined {
  return typeof schedule === "string" ? schedule : schedule?._id;
}

/** The entry of a person among the people on call, when they are one of them. */
export function entryOf(userId: string, entries: ActiveShift[]): ActiveShift | undefined {
  return entries.find((entry) => entry.user?._id === userId);
}

/**
 * The person's own shift on a schedule: `activeOncallShifts` first, else their
 * entry among the schedule's people on call.
 */
export function myShiftOn(
  scheduleId: string,
  userId: string,
  myState: MyOnCallState | undefined,
  scheduleEntries: ActiveShift[],
): ActiveShift | undefined {
  const fromMyShifts = myState?.activeOncallShifts?.find((shift) => scheduleIdOf(shift.oncall) === scheduleId);
  return fromMyShifts ?? entryOf(userId, scheduleEntries);
}

/**
 * Whether the person is on call now. `isCurrentlyOncall` is the API's verdict
 * after cooldown and out-of-office stand-ins; without it, any of their own
 * active shifts counts.
 */
export function isUserOnCall(myState: MyOnCallState | undefined): boolean {
  if (typeof myState?.isCurrentlyOncall === "boolean") return myState.isCurrentlyOncall;
  return (myState?.activeOncallShifts?.length ?? 0) > 0;
}
