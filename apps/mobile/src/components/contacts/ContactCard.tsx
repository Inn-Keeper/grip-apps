import { useState } from "react";
import { Linking, Text, TouchableOpacity, View } from "react-native";
import { STATUSES, STATUS_STYLES, isDue } from "@grip/core/contacts";
import { t } from "@grip/core/i18n";
import { alpha, font, useTheme } from "@/theme";
import { BrandIcon } from "@/components/BrandIcon";
import { Badge, MiniButton, Section } from "@/components/ui";
import type { Contact } from "@grip/core/api";
import { RetroForm, EMPTY_RETRO } from "./RetroForm";
import { StoryMatchSection, type StoryItem } from "./StoryMatchSection";
import { PrepPlanSection } from "./PrepPlanSection";

type ContactCardProps = {
  contact: Contact;
  stories: StoryItem[] | null;
  answers: Record<string, { correct: number; wrong: number }> | null;
  boards: { topology: number; talkGrade: number | null }[] | null;
  retroFormOpen: boolean;
  retroSaving: boolean;
  retroError: string | null;
  onEdit: () => void;
  onDelete: () => void;
  onAdvance: () => void;
  onClearAction: () => void;
  onToggleRetroForm: () => void;
  onAddRetro: (retro: typeof EMPTY_RETRO) => void;
  onDeleteRetro: (retroId: string) => void;
};

export function ContactCard({
  contact,
  stories,
  answers,
  boards,
  retroFormOpen,
  retroSaving,
  retroError,
  onEdit,
  onDelete,
  onAdvance,
  onClearAction,
  onToggleRetroForm,
  onAddRetro,
  onDeleteRetro,
}: ContactCardProps) {
  const { colors, shadow, tints, dataColor } = useTheme();
  const [showRetros, setShowRetros] = useState(false);
  const status = STATUS_STYLES[contact.status] ?? STATUS_STYLES.Contacted;
  const nextStatus = STATUSES[STATUSES.indexOf(contact.status) + 1];
  const due = isDue(contact);
  const retros = contact.retros ?? [];

  return (
    <View
      style={{
        backgroundColor: colors.surface,
        borderWidth: 1,
        borderColor: due ? alpha(colors.danger, 0.5) : colors.borderSoft,
        boxShadow: shadow.card,
        borderRadius: 14,
        padding: 16,
        gap: 8,
      }}
    >
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 8,
          flexWrap: "wrap",
        }}
      >
        <Badge
          label={t(`enum.status.${contact.status}` as Parameters<typeof t>[0])}
          color={dataColor(status.color)}
        />
        {!!contact.date && (
          <Text
            style={{
              fontSize: font.size.label,
              color: colors.textFaint,
            }}
          >
            {contact.date}
          </Text>
        )}
        <View
          style={{
            flexDirection: "row",
            gap: 6,
            marginLeft: "auto",
          }}
        >
          {nextStatus && (
            <MiniButton
              label={`→ ${t(`enum.status.${nextStatus}` as Parameters<typeof t>[0])}`}
              color={dataColor(STATUS_STYLES[nextStatus].color)}
              onPress={onAdvance}
            />
          )}
          <MiniButton
            label={t("contacts.addRetro")}
            color={colors.accentBright}
            onPress={onToggleRetroForm}
          />
        </View>
      </View>

      <Text
        style={{
          fontSize: font.size.bodyLg,
          fontWeight: "600",
          color: colors.textBright,
        }}
      >
        {contact.name}
      </Text>

      {!!contact.role &&
        (contact.link ? (
          <TouchableOpacity onPress={() => Linking.openURL(contact.link)}>
            <Text
              style={{
                fontSize: font.size.body,
                color: colors.accentBright,
              }}
            >
              {contact.role} ↗
            </Text>
          </TouchableOpacity>
        ) : (
          <Text
            style={{
              fontSize: font.size.body,
              color: colors.text,
            }}
          >
            {contact.role}
          </Text>
        ))}

      {!!contact.note && (
        <Text
          style={{
            fontSize: font.size.smallLg,
            color: colors.textDim,
          }}
        >
          {contact.note}
        </Text>
      )}

      {!!contact.nextAction && (
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 8,
            padding: 10,
            backgroundColor: due ? tints.dangerSoft : tints.warningSoft,
            borderWidth: 1,
            borderColor: due ? alpha(colors.danger, 0.38) : alpha(colors.warning, 0.25),
            borderRadius: 8,
          }}
        >
          <BrandIcon
            name={due ? "warning" : "calendar"}
            color={due ? colors.dangerBright : colors.warningBright}
            size={15}
          />
          <Text
            style={{
              flex: 1,
              fontSize: font.size.smallLg,
              color: due ? colors.dangerBright : colors.warningBright,
            }}
          >
            {due ? "DUE · " : ""}
            {contact.nextAction}
            {!!contact.nextActionDate && ` · ${contact.nextActionDate}`}
          </Text>
          <MiniButton
            label={t("common.done")}
            color={due ? colors.dangerBright : colors.warningBright}
            onPress={onClearAction}
          />
        </View>
      )}

      {contact.status === "Interviewing" && contact.postingTechs.length > 0 && (
        <PrepPlanSection
          contact={contact}
          answers={answers}
          stories={stories}
          boards={boards}
        />
      )}

      <StoryMatchSection stories={stories ?? []} />

      <View
        style={{
          flexDirection: "row",
          gap: 8,
          justifyContent: "flex-end",
        }}
      >
        {retros.length > 0 && (
          <MiniButton
            label={`${t("contacts.retros", { count: retros.length })} ${showRetros ? "Collapse" : "Expand"}`}
            color={colors.textDim}
            onPress={() => setShowRetros((value) => !value)}
          />
        )}
        <MiniButton
          label={t("common.edit")}
          color={colors.textDim}
          onPress={onEdit}
        />
        <MiniButton
          label={t("common.delete")}
          color={colors.danger}
          onPress={onDelete}
        />
      </View>

      {showRetros &&
        retros.map((retro) => (
          <View
            key={retro.id}
            style={{
              padding: 12,
              backgroundColor: colors.well,
              borderWidth: 1,
              borderColor: colors.border,
              borderRadius: 8,
              gap: 6,
            }}
          >
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 8,
              }}
            >
              <Text
                style={{
                  fontSize: font.size.small,
                  fontWeight: "700",
                  color: colors.text,
                  flex: 1,
                }}
              >
                {retro.round || t("retro.round")}
              </Text>
              <Text
                style={{
                  fontSize: font.size.label,
                  color: colors.textFaint,
                }}
              >
                {retro.date}
              </Text>
              <MiniButton
                label={t("contacts.removeRetro")}
                color={colors.textFaint}
                onPress={() => onDeleteRetro(retro.id)}
              />
            </View>
            <Section
              label={t("contacts.questionsAsked")}
              text={retro.questions}
            />
            <Section
              label={t("retro.wentWell")}
              text={retro.wentWell}
            />
            <Section
              label={t("retro.toImprove")}
              text={retro.toImprove}
            />
            <Section
              label={t("retro.struggled")}
              text={retro.struggledTechs.join(", ")}
            />
          </View>
        ))}

      {retroFormOpen && (
        <RetroForm
          saving={retroSaving}
          error={retroError}
          onSave={onAddRetro}
          onCancel={onToggleRetroForm}
        />
      )}
    </View>
  );
}
