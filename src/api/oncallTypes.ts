/**
 * The on-call shapes the extension reads from the Spike API.
 *
 * A schedule can put several people on call at once, each in a position (0-based
 * in the API, shown as "Position 1", or by the schedule's names such as
 * "Primary"). Responses list everyone in position order as `activeShifts` and
 * `nextShifts`. The single-person keys `activeShift` and `nextShift` are
 * deprecated and leave every response on 8 March 2027, so they are typed only
 * as the fallback for an API that does not send the lists yet.
 * `usernameOfOnCallPerson` is not typed at all: names are built from
 * `activeShifts`.
 */

export interface Profile {
  baseUrl?: string;
  avatar?: string;
}

export interface OnCallUser {
  _id: string;
  firstName?: string;
  lastName?: string;
  email?: string;
  profile?: Profile | null;
}

/** Where an entry sits among the people on call at the same time. */
export interface Positioned {
  /** 0-based: position 0 is "Position 1". Absent on shifts from before positions existed. */
  position?: number;
  /** The position's name, such as "Primary". `null` when nothing names it. */
  positionLabel?: string | null;
}

/** What a schedule says about its positions, wherever a response carries it. */
export interface SchedulePositionNaming {
  /** The schedule's positions (`GET /oncall` only). */
  positions?: Positioned[];
  /** The schedule's own names for its positions, by index. "" leaves one unnamed. */
  positionLabels?: string[];
  /** Populated layers say how many people each puts on call; unpopulated ones are ids. */
  layers?: Array<LayerSummary | string>;
}

export interface LayerSummary {
  _id: string;
  concurrency?: number;
}

export interface ScheduleSummary extends SchedulePositionNaming {
  _id: string;
  name?: string;
}

/** One person on call now, covering their position (personal modes already applied). */
export interface ActiveShift extends Positioned {
  _id?: string;
  user?: OnCallUser | null;
  /** The schedule: an id, or populated where the response says so. */
  oncall?: string | ScheduleSummary;
  start?: string;
  end?: string;
  active?: boolean;
}

/** One person on call next: a calendar entry, so the names sit on the entry itself. */
export interface NextShift extends Positioned {
  userId?: string;
  firstName?: string;
  lastName?: string;
  email?: string;
  user?: OnCallUser | null;
  startTimeInUTC?: string;
  endTimeInUTC?: string;
}

/** Who is on call now, as any response carries it. */
export interface OnCallNow {
  activeShifts?: ActiveShift[];
  /** Deprecated: removed on 8 March 2027. Read only when `activeShifts` is absent. */
  activeShift?: ActiveShift | null;
}

/** Who is on call next: `GET /oncall/:id/who-is-on-call-next`. */
export interface OnCallNext {
  nextShifts?: NextShift[];
  /** Deprecated: removed on 8 March 2027. Read only when `nextShifts` is absent. */
  nextShift?: NextShift;
}

/** A schedule as `GET /oncall` lists it. */
export interface ScheduleListItem extends ScheduleSummary, OnCallNow {
  /** The schedule's shifts; the active ones are the fallback when no `activeShifts` came. */
  shifts?: ActiveShift[];
}

export interface ScheduleListResponse {
  oncalls: ScheduleListItem[];
}

/** A schedule as `GET /oncall/:id` shows it. */
export interface ScheduleDetail extends SchedulePositionNaming {
  _id: string;
  name: string;
  users: OnCallUser[];
  layers: Array<LayerSummary | string>;
}

export interface ScheduleDetailResponse extends OnCallNow {
  oncall?: ScheduleDetail;
}

export interface SpectrumEntry extends Positioned {
  oncallName: string;
  id: string;
  title: string;
  start: string;
  end: string;
}

export interface SpectrumResponse {
  spectrum: SpectrumEntry[];
}

/** The person's own on-call state: `GET /oncall-data`. */
export interface MyOnCallState {
  /** Whether they are on call now, after cooldown and out-of-office stand-ins. */
  isCurrentlyOncall?: boolean;
  /** Every shift they are on call for now, each naming its schedule and position. */
  activeOncallShifts?: ActiveShift[];
}

export interface MyOnCallResponse {
  success?: boolean;
  oncallData?: MyOnCallState;
}
