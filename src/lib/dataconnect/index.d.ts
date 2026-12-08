import { ConnectorConfig, DataConnect, QueryRef, QueryPromise, ExecuteQueryOptions, MutationRef, MutationPromise } from 'firebase/data-connect';

export const connectorConfig: ConnectorConfig;

export type TimestampString = string;
export type UUIDString = string;
export type Int64String = string;
export type DateString = string;




export interface BatchEnrollment_Key {
  batchId: UUIDString;
  userUid: string;
  __typename?: 'BatchEnrollment_Key';
}

export interface Batch_Key {
  id: UUIDString;
  __typename?: 'Batch_Key';
}

export interface CreateInstituteData {
  institute_insert: Institute_Key;
}

export interface CreateInstituteVariables {
  name: string;
  code: string;
  slug?: string | null;
  contactEmail?: string | null;
}

export interface DeleteMistakeEntryData {
  mistakeEntryRecord_deleteMany: number;
}

export interface DeleteMistakeEntryVariables {
  id: UUIDString;
}

export interface EnrollStudentInBatchData {
  batchEnrollment_insert: BatchEnrollment_Key;
}

export interface EnrollStudentInBatchVariables {
  batchId: UUIDString;
}

export interface GetTopPerformersData {
  performanceSummaries: ({
    id: UUIDString;
    averageScore: number;
    rank?: number | null;
    percentile?: number | null;
    user: {
      uid: string;
      displayName?: string | null;
      email?: string | null;
    } & User_Key;
  } & PerformanceSummary_Key)[];
}

export interface GetTopPerformersVariables {
  examTarget: string;
}

export interface GetUserProfileData {
  user?: {
    uid: string;
    email?: string | null;
    displayName?: string | null;
    role: string;
    targetExam?: string | null;
    targetYear?: number | null;
    streakCount?: number | null;
    totalPoints?: number | null;
    createdAt: TimestampString;
  } & User_Key;
}

export interface Institute_Key {
  id: UUIDString;
  __typename?: 'Institute_Key';
}

export interface ListBatchesData {
  batches: ({
    id: UUIDString;
    name: string;
    code?: string | null;
    examTarget: string;
    academicYear: string;
    isActive: boolean;
  } & Batch_Key)[];
}

export interface ListBatchesVariables {
  instituteId: UUIDString;
}

export interface ListInstitutesData {
  institutes: ({
    id: UUIDString;
    name: string;
    code: string;
    slug?: string | null;
    contactEmail?: string | null;
    isActive: boolean;
  } & Institute_Key)[];
}

export interface ListMyMistakesData {
  mistakeEntryRecords: ({
    id: UUIDString;
    questionId: string;
    examTitle: string;
    subject: string;
    chapter: string;
    errorCategory: string;
    questionText: string;
    userAnswer?: string | null;
    correctAnswer?: string | null;
    personalNotes?: string | null;
    boxStage: number;
    nextReviewDate: string;
    revisionCount: number;
    isMastered: boolean;
    createdAt: TimestampString;
  } & MistakeEntryRecord_Key)[];
}

export interface ListMySyllabusTopicsData {
  syllabusTopicRecords: ({
    topicKey: string;
    exam: string;
    subject: string;
    chapter: string;
    status: string;
    priority: string;
    confidence: number;
    updatedAt: TimestampString;
  })[];
}

export interface ListMyTestAttemptsData {
  testAttemptRecords: ({
    id: UUIDString;
    examId: string;
    examTitle: string;
    examType: string;
    totalScore: number;
    maximumMarks: number;
    accuracy: number;
    correctCount: number;
    incorrectCount: number;
    unattemptedCount: number;
    totalTimeSec: number;
    submittedAt: TimestampString;
  } & TestAttemptRecord_Key)[];
}

export interface ListQuestionsByExamData {
  questionItems: ({
    id: UUIDString;
    externalKey: string;
    exam: string;
    subject: string;
    chapter: string;
    topic?: string | null;
    type: string;
    difficulty: string;
    text: string;
    optionsJson: string;
    correctAnswer: string;
    marks: number;
    negativeMarks: number;
    tolerance?: number | null;
    solution: string;
  } & QuestionItem_Key)[];
}

export interface ListQuestionsByExamVariables {
  exam?: string | null;
}

export interface MistakeEntryRecord_Key {
  id: UUIDString;
  __typename?: 'MistakeEntryRecord_Key';
}

export interface PerformanceSummary_Key {
  id: UUIDString;
  __typename?: 'PerformanceSummary_Key';
}

export interface QuestionItem_Key {
  id: UUIDString;
  __typename?: 'QuestionItem_Key';
}

export interface SaveTestAttemptRecordData {
  testAttemptRecord_insert: TestAttemptRecord_Key;
}

export interface SaveTestAttemptRecordVariables {
  examId: string;
  examTitle: string;
  examType: string;
  totalScore: number;
  maximumMarks: number;
  accuracy: number;
  correctCount: number;
  incorrectCount: number;
  unattemptedCount: number;
  totalTimeSec: number;
}

export interface SyllabusTopicRecord_Key {
  studentUid: string;
  topicKey: string;
  __typename?: 'SyllabusTopicRecord_Key';
}

export interface TestAttemptRecord_Key {
  id: UUIDString;
  __typename?: 'TestAttemptRecord_Key';
}

export interface UpdateMistakeReviewData {
  mistakeEntryRecord_update?: MistakeEntryRecord_Key | null;
}

export interface UpdateMistakeReviewVariables {
  id: UUIDString;
  errorCategory?: string | null;
  personalNotes?: string | null;
  boxStage?: number | null;
  nextReviewDate?: string | null;
  revisionCount?: number | null;
  isMastered?: boolean | null;
}

export interface UpsertMistakeEntryData {
  mistakeEntryRecord_insert: MistakeEntryRecord_Key;
}

export interface UpsertMistakeEntryVariables {
  questionId: string;
  examTitle: string;
  subject: string;
  chapter: string;
  errorCategory: string;
  questionText: string;
  userAnswer?: string | null;
  correctAnswer?: string | null;
  personalNotes?: string | null;
  boxStage: number;
  nextReviewDate: string;
  revisionCount: number;
  isMastered: boolean;
}

export interface UpsertSyllabusTopicData {
  syllabusTopicRecord_upsert: SyllabusTopicRecord_Key;
}

export interface UpsertSyllabusTopicVariables {
  topicKey: string;
  exam: string;
  subject: string;
  chapter: string;
  status: string;
  priority: string;
  confidence: number;
}

export interface UpsertUserProfileData {
  user_upsert: User_Key;
}

export interface UpsertUserProfileVariables {
  displayName?: string | null;
  role: string;
  targetExam?: string | null;
  targetYear?: number | null;
}

export interface User_Key {
  uid: string;
  __typename?: 'User_Key';
}

interface ListInstitutesRef {
  /* Allow users to create refs without passing in DataConnect */
  (): QueryRef<ListInstitutesData, undefined>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect): QueryRef<ListInstitutesData, undefined>;
  operationName: string;
}
export const listInstitutesRef: ListInstitutesRef;

export function listInstitutes(options?: ExecuteQueryOptions): QueryPromise<ListInstitutesData, undefined>;
export function listInstitutes(dc: DataConnect, options?: ExecuteQueryOptions): QueryPromise<ListInstitutesData, undefined>;

interface GetUserProfileRef {
  /* Allow users to create refs without passing in DataConnect */
  (): QueryRef<GetUserProfileData, undefined>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect): QueryRef<GetUserProfileData, undefined>;
  operationName: string;
}
export const getUserProfileRef: GetUserProfileRef;

export function getUserProfile(options?: ExecuteQueryOptions): QueryPromise<GetUserProfileData, undefined>;
export function getUserProfile(dc: DataConnect, options?: ExecuteQueryOptions): QueryPromise<GetUserProfileData, undefined>;

interface ListBatchesRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: ListBatchesVariables): QueryRef<ListBatchesData, ListBatchesVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: ListBatchesVariables): QueryRef<ListBatchesData, ListBatchesVariables>;
  operationName: string;
}
export const listBatchesRef: ListBatchesRef;

export function listBatches(vars: ListBatchesVariables, options?: ExecuteQueryOptions): QueryPromise<ListBatchesData, ListBatchesVariables>;
export function listBatches(dc: DataConnect, vars: ListBatchesVariables, options?: ExecuteQueryOptions): QueryPromise<ListBatchesData, ListBatchesVariables>;

interface GetTopPerformersRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: GetTopPerformersVariables): QueryRef<GetTopPerformersData, GetTopPerformersVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: GetTopPerformersVariables): QueryRef<GetTopPerformersData, GetTopPerformersVariables>;
  operationName: string;
}
export const getTopPerformersRef: GetTopPerformersRef;

export function getTopPerformers(vars: GetTopPerformersVariables, options?: ExecuteQueryOptions): QueryPromise<GetTopPerformersData, GetTopPerformersVariables>;
export function getTopPerformers(dc: DataConnect, vars: GetTopPerformersVariables, options?: ExecuteQueryOptions): QueryPromise<GetTopPerformersData, GetTopPerformersVariables>;

interface ListQuestionsByExamRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars?: ListQuestionsByExamVariables): QueryRef<ListQuestionsByExamData, ListQuestionsByExamVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars?: ListQuestionsByExamVariables): QueryRef<ListQuestionsByExamData, ListQuestionsByExamVariables>;
  operationName: string;
}
export const listQuestionsByExamRef: ListQuestionsByExamRef;

export function listQuestionsByExam(vars?: ListQuestionsByExamVariables, options?: ExecuteQueryOptions): QueryPromise<ListQuestionsByExamData, ListQuestionsByExamVariables>;
export function listQuestionsByExam(dc: DataConnect, vars?: ListQuestionsByExamVariables, options?: ExecuteQueryOptions): QueryPromise<ListQuestionsByExamData, ListQuestionsByExamVariables>;

interface ListMyTestAttemptsRef {
  /* Allow users to create refs without passing in DataConnect */
  (): QueryRef<ListMyTestAttemptsData, undefined>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect): QueryRef<ListMyTestAttemptsData, undefined>;
  operationName: string;
}
export const listMyTestAttemptsRef: ListMyTestAttemptsRef;

export function listMyTestAttempts(options?: ExecuteQueryOptions): QueryPromise<ListMyTestAttemptsData, undefined>;
export function listMyTestAttempts(dc: DataConnect, options?: ExecuteQueryOptions): QueryPromise<ListMyTestAttemptsData, undefined>;

interface ListMyMistakesRef {
  /* Allow users to create refs without passing in DataConnect */
  (): QueryRef<ListMyMistakesData, undefined>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect): QueryRef<ListMyMistakesData, undefined>;
  operationName: string;
}
export const listMyMistakesRef: ListMyMistakesRef;

export function listMyMistakes(options?: ExecuteQueryOptions): QueryPromise<ListMyMistakesData, undefined>;
export function listMyMistakes(dc: DataConnect, options?: ExecuteQueryOptions): QueryPromise<ListMyMistakesData, undefined>;

interface ListMySyllabusTopicsRef {
  /* Allow users to create refs without passing in DataConnect */
  (): QueryRef<ListMySyllabusTopicsData, undefined>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect): QueryRef<ListMySyllabusTopicsData, undefined>;
  operationName: string;
}
export const listMySyllabusTopicsRef: ListMySyllabusTopicsRef;

export function listMySyllabusTopics(options?: ExecuteQueryOptions): QueryPromise<ListMySyllabusTopicsData, undefined>;
export function listMySyllabusTopics(dc: DataConnect, options?: ExecuteQueryOptions): QueryPromise<ListMySyllabusTopicsData, undefined>;

interface UpsertUserProfileRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: UpsertUserProfileVariables): MutationRef<UpsertUserProfileData, UpsertUserProfileVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: UpsertUserProfileVariables): MutationRef<UpsertUserProfileData, UpsertUserProfileVariables>;
  operationName: string;
}
export const upsertUserProfileRef: UpsertUserProfileRef;

export function upsertUserProfile(vars: UpsertUserProfileVariables): MutationPromise<UpsertUserProfileData, UpsertUserProfileVariables>;
export function upsertUserProfile(dc: DataConnect, vars: UpsertUserProfileVariables): MutationPromise<UpsertUserProfileData, UpsertUserProfileVariables>;

interface CreateInstituteRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: CreateInstituteVariables): MutationRef<CreateInstituteData, CreateInstituteVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: CreateInstituteVariables): MutationRef<CreateInstituteData, CreateInstituteVariables>;
  operationName: string;
}
export const createInstituteRef: CreateInstituteRef;

export function createInstitute(vars: CreateInstituteVariables): MutationPromise<CreateInstituteData, CreateInstituteVariables>;
export function createInstitute(dc: DataConnect, vars: CreateInstituteVariables): MutationPromise<CreateInstituteData, CreateInstituteVariables>;

interface EnrollStudentInBatchRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: EnrollStudentInBatchVariables): MutationRef<EnrollStudentInBatchData, EnrollStudentInBatchVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: EnrollStudentInBatchVariables): MutationRef<EnrollStudentInBatchData, EnrollStudentInBatchVariables>;
  operationName: string;
}
export const enrollStudentInBatchRef: EnrollStudentInBatchRef;

export function enrollStudentInBatch(vars: EnrollStudentInBatchVariables): MutationPromise<EnrollStudentInBatchData, EnrollStudentInBatchVariables>;
export function enrollStudentInBatch(dc: DataConnect, vars: EnrollStudentInBatchVariables): MutationPromise<EnrollStudentInBatchData, EnrollStudentInBatchVariables>;

interface SaveTestAttemptRecordRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: SaveTestAttemptRecordVariables): MutationRef<SaveTestAttemptRecordData, SaveTestAttemptRecordVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: SaveTestAttemptRecordVariables): MutationRef<SaveTestAttemptRecordData, SaveTestAttemptRecordVariables>;
  operationName: string;
}
export const saveTestAttemptRecordRef: SaveTestAttemptRecordRef;

export function saveTestAttemptRecord(vars: SaveTestAttemptRecordVariables): MutationPromise<SaveTestAttemptRecordData, SaveTestAttemptRecordVariables>;
export function saveTestAttemptRecord(dc: DataConnect, vars: SaveTestAttemptRecordVariables): MutationPromise<SaveTestAttemptRecordData, SaveTestAttemptRecordVariables>;

interface UpsertMistakeEntryRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: UpsertMistakeEntryVariables): MutationRef<UpsertMistakeEntryData, UpsertMistakeEntryVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: UpsertMistakeEntryVariables): MutationRef<UpsertMistakeEntryData, UpsertMistakeEntryVariables>;
  operationName: string;
}
export const upsertMistakeEntryRef: UpsertMistakeEntryRef;

export function upsertMistakeEntry(vars: UpsertMistakeEntryVariables): MutationPromise<UpsertMistakeEntryData, UpsertMistakeEntryVariables>;
export function upsertMistakeEntry(dc: DataConnect, vars: UpsertMistakeEntryVariables): MutationPromise<UpsertMistakeEntryData, UpsertMistakeEntryVariables>;

interface UpdateMistakeReviewRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: UpdateMistakeReviewVariables): MutationRef<UpdateMistakeReviewData, UpdateMistakeReviewVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: UpdateMistakeReviewVariables): MutationRef<UpdateMistakeReviewData, UpdateMistakeReviewVariables>;
  operationName: string;
}
export const updateMistakeReviewRef: UpdateMistakeReviewRef;

export function updateMistakeReview(vars: UpdateMistakeReviewVariables): MutationPromise<UpdateMistakeReviewData, UpdateMistakeReviewVariables>;
export function updateMistakeReview(dc: DataConnect, vars: UpdateMistakeReviewVariables): MutationPromise<UpdateMistakeReviewData, UpdateMistakeReviewVariables>;

interface DeleteMistakeEntryRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: DeleteMistakeEntryVariables): MutationRef<DeleteMistakeEntryData, DeleteMistakeEntryVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: DeleteMistakeEntryVariables): MutationRef<DeleteMistakeEntryData, DeleteMistakeEntryVariables>;
  operationName: string;
}
export const deleteMistakeEntryRef: DeleteMistakeEntryRef;

export function deleteMistakeEntry(vars: DeleteMistakeEntryVariables): MutationPromise<DeleteMistakeEntryData, DeleteMistakeEntryVariables>;
export function deleteMistakeEntry(dc: DataConnect, vars: DeleteMistakeEntryVariables): MutationPromise<DeleteMistakeEntryData, DeleteMistakeEntryVariables>;

interface UpsertSyllabusTopicRef {
  /* Allow users to create refs without passing in DataConnect */
  (vars: UpsertSyllabusTopicVariables): MutationRef<UpsertSyllabusTopicData, UpsertSyllabusTopicVariables>;
  /* Allow users to pass in custom DataConnect instances */
  (dc: DataConnect, vars: UpsertSyllabusTopicVariables): MutationRef<UpsertSyllabusTopicData, UpsertSyllabusTopicVariables>;
  operationName: string;
}
export const upsertSyllabusTopicRef: UpsertSyllabusTopicRef;

export function upsertSyllabusTopic(vars: UpsertSyllabusTopicVariables): MutationPromise<UpsertSyllabusTopicData, UpsertSyllabusTopicVariables>;
export function upsertSyllabusTopic(dc: DataConnect, vars: UpsertSyllabusTopicVariables): MutationPromise<UpsertSyllabusTopicData, UpsertSyllabusTopicVariables>;

