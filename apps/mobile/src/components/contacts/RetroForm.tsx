import { useState } from "react";
import { Text, TextInput, View } from "react-native";
import { extractTechsFromText } from "@grip/core/techMatch";
import { categories } from "@grip/core/prepData";
import { t } from "@grip/core/i18n";
import { alpha, font, useTheme } from "@/theme";
import { FormActions } from "@/components/FormActions";
import { Field, Pill, useInputStyle, multilineStyle } from "@/components/ui";

const ALL_TECHS: string[] = categories.flatMap((c: { items: { tech: string }[] }) => c.items.map((item) => item.tech));

export const EMPTY_RETRO = {
  round: "",
  questions: "",
  wentWell: "",
  toImprove: "",
  struggledTechs: [] as string[],
};

type RetroFormProps = {
  saving: boolean;
  error: string | null;
  onSave: (retro: typeof EMPTY_RETRO) => void;
  onCancel: () => void;
};

export function RetroForm({ saving, error, onSave, onCancel }: RetroFormProps) {
  const inputStyle = useInputStyle();
  const { colors } = useTheme();
  const [form, setForm] = useState({ ...EMPTY_RETRO });
  // Techs manually toggled off — struggles are detected from the retro text,
  // and everything detected counts unless the user opts a tech out.
  const [excluded, setExcluded] = useState<string[]>([]);
  const set = (field: keyof typeof EMPTY_RETRO) => (value: string) =>
    setForm((current) => ({ ...current, [field]: value }));

  const detected = extractTechsFromText(`${form.questions}\n${form.toImprove}`, ALL_TECHS).map(
    (d: { tech: string }) => d.tech,
  );
  const struggledTechs = detected.filter((tech) => !excluded.includes(tech));
  const toggleTech = (tech: string) =>
    setExcluded((current) => (current.includes(tech) ? current.filter((item) => item !== tech) : [...current, tech]));

  return (
    <View
      pointerEvents={saving ? "none" : "auto"}
      style={{
        padding: 12,
        backgroundColor: colors.well,
        borderWidth: 1,
        borderColor: alpha(colors.accent, 0.38),
        borderRadius: 10,
        gap: 8,
      }}
    >
      <Field label={t("retro.round")}>
        <TextInput
          style={inputStyle}
          value={form.round}
          onChangeText={set("round")}
          placeholder={t("retro.roundPlaceholder")}
          placeholderTextColor={colors.textFaint}
          autoFocus
        />
      </Field>
      <Field label={t("retro.questions")}>
        <TextInput
          style={[inputStyle, multilineStyle]}
          value={form.questions}
          onChangeText={set("questions")}
          multiline
        />
      </Field>
      <Field label={t("retro.wentWell")}>
        <TextInput
          style={[inputStyle, multilineStyle]}
          value={form.wentWell}
          onChangeText={set("wentWell")}
          multiline
        />
      </Field>
      <Field label={t("retro.toImprove")}>
        <TextInput
          style={[inputStyle, multilineStyle]}
          value={form.toImprove}
          onChangeText={set("toImprove")}
          multiline
        />
      </Field>
      {detected.length > 0 && (
        <Field label={t("retro.struggled")}>
          <View
            style={{
              flexDirection: "row",
              flexWrap: "wrap",
              gap: 6,
            }}
          >
            {detected.map((tech) => (
              <Pill
                key={tech}
                label={tech}
                active={!excluded.includes(tech)}
                onPress={() => toggleTech(tech)}
              />
            ))}
          </View>
          <Text
            style={{
              fontSize: font.size.label,
              color: colors.textFaint,
              marginTop: 4,
            }}
          >
            {t("retro.struggledHint")}
          </Text>
        </Field>
      )}
      <FormActions
        canSave
        saveLabel={t("contacts.saveRetro")}
        saving={saving}
        error={error}
        dirty={JSON.stringify(form) !== JSON.stringify(EMPTY_RETRO)}
        onSave={() => onSave({ ...form, struggledTechs })}
        onCancel={onCancel}
      />
    </View>
  );
}
