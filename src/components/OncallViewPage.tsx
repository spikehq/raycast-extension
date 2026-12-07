import { Action, ActionPanel, Color, Detail, Icon } from "@raycast/api";
import { useMemo } from "react";
import { useCachedPromise } from "@raycast/utils";
import api from "../api";
import moment from "moment-timezone";
import config from "../config";
import type { ActiveShift, NextShift, ScheduleDetail, SpectrumEntry } from "../api/oncallTypes";
import { activeShiftsOf, describeEntry, nextShiftsOf, positionNameOf, showsPositions } from "../oncall/onCallPeople";

interface FetchedData {
  spectrum: SpectrumEntry[];
  oncall?: ScheduleDetail;
  onCallNow: ActiveShift[];
  onCallNext: NextShift[];
}

export default function OncallViewPage({ oncallId }: { oncallId: string }) {
  const fetchOncallData = async (id: string): Promise<FetchedData> => {
    const [spectrumResponse, oncallResponse, nextOncallResponse] = await Promise.all([
      api.oncall.getOncallSpectrum(id, {
        start: moment().toISOString(),
        end: moment().add(14, "days").toISOString(),
      }),
      api.oncall.getOncall(id),
      api.oncall.getWhoIsOncallNext(id),
    ]);

    return {
      spectrum: spectrumResponse.spectrum ?? [],
      oncall: oncallResponse.oncall,
      onCallNow: activeShiftsOf(oncallResponse),
      onCallNext: nextShiftsOf(nextOncallResponse),
    };
  };

  const { data, isLoading } = useCachedPromise<typeof fetchOncallData, [string]>(fetchOncallData, [oncallId]);

  // One answer for the whole page: a schedule that names its positions names them everywhere
  const withPositions = useMemo(
    () => (data ? showsPositions([...data.onCallNow, ...data.onCallNext, ...data.spectrum], data.oncall) : false),
    [data],
  );

  const shiftsDividedByDay = useMemo(() => {
    if (!data) return {};

    return data.spectrum.reduce((acc: Record<string, SpectrumEntry[]>, shift: SpectrumEntry) => {
      const day = moment(shift.start).format("dddd, Do MMMM");
      if (!acc[day]) {
        acc[day] = [];
      }
      acc[day].push(shift);
      return acc;
    }, {});
  }, [data]);

  function createMarkdown(): string {
    if (!data) return "";

    return `
# ${data.spectrum.length > 0 ? data.spectrum[0].oncallName : "Oncall Schedule"}

${Object.entries(shiftsDividedByDay)
  .map(
    ([day, shifts]) => `
### ${day}
${(shifts as SpectrumEntry[]).map(createLayerMarkdown).join("\n")}
---
`,
  )
  .join("\n")}
    `.trim();
  }

  function createLayerMarkdown(shift: SpectrumEntry): string {
    const title = withPositions ? `${shift.title} · ${positionNameOf(shift)}` : shift.title;
    return `\`${moment(shift.start).format("h:mm A")}\` - \`${moment(shift.end).format("h:mm A")}\`  ${title} \n`;
  }

  const metadata = useMemo(() => {
    if (!data || data.onCallNow.length === 0) return null;

    const describe = (entry: ActiveShift | NextShift) => describeEntry(entry, withPositions);

    return (
      <Detail.Metadata>
        <Detail.Metadata.TagList title="Current on-call">
          {data.onCallNow.map((entry, index) => (
            <Detail.Metadata.TagList.Item key={`now-${index}`} color={Color.Green} text={describe(entry)} />
          ))}
        </Detail.Metadata.TagList>
        {data.onCallNext.length === 1 && (
          <Detail.Metadata.Label title="Next on-call" text={describe(data.onCallNext[0])} />
        )}
        {data.onCallNext.length > 1 && (
          <Detail.Metadata.TagList title="Next on-call">
            {data.onCallNext.map((entry, index) => (
              <Detail.Metadata.TagList.Item key={`next-${index}`} text={describe(entry)} />
            ))}
          </Detail.Metadata.TagList>
        )}
        <Detail.Metadata.Label
          title="Members"
          text={`${data.oncall?.users.length ?? 0} ${data.oncall?.users.length === 1 ? "member" : "members"}`}
        />
        <Detail.Metadata.Label
          title="Layers"
          text={`${data.oncall?.layers.length ?? 0} ${data.oncall?.layers.length === 1 ? "layer" : "layers"}`}
        />
      </Detail.Metadata>
    );
  }, [data, withPositions]);

  return (
    <Detail
      navigationTitle={`${data?.oncall ? data.oncall.name : "Oncall"}`}
      markdown={createMarkdown()}
      metadata={metadata}
      isLoading={isLoading}
      actions={
        <ActionPanel>
          <Action.Open icon={Icon.Globe} title="Open in Spike" target={`${config!.spike}/on-calls/${oncallId}`} />
        </ActionPanel>
      }
    />
  );
}
