import { useState } from "react";
import { groupStoriesByCompetency } from "@grip/core/stories";
import { alpha, colors, font } from "../lib/tokens";
import { BrandIcon } from "../components/BrandIcon";
import { t } from "@grip/core/i18n";

const competencyName = (key: string) => t(`enum.competency.${key}` as Parameters<typeof t>[0]);

export type Story = { id?: string; title: string; competency: string };

export function StoryMatchSection({ stories }: { stories: Story[] }) {
  const [open, setOpen] = useState(false);
  const grouped = groupStoriesByCompetency(stories);
  const covered = grouped.filter((g) => g.stories.length > 0);
  const gaps = grouped.filter((g) => g.stories.length === 0);

  return (
    <div style={{ marginTop: 10 }}>
      <button
        onClick={() => setOpen((v) => !v)}
        style={{
          padding: "4px 10px",
          background: "transparent",
          border: `1px solid ${colors.borderSoft}`,
          borderRadius: 8,
          color: colors.textDim,
          fontSize: font.size.label,
          fontWeight: 600,
          cursor: "pointer",
          display: "inline-flex",
          alignItems: "center",
          gap: 5,
        }}
      >
        <BrandIcon
          name="story"
          color={colors.textDim}
          size={12}
        />
        {t("quest.storyMatch", { covered: covered.length, total: grouped.length })}
        <BrandIcon
          name={open ? "arrowUp" : "arrowDown"}
          color={colors.textDim}
          size={11}
        />
      </button>

      {open && (
        <div
          style={{
            marginTop: 8,
            padding: "10px 12px",
            background: colors.well,
            border: `1px solid ${colors.borderSoft}`,
            borderRadius: 8,
            display: "flex",
            flexDirection: "column",
            gap: 8,
          }}
        >
          {covered.map((g) => (
            <div key={g.competency}>
              <span
                style={{
                  display: "inline-block",
                  padding: "2px 8px",
                  background: alpha(g.color, 0.13),
                  borderRadius: 12,
                  color: g.color,
                  fontSize: font.size.caption,
                  fontWeight: 700,
                  letterSpacing: "0.05em",
                  marginBottom: 4,
                }}
              >
                {competencyName(g.competency).toUpperCase()}
              </span>
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: 2,
                  paddingLeft: 4,
                }}
              >
                {g.stories.map((s) => (
                  <span
                    key={s.id ?? s.title}
                    style={{
                      fontSize: font.size.small,
                      color: colors.text,
                    }}
                  >
                    · {s.title}
                  </span>
                ))}
              </div>
            </div>
          ))}
          {gaps.length > 0 && (
            <div
              style={{
                marginTop: 4,
                display: "flex",
                flexWrap: "wrap",
                gap: 4,
              }}
            >
              {gaps.map((g) => (
                <span
                  key={g.competency}
                  style={{
                    padding: "2px 8px",
                    background: alpha(colors.textFaint, 0.08),
                    borderRadius: 12,
                    color: colors.textFaint,
                    fontSize: font.size.caption,
                    fontWeight: 600,
                  }}
                >
                  {t("quest.noStory", { competency: competencyName(g.competency) })}
                </span>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
