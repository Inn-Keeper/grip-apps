// Quest contacts, their retros and status history.
import { t } from "../i18n.js";
import type { Contact, Retro, StatusEvent } from "../api";
import { dateToDb, dateToUi, fail, type Db, type Tables, type TablesInsert } from "./shared";

const CONTACT_COLUMNS =
  "id,name,status,role,link,note,date,next_action,next_action_date,posting_techs,retros(id,round,questions,went_well,to_improve,struggled_techs,date,created_at)";
type RetroRow = Pick<
  Tables<"retros">,
  "id" | "round" | "questions" | "went_well" | "to_improve" | "struggled_techs" | "date" | "created_at"
>;
type ContactRow = Pick<
  Tables<"contacts">,
  "id" | "name" | "status" | "role" | "link" | "note" | "date" | "next_action" | "next_action_date" | "posting_techs"
> & { retros: RetroRow[] | null };
type ContactInput = Contact & { stageReachedOn?: string };

type ContactAction =
  | { action: "advance"; id: string; from: string; status: string; date: string }
  | { action: "clearFollowup"; id: string };

export function contactsApi(supabase: Db) {
  const contactToUi = (r: ContactRow): Contact => ({
    id: r.id,
    name: r.name,
    status: r.status,
    role: r.role ?? "",
    link: r.link ?? "",
    note: r.note ?? "",
    date: dateToUi(r.date),
    nextAction: r.next_action ?? "",
    nextActionDate: dateToUi(r.next_action_date),
    postingTechs: r.posting_techs ?? [],
    retros: (r.retros ?? [])
      .sort((a, b) => a.created_at.localeCompare(b.created_at))
      .map((x) => ({
        id: x.id,
        round: x.round ?? "",
        questions: x.questions ?? "",
        wentWell: x.went_well ?? "",
        toImprove: x.to_improve ?? "",
        struggledTechs: x.struggled_techs ?? [],
        date: dateToUi(x.date),
      })),
  });

  const contactToDb = (c: ContactInput) =>
    ({
      name: c.name,
      status: c.status,
      role: c.role || null,
      link: c.link || null,
      note: c.note || null,
      date: dateToDb(c.date),
      next_action: c.nextAction || null,
      next_action_date: dateToDb(c.nextActionDate),
      posting_techs: c.postingTechs ?? [],
      // Only import sets it; the status trigger dates the first event by it.
      ...(c.stageReachedOn !== undefined && { stage_reached_on: dateToDb(c.stageReachedOn) }),
    }) satisfies TablesInsert<"contacts">;

  async function listContacts(): Promise<Contact[]> {
    const { data, error } = await supabase.from("contacts").select(CONTACT_COLUMNS).order("created_at");
    if (error) fail(error);
    return data.map(contactToUi);
  }

  async function upsertContact(c: Contact | ContactAction): Promise<void> {
    if (!("action" in c) && !c.id) {
      const { error } = await supabase.from("contacts").insert(contactToDb(c));
      if (error) fail(error);
      return;
    }
    const row = !("action" in c)
      ? contactToDb(c)
      : c.action === "advance"
        ? { status: c.status, date: dateToDb(c.date) }
        : { next_action: null, next_action_date: null };
    let update = supabase.from("contacts").update(row).eq("id", c.id!);
    if ("action" in c && c.action === "advance") update = update.eq("status", c.from);
    const { data, error } = await update.select("id").maybeSingle();
    if (error) fail(error);
    if (!data) throw new Error(t("quest.contactChanged"));
  }

  /** Saves imported contacts in one request, so they all land or none do. Client ids make a retry a no-op. */
  async function importContacts(contacts: (ContactInput & { id: string })[]): Promise<void> {
    const rows = contacts.map((c) => ({ id: c.id, ...contactToDb(c) }));
    const { error } = await supabase.from("contacts").upsert(rows, { onConflict: "id", ignoreDuplicates: true });
    if (error) fail(error);
  }

  async function deleteContact(id: string): Promise<void> {
    const { error } = await supabase.from("contacts").delete().eq("id", id);
    if (error) fail(error);
  }

  async function addRetro(contactId: string, retro: Omit<Retro, "id" | "date"> & { date?: string }): Promise<void> {
    const { error } = await supabase.from("retros").insert({
      contact_id: contactId,
      round: retro.round || null,
      questions: retro.questions || null,
      went_well: retro.wentWell || null,
      to_improve: retro.toImprove || null,
      struggled_techs: retro.struggledTechs ?? [],
    });
    if (error) fail(error);
  }

  async function deleteRetro(id: string): Promise<void> {
    const { error } = await supabase.from("retros").delete().eq("id", id);
    if (error) fail(error);
  }

  async function listStatusEvents(): Promise<StatusEvent[]> {
    const events: StatusEvent[] = [];
    let cursor: { created_at: string; id: string } | undefined;
    for (;;) {
      let query = supabase
        .from("status_events")
        .select("id, contact_id, status, created_at")
        .order("created_at")
        .order("id")
        .limit(1000);
      if (cursor) {
        query = query.or(
          `created_at.gt.${cursor.created_at},and(created_at.eq.${cursor.created_at},id.gt.${cursor.id})`,
        );
      }
      const { data, error } = await query;
      if (error) fail(error);
      if (!data.length) return events;
      for (const row of data) events.push({ contactId: row.contact_id, status: row.status, createdAt: row.created_at });
      cursor = data[data.length - 1];
    }
  }

  return { listContacts, upsertContact, importContacts, deleteContact, addRetro, deleteRetro, listStatusEvents };
}
