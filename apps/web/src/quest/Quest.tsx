import { useEffect, useState } from "react";
import { STATUSES, todayDDMMYYYY, isDue } from "@grip/core/contacts";
import { toScoredBoards } from "@grip/core/readiness";
import { buildFunnelSummary } from "@grip/core/funnel";
import { t } from "@grip/core/i18n";
import { colors, font } from "../lib/tokens";
import { WorkspaceLayout } from "../components/WorkspaceLayout";
import { miniBtn, workspaceFocusStyle } from "../components/fieldStyles";
import { ledgerImport } from "../lib/api";
import { ContactCard } from "./ContactCard";
import { ContactDetail } from "./ContactDetail";
import { ContactForm } from "./ContactForm";
import { QuestLeftRail } from "./QuestLeftRail";
import { QuestNextUp } from "./QuestNextUp";
import { QuestRightRail } from "./QuestRightRail";
import { RetroForm } from "./RetroForm";
import { EMPTY_FORM } from "./types";
import { ImportModal } from "./import/ImportModal";
import {
  useAddRetroMutation,
  useBoardsQuery,
  useContactStoriesQuery,
  useContactsQuery,
  useDeleteContactMutation,
  useDeleteRetroMutation,
  pipelineConfigured,
  usePipelineVelocityQuery,
  useSaveContactMutation,
  useScoresQuery,
  useStatusEventsQuery,
} from "./queries";
import type { Contact, Retro, ScoredBoard } from "./types";
import { scrollBehavior } from "../lib/motion";
import { ErrorBanner } from "../components/ErrorText";
import { mayLeave } from "../lib/useUnsavedGuard";

// The focused view (rule 8): a contact's detail, a form, or a retro, in place of the list.
type Focus =
  | { mode: "edit"; id: string; initial: Contact }
  | { mode: "detail" | "retro"; id: string }
  | { mode: "new" }
  | null;

export default function Quest() {
  const [focus, setFocusState] = useState<Focus>(null);
  const [filter, setFilter] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);
  // Confirmation after a change (rule 14); the contact a failed save belongs to (rule 13).
  const [notice, setNotice] = useState<{ id: number; text: string } | null>(null);
  const [touched, setTouched] = useState<string | null>(null);

  const { data: contacts = null, error: loadError } = useContactsQuery();
  const { data: stories = null } = useContactStoriesQuery();
  // The funnel falls back to contacts when events are missing; the heatmap needs the real state.
  const { data: statusEvents = [], isPending: statusEventsLoading, error: statusEventsError } = useStatusEventsQuery();
  const { data: velocity, error: velocityError, isFetching: velocityLoading } = usePipelineVelocityQuery();
  const { data: scores } = useScoresQuery();
  const { data: boards = null } = useBoardsQuery();
  const funnel = buildFunnelSummary(contacts ?? [], statusEvents);

  // Null while loading or failed, so readiness says "Unavailable" instead of 0.
  const scoredBoards: ScoredBoard[] | null = boards && toScoredBoards(boards);

  const saveMutation = useSaveContactMutation();
  const deleteMutation = useDeleteContactMutation();
  const retroAddMutation = useAddRetroMutation();
  const retroDeleteMutation = useDeleteRetroMutation();
  // A failed save belongs to the form it came from, not the next one opened.
  const setFocus = (next: Focus) => {
    if (!saveMutation.isPending) saveMutation.reset();
    if (!retroAddMutation.isPending) retroAddMutation.reset();
    setFocusState(next);
  };
  const mutationError =
    saveMutation.error || deleteMutation.error || retroAddMutation.error || retroDeleteMutation.error;
  const errorFor = (id: string | undefined) =>
    mutationError && touched === id ? t("quest.saveError", { message: mutationError.message }) : null;

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 2600);
    return () => window.clearTimeout(timer);
  }, [notice]);

  // Opening or leaving a focused view starts at the top of the page.
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: scrollBehavior() });
  }, [focus]);

  const announce = (text: string) => setNotice({ id: Date.now(), text });

  const handleSave = (form: Omit<Contact, "id" | "retros">) => {
    if (!form.name.trim() || saveMutation.isPending) return;
    const id = focus?.mode === "edit" ? focus.id : undefined;
    setTouched(id ?? "new");
    // The form stays open until the save lands, so a failure keeps the draft.
    saveMutation.mutate(
      { ...form, id, date: form.date || todayDDMMYYYY() },
      {
        onSuccess: () => {
          announce(t("quest.saved", { name: form.name }));
          setFocus(id ? { mode: "detail", id } : null);
        },
      },
    );
  };

  const handleDelete = (contact: Contact) => {
    if (!contact.id) return;
    if (!window.confirm(t("contacts.deleteMessage", { name: contact.name }))) return;
    setTouched(contact.id);
    deleteMutation.mutate(contact.id, { onSuccess: () => announce(t("quest.deleted", { name: contact.name })) });
    setFocus(null);
  };

  const handleAdvance = (contact: Contact) => {
    const next = STATUSES[STATUSES.indexOf(contact.status) + 1];
    if (!next) return;
    setTouched(contact.id ?? null);
    saveMutation.mutate(
      { action: "advance", id: contact.id!, from: contact.status, status: next, date: todayDDMMYYYY() },
      {
        onSuccess: () =>
          announce(
            t("quest.movedTo", { name: contact.name, status: t(`enum.status.${next}` as Parameters<typeof t>[0]) }),
          ),
      },
    );
  };

  const handleClearAction = (contact: Contact) => {
    setTouched(contact.id ?? null);
    saveMutation.mutate(
      { action: "clearFollowup", id: contact.id! },
      { onSuccess: () => announce(t("quest.actionDone", { name: contact.name })) },
    );
  };

  const handleAddRetro = (contact: Contact, retro: Omit<Retro, "id" | "date">) => {
    const contactId = contact.id;
    if (!contactId || retroAddMutation.isPending) return;
    setTouched(contactId);
    retroAddMutation.mutate(
      { contactId, retro },
      {
        onSuccess: () => {
          announce(t("quest.retroSaved", { name: contact.name }));
          setFocus({ mode: "detail", id: contactId });
        },
      },
    );
  };

  const handleDeleteRetro = (contact: Contact, retroId: string) => {
    setTouched(contact.id ?? null);
    retroDeleteMutation.mutate(retroId);
  };

  const actionsFor = (contact: Contact) => ({
    onAdvance: () => handleAdvance(contact),
    onRetro: () => contact.id && setFocus({ mode: "retro", id: contact.id }),
    onEdit: () => contact.id && setFocus({ mode: "edit", id: contact.id, initial: contact }),
    onDelete: () => handleDelete(contact),
    onClearAction: () => handleClearAction(contact),
  });

  // Due follow-ups first, then the stage filter from the left rail.
  const sorted = contacts ? [...contacts].sort((a, b) => (isDue(b) ? 1 : 0) - (isDue(a) ? 1 : 0)) : null;
  const visible = sorted?.filter((c) => !filter || c.status === filter) ?? null;
  const focused = focus && focus.mode !== "new" ? (contacts?.find((c) => c.id === focus.id) ?? null) : null;

  const noticeLine = notice && (
    <p
      key={notice.id}
      role="status"
      style={{
        margin: "0 0 16px",
        color: colors.accentBright,
        fontSize: font.size.body,
        fontWeight: 700,
      }}
    >
      {notice.text}
    </p>
  );

  return (
    <WorkspaceLayout
      mainLabel={t("quest.title")}
      lockedHint={focus ? t("quest.lockedHint") : null}
      left={
        <QuestLeftRail
          contacts={contacts ?? []}
          filter={filter}
          onFilter={setFilter}
          agendaContacts={contacts}
          agendaError={loadError}
          onOpen={(id) => setFocus({ mode: "detail", id })}
        />
      }
      right={
        <QuestRightRail
          funnel={funnel}
          velocity={velocity}
          velocityError={velocityError}
          velocityLoading={velocityLoading}
          velocityEnabled={pipelineConfigured}
          statusEvents={statusEvents}
          statusEventsLoading={statusEventsLoading}
          statusEventsError={statusEventsError}
        />
      }
    >
      {loadError && <ErrorBanner>{t("contacts.loadError", { message: loadError.message })}</ErrorBanner>}

      {focus ? (
        <div style={workspaceFocusStyle}>
          <button
            type="button"
            onClick={() => mayLeave() && setFocus(null)}
            style={{
              marginBottom: 14,
              padding: 0,
              background: "transparent",
              border: "none",
              color: colors.accentBright,
              fontSize: font.size.body,
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            {t("quest.back")}
          </button>
          {noticeLine}
          {focus.mode === "new" && (
            <>
              <ContactForm
                initial={{ ...EMPTY_FORM, date: todayDDMMYYYY() }}
                contacts={contacts ?? []}
                saving={saveMutation.isPending}
                error={errorFor("new")}
                onSave={handleSave}
                onCancel={() => setFocus(null)}
              />
            </>
          )}
          {focus.mode === "edit" && (
            <ContactForm
              initial={focus.initial}
              contacts={contacts ?? []}
              saving={saveMutation.isPending}
              error={errorFor(focus.id)}
              onSave={handleSave}
              onCancel={() => setFocus(focused ? { mode: "detail", id: focus.id } : null)}
            />
          )}
          {focused && focus.mode === "retro" && (
            <RetroForm
              saving={retroAddMutation.isPending}
              error={errorFor(focused.id)}
              onSave={(retro) => handleAddRetro(focused, retro)}
              onCancel={() => setFocus({ mode: "detail", id: focus.id })}
            />
          )}
          {focused && focus.mode === "detail" && (
            <ContactDetail
              contact={focused}
              stories={stories}
              answers={scores?.answers ?? null}
              boards={scoredBoards}
              error={errorFor(focused.id)}
              onDeleteRetro={(retroId) => handleDeleteRetro(focused, retroId)}
              {...actionsFor(focused)}
            />
          )}
        </div>
      ) : (
        <>
          {contacts && (
            <QuestNextUp
              contacts={contacts}
              onOpen={(id) => setFocus({ mode: "detail", id })}
              onAdd={() => setFocus({ mode: "new" })}
            />
          )}

          <div
            style={{
              display: "flex",
              alignItems: "baseline",
              flexWrap: "wrap",
              gap: 12,
              marginBottom: 6,
            }}
          >
            <h1
              style={{
                margin: 0,
                fontSize: font.size.heading,
                fontWeight: 800,
                color: colors.textBright,
              }}
            >
              {filter ? t(`enum.status.${filter}` as Parameters<typeof t>[0]) : t("quest.title")}
            </h1>
            <span
              style={{
                marginLeft: "auto",
                fontSize: font.size.small,
                color: colors.textFaint,
                fontWeight: 600,
              }}
            >
              {visible ? t("quest.inPipeline", { count: visible.length }) : t("common.loading")}
            </span>
            {/* Hidden without VITE_AI_URL, like grading: a button that can only fail is worse than none. */}
            {ledgerImport && contacts && (
              <button
                type="button"
                onClick={() => setImporting(true)}
                style={miniBtn(colors.accentBright ?? "")}
              >
                {t("quest.importButton")}
              </button>
            )}
          </div>
          {importing && contacts && (
            <ImportModal
              contacts={contacts}
              onClose={() => setImporting(false)}
              onImported={(count) => announce(t("quest.importDone", { count }))}
            />
          )}
          {/* The pipeline speaks for itself; this slot only carries save/delete notices. */}
          {noticeLine}

          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: 12,
            }}
          >
            {visible?.map((contact) => (
              <ContactCard
                key={contact.id}
                contact={contact}
                error={errorFor(contact.id)}
                onOpen={() => contact.id && setFocus({ mode: "detail", id: contact.id })}
                {...actionsFor(contact)}
              />
            ))}
          </div>
        </>
      )}
    </WorkspaceLayout>
  );
}
