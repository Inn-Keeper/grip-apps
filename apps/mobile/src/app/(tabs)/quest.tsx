import { useState } from "react";
import { Alert, FlatList, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { STATUSES, isDue, todayDDMMYYYY } from "@grip/core/contacts";
import { buildFunnelSummary } from "@grip/core/funnel";
import { t } from "@grip/core/i18n";
import { useLocale } from "@/lib/useLocale";
import { alpha, font, layout, useTheme } from "@/theme";
import { Button, HeaderAction, Screen, ScreenHeader } from "@/components/ui";
import type { Contact } from "@grip/core/api";
import { ContactCard } from "@/components/contacts/ContactCard";
import { ContactForm, EMPTY_CONTACT_FORM } from "@/components/contacts/ContactForm";
import { QuestFunnel } from "@/components/contacts/QuestFunnel";
import { ImportModal } from "@/components/contacts/import/ImportModal";
import { ledgerImport } from "@/lib/api";
import {
  useAddRetroMutation,
  useContactStoriesQuery,
  useContactsQuery,
  useDeleteContactMutation,
  useDeleteRetroMutation,
  useSaveContactMutation,
  useStatusEventsQuery,
} from "@/queries/contacts";
import { useScores } from "@/lib/useScores";
import { useSavedBoardsQuery } from "@/queries/board";
import { toScoredBoards } from "@grip/core/readiness";

export default function QuestScreen() {
  const { colors, tints } = useTheme();
  const locale = useLocale();
  const insets = useSafeAreaInsets();
  const [editing, setEditing] = useState<Contact | null>(null);
  const [retroFor, setRetroFor] = useState<string | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [importMessage, setImportMessage] = useState("");

  const { data: contacts, error } = useContactsQuery();
  const saveMutation = useSaveContactMutation();
  const deleteMutation = useDeleteContactMutation();
  const addRetroMutation = useAddRetroMutation();
  const deleteRetroMutation = useDeleteRetroMutation();

  const { data: statusEvents = [] } = useStatusEventsQuery();
  const { data: stories = null } = useContactStoriesQuery();
  const { scores, loaded: scoresLoaded } = useScores();
  const { data: savedBoards } = useSavedBoardsQuery();
  const scoredBoards = savedBoards ? toScoredBoards(savedBoards) : null;
  const funnel = buildFunnelSummary(contacts ?? [], statusEvents);
  const sorted = [...(contacts ?? [])].sort((a, b) => Number(isDue(b)) - Number(isDue(a)));
  const dueCount = funnel.due;

  const confirmDelete = (contact: Contact) =>
    Alert.alert(t("contacts.deleteTitle"), t("contacts.deleteMessage", { name: contact.name }), [
      { text: t("common.cancel"), style: "cancel" },
      {
        text: t("common.delete"),
        style: "destructive",
        onPress: () => contact.id && deleteMutation.mutate(contact.id),
      },
    ]);

  // The form stays open until the save lands, so a failure keeps the draft.
  const handleSave = (form: Contact) => {
    if (!form.name.trim() || saveMutation.isPending) return;
    saveMutation.mutate({ ...form, date: form.date || todayDDMMYYYY() }, { onSuccess: () => setEditing(null) });
  };
  const openForm = (contact: Contact | null) => {
    saveMutation.reset();
    setEditing(contact);
  };
  const toggleRetro = (id: string | null) => {
    addRetroMutation.reset();
    setRetroFor(id);
  };

  const advanceStatus = (contact: Contact) => {
    const next = STATUSES[STATUSES.indexOf(contact.status) + 1];
    if (next)
      saveMutation.mutate({
        action: "advance",
        id: contact.id!,
        from: contact.status,
        status: next,
        date: todayDDMMYYYY(),
      });
  };

  const clearNextAction = (contact: Contact) => saveMutation.mutate({ action: "clearFollowup", id: contact.id! });

  if (editing) {
    return (
      <Screen key={locale}>
        <ContactForm
          initial={editing}
          saving={saveMutation.isPending}
          error={saveMutation.error ? t("quest.saveError", { message: saveMutation.error.message }) : null}
          onSave={handleSave}
          onCancel={() => openForm(null)}
        />
      </Screen>
    );
  }

  return (
    <Screen key={locale}>
      {importOpen && (
        <ImportModal
          contacts={contacts ?? []}
          onClose={() => setImportOpen(false)}
          onImported={(count) => setImportMessage(t("quest.importDone", { count }))}
        />
      )}
      <ScreenHeader
        title={t("tabs.quest")}
        subtitle={t("screen.questSubtitle")}
        right={
          <HeaderAction
            icon="contact"
            label={t("contacts.addContact")}
            onPress={() => openForm({ ...EMPTY_CONTACT_FORM, date: todayDDMMYYYY() })}
          />
        }
      >
        {ledgerImport && (
          <Button
            label={t("quest.importButton")}
            variant="ghost"
            onPress={() => {
              setImportMessage("");
              setImportOpen(true);
            }}
          />
        )}
        {!!importMessage && (
          <Text
            accessibilityLiveRegion="polite"
            style={{
              color: colors.accentBright,
              fontSize: font.size.body,
            }}
          >
            {importMessage}
          </Text>
        )}
      </ScreenHeader>
      <FlatList
        data={sorted}
        keyExtractor={(contact) => contact.id!}
        contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: insets.bottom + layout.tabBarClearance }}
        ListHeaderComponent={
          <View style={{ gap: 12 }}>
            {error && (
              <Text
                style={{
                  color: colors.dangerBright,
                  fontSize: font.size.body,
                }}
              >
                {t("contacts.loadError", { message: error.message })}
              </Text>
            )}

            <QuestFunnel summary={funnel} />

            {dueCount > 0 && (
              <View
                style={{
                  padding: 12,
                  backgroundColor: tints.dangerSoft,
                  borderWidth: 1,
                  borderColor: alpha(colors.danger, 0.38),
                  borderRadius: 10,
                }}
              >
                <Text
                  style={{
                    color: colors.dangerBright,
                    fontSize: font.size.body,
                    fontWeight: "600",
                  }}
                >
                  {t("contacts.dueBanner", { count: dueCount, plural: dueCount > 1 ? "s" : "" })}
                </Text>
              </View>
            )}
          </View>
        }
        // No entrance animation: the list remounts after an edit and refetches mid-spring,
        // which can leave a card stuck invisible at its starting frame.
        renderItem={({ item }) => (
          <ContactCard
            contact={item}
            stories={stories}
            answers={scoresLoaded ? scores.answers : null}
            boards={scoredBoards}
            retroFormOpen={retroFor === item.id}
            onEdit={() => openForm(item)}
            onDelete={() => confirmDelete(item)}
            onAdvance={() => advanceStatus(item)}
            onClearAction={() => clearNextAction(item)}
            retroSaving={addRetroMutation.isPending}
            retroError={
              addRetroMutation.error ? t("quest.saveError", { message: addRetroMutation.error.message }) : null
            }
            onToggleRetroForm={() => toggleRetro(retroFor === item.id ? null : item.id!)}
            onAddRetro={(retro) => {
              if (addRetroMutation.isPending) return;
              addRetroMutation.mutate({ contactId: item.id!, retro }, { onSuccess: () => setRetroFor(null) });
            }}
            onDeleteRetro={(retroId) => deleteRetroMutation.mutate(retroId)}
          />
        )}
      />
    </Screen>
  );
}
