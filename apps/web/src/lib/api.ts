// Thin binding of the shared data layer to this app's Supabase client.
import { createApi, dateToUi, dateToDb } from "@grip/core/api";
import { createPipelineApi } from "@grip/core/pipeline";
import { createLedgerImportApi } from "@grip/core/ledgerImport";
import { createPostingReaderApi } from "@grip/core/postingReader";
import { createTalkGradeApi } from "@grip/core/talkGrade";
import { createStoryGradeApi } from "@grip/core/storyGrade";
import { createPlaybookApi } from "@grip/core/firstRun";
import { createPoeChatApi } from "@grip/core/poeChat";
import { supabase } from "./supabase";

const pipelineUrl = import.meta.env.VITE_PIPELINE_URL ?? "";
const aiUrl = import.meta.env.VITE_AI_URL ?? "";

const getToken = async () => {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) console.warn("⚠️ No Supabase session. Sign in to use pipeline analytics");
  return token ?? null;
};

// Null when VITE_PIPELINE_URL is unset, like talkGrade below: the Quest rail
// drops the velocity panel rather than showing an error for a service that was
// never deployed.
const pipeline = pipelineUrl ? createPipelineApi(getToken, pipelineUrl) : null;

// Null when VITE_AI_URL is unset: grading is optional, and the board hides the
// action rather than offering a button that can only fail.
const talkGrade = aiUrl ? createTalkGradeApi(getToken, aiUrl) : null;
// Same service and same rule: no AI URL, no import button.
const storyGrade = aiUrl ? createStoryGradeApi(getToken, aiUrl) : null;
const ledgerImport = aiUrl ? createLedgerImportApi(getToken, aiUrl) : null;
const postingReader = aiUrl ? createPostingReaderApi(getToken, aiUrl) : null;
const playbookApi = aiUrl ? createPlaybookApi(getToken, aiUrl) : null;
const poeChat = aiUrl ? createPoeChatApi(getToken, aiUrl) : null;

const api = createApi(supabase);

export { dateToUi, dateToDb, pipeline, talkGrade, storyGrade, ledgerImport, postingReader, playbookApi, poeChat };
export const {
  listBoards,
  listBoardSummaries,
  listBoardOverviews,
  getBoard,
  upsertBoard,
  deleteBoard,
  setBoardSharing,
  getSharedBoard,
  getReviewQueue,
  listCustomScenarios,
  upsertCustomScenario,
  deleteCustomScenario,
  listStatusEvents,
  getAccuracyTimeline,
  listContacts,
  upsertContact,
  importContacts,
  deleteContact,
  addRetro,
  deleteRetro,
  listStories,
  upsertStory,
  deleteStory,
  saveStoryAssessment,
  listSprints,
  addSprint,
  getScores,
  getQuestions,
  recordAnswer,
  addXp,
  resetScores,
  getUser,
  updateProfile,
  resetGoals,
  getPreparation,
  savePreparation,
  saveGithubSignals,
  publishPreparationPlaybook,
} = api;
