/**
 * ExaFlow API — TypeScript types & typed client.
 *
 * Sumber kebenaran: `shared/contract/openapi.yaml`
 * Regenerate (opsional, jika memakai generator):
 *   npx openapi-typescript ../shared/contract/openapi.yaml -o ../shared/types/api.ts
 *
 * File ini sengaja tidak bergantung pada framework apa pun sehingga bisa
 * dipakai oleh Next.js (web) maupun Flutter tidak memakainya (Flutter punya
 * model sendiri, tetapi mengikuti kontrak yang sama).
 */

/* ────────────────────────────── Core ────────────────────────────── */

export type Role = 'admin' | 'teacher';
export type Difficulty = 'mudah' | 'sedang' | 'sulit';
export type CognitiveLevel = 'C1' | 'C2' | 'C3' | 'C4' | 'C5' | 'C6';
export type CorrectOption = 'A' | 'B' | 'C' | 'D' | 'E';
export type Gender = 'Laki-laki' | 'Perempuan';
export type ImportStatus = 'preview' | 'completed' | 'cancelled';

export interface PaginationMeta {
  page: number;
  per_page: number;
  total: number;
  last_page: number;
}

export interface Paginated<T> {
  data: T[];
  meta: PaginationMeta;
}

export interface ErrorDetail {
  field?: string;
  message: string;
}

export interface ApiErrorBody {
  error: {
    code: string;
    message: string;
    details?: ErrorDetail[];
  };
}

export class ExaFlowApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: ErrorDetail[];

  constructor(status: number, body: ApiErrorBody) {
    super(body.error?.message ?? 'Terjadi kesalahan pada server.');
    this.name = 'ExaFlowApiError';
    this.status = status;
    this.code = body.error?.code ?? 'UNKNOWN';
    this.details = body.error?.details;
  }
}

/* ──────────────────────────── Entities ──────────────────────────── */

export interface Sekolah {
  id: number;
  uuid?: string;
  npsn: string;
  sekolah: string;
  bentuk?: string | null;
  status?: string | null;
  alamat_jalan?: string | null;
  propinsi?: string | null;
  kabupaten_kota?: string | null;
  kecamatan?: string | null;
  lintang?: string | null;
  bujur?: string | null;
}

export interface User {
  id: number;
  uuid?: string;
  name: string;
  email: string;
  phone?: string | null;
  address?: string | null;
  date_of_birth?: string | null;
  gender?: 'male' | 'female' | 'other' | null;
  profile_photo_url?: string | null;
  role: Role;
  sekolah_id?: number | null;
  profile_completed: boolean;
  sekolah?: Sekolah;
  created_at?: string;
  updated_at?: string;
}

export interface Subject {
  id: number;
  uuid?: string;
  sekolah_id: number;
  name: string;
  code?: string | null;
  description?: string | null;
  is_active: boolean;
  questions_count?: number;
  created_at?: string;
  updated_at?: string;
}

export interface Kelas {
  id: number;
  sekolah_id: number;
  name: string;
  code?: string | null;
  created_at?: string;
}

export interface ImageAsset {
  url: string;
  target?: 'question' | 'option_a' | 'option_b' | 'option_c' | 'option_d' | 'option_e';
  alt?: string | null;
}

export interface Question {
  id: number;
  uuid?: string;
  sekolah_id: number;
  subject_id?: number | null;
  user_id: number;
  import_id?: number | null;
  class_level?: string | null;
  topic?: string | null;
  question_text: string;
  option_a: string;
  option_b: string;
  option_c: string;
  option_d: string;
  option_e?: string | null;
  correct_option: CorrectOption;
  explanation?: string | null;
  difficulty?: Difficulty | null;
  cognitive_level?: CognitiveLevel | null;
  is_shared: boolean;
  images?: ImageAsset[];
  question_image_url?: string | null;
  option_a_image_url?: string | null;
  option_b_image_url?: string | null;
  option_c_image_url?: string | null;
  option_d_image_url?: string | null;
  option_e_image_url?: string | null;
  text_hash?: string | null;
  owner?: User;
  exams?: ExamSummary[];
  created_at?: string;
  updated_at?: string;
}

export interface ExamSummary {
  id: number;
  title: string;
  subject_name: string;
  start_time: string;
  end_time: string;
  is_active: boolean;
}

export interface Exam {
  id: number;
  uuid?: string;
  sekolah_id: number;
  user_id: number;
  subject_name: string;
  title: string;
  description?: string | null;
  token: string;
  start_time: string;
  end_time: string;
  duration: number;
  total_questions: number;
  questions_per_student: number;
  is_active: boolean;
  is_collaborative: boolean;
  questions_count?: number;
  classes?: Kelas[];
  teachers?: User[];
  created_at?: string;
  updated_at?: string;
}

export interface Student {
  id: number;
  sekolah_id: number;
  user_id?: number | null;
  nisn?: string | null;
  full_name: string;
  kelas?: string | null;
  phone?: string | null;
  nik?: string | null;
  religion?: string | null;
  gender?: Gender | null;
  birth_place?: string | null;
  birth_date?: string | null;
  birth_village?: string | null;
  birth_district?: string | null;
  father_name?: string | null;
  mother_name?: string | null;
  guardian_name?: string | null;
  parent_phone?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface PublicStudent {
  nisn: string | null;
  nama_lengkap: string;
  nomor_telpon: string | null;
  nik: string | null;
  agama: string | null;
  jenis_kelamin: string | null;
  tempat_lahir: string | null;
  tanggal_lahir: string | null;
  desa_lahir: string | null;
  kecamatan_lahir: string | null;
  nama_ayah: string | null;
  nama_ibu: string | null;
  nama_wali: string | null;
  no_hp_orang_tua: string | null;
  kelas: string | null;
}

export interface ApiKey {
  id: number;
  sekolah_id: number;
  api_key: string;
  created_at?: string;
  updated_at?: string;
}

export interface ImportSummary {
  id: number;
  uuid?: string;
  sekolah_id: number;
  user_id: number;
  exam_id?: number | null;
  file_name?: string | null;
  status: ImportStatus;
  total_rows: number;
  success_count: number;
  failed_count: number;
  created_at?: string;
}

export interface DashboardSummary {
  total_questions: number;
  total_exams: number;
  total_students: number;
  total_classes: number;
  questions_by_difficulty: Record<string, number>;
  exams_by_subject: Array<{
    subject_name: string;
    exam_count: number;
    question_count: number;
  }>;
}

/* ────────────────────────────── Auth ───────────────────────────── */

export interface AuthSession {
  access_token: string;
  refresh_token: string;
  token_type: 'Bearer';
  expires_in: number;
  requires_profile_completion?: boolean;
  user: User;
}

/* ───────────────────────────── Inputs ──────────────────────────── */

export interface FirebaseLoginInput {
  id_token: string;
}

export interface RefreshInput {
  refresh_token: string;
}

export interface CompleteProfileInput {
  name: string;
  phone: string;
  npsn: string;
  address: string;
  date_of_birth?: string | null;
  gender?: 'male' | 'female' | 'other' | null;
}

export interface SubjectInput {
  name: string;
  code?: string | null;
  description?: string | null;
  is_active?: boolean;
}

export interface KelasInput {
  name: string;
  code?: string | null;
}

export interface QuestionInput {
  exam_ids: number[];
  question_text: string;
  option_a: string;
  option_b: string;
  option_c: string;
  option_d: string;
  option_e?: string | null;
  correct_option: CorrectOption;
  explanation?: string | null;
  difficulty?: Difficulty | null;
  cognitive_level?: CognitiveLevel | null;
  topic?: string | null;
  images?: ImageAsset[];
}

export interface ExamInput {
  subject_name: string;
  kelas_ids: number[];
  teacher_ids?: number[];
  title: string;
  description?: string | null;
  start_time: string;
  end_time: string;
  duration: number;
  total_questions: number;
  questions_per_student: number;
}

export interface StudentInput {
  nisn?: string | null;
  full_name: string;
  kelas?: string | null;
  phone?: string | null;
  nik?: string | null;
  religion?: string | null;
  gender?: Gender | null;
  birth_place?: string | null;
  birth_date?: string | null;
  birth_village?: string | null;
  birth_district?: string | null;
  father_name?: string | null;
  mother_name?: string | null;
  guardian_name?: string | null;
  parent_phone?: string | null;
}

export interface ImportQuestionRow {
  question_text: string;
  option_a: string;
  option_b: string;
  option_c: string;
  option_d: string;
  option_e?: string | null;
  correct_answer: CorrectOption;
  explanation?: string | null;
  difficulty?: Difficulty | null;
  cognitive_level?: CognitiveLevel | null;
  topic?: string | null;
  images?: ImageAsset[];
  question_image_url?: string | null;
  option_a_image_url?: string | null;
  option_b_image_url?: string | null;
  option_c_image_url?: string | null;
  option_d_image_url?: string | null;
  option_e_image_url?: string | null;
}

export interface ImportQuestionsInput {
  exam_id: number;
  rows: ImportQuestionRow[];
}

export interface ImportStudentsInput {
  rows: StudentInput[];
}

export interface BulkIdsInput {
  ids: number[];
}

export interface ImportResult {
  success_count: number;
  failed_count: number;
  errors: string[];
  message: string;
}

/* ─────────────────────────── Query params ──────────────────────── */

export interface PageParams {
  page?: number;
  per_page?: number;
}

export interface QuestionQuery extends PageParams {
  exam_id?: number;
  class_id?: number;
  subject_id?: number;
  keyword?: string;
  difficulty?: Difficulty;
}

export interface ExamQuery extends PageParams {
  search?: string;
  status?: 'active' | 'inactive';
}

export interface StudentQuery extends PageParams {
  search?: string;
  kelas?: string;
}

export interface PublicStudentQuery {
  kelas?: string;
  nisn?: string;
  nama?: string;
  limit?: number;
}

/* ────────────────────────────── Client ─────────────────────────── */

export interface ApiClientOptions {
  baseUrl: string;
  /** Ambil access token yang sedang aktif (disimpan di memory). */
  getAccessToken?: () => string | null | undefined;
  /**
   * Dipanggil saat request menerima 401. Kembalikan access token baru,
   * atau `null` jika sesi tidak bisa dipulihkan.
   */
  onUnauthorized?: () => Promise<string | null> | string | null;
  fetchImpl?: typeof fetch;
}

type QueryValue = string | number | boolean | null | undefined;

function buildQuery(params?: Record<string, QueryValue>): string {
  if (!params) return '';
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === '') continue;
    search.set(key, String(value));
  }
  const qs = search.toString();
  return qs ? `?${qs}` : '';
}

export function createApiClient(options: ApiClientOptions) {
  const {
    baseUrl,
    getAccessToken,
    onUnauthorized,
    fetchImpl = fetch,
  } = options;

  const base = baseUrl.replace(/\/$/, '');

  async function request<T>(
    path: string,
    init: RequestInit = {},
    retry = true,
  ): Promise<T> {
    const headers = new Headers(init.headers);
    if (init.body && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }
    headers.set('Accept', 'application/json');

    const token = getAccessToken?.();
    if (token) {
      headers.set('Authorization', `Bearer ${token}`);
    }

    const response = await fetchImpl(`${base}${path}`, { ...init, headers });

    if (response.status === 401 && retry && onUnauthorized) {
      const fresh = await onUnauthorized();
      if (fresh) {
        return request<T>(path, init, false);
      }
    }

    if (response.status === 204) {
      return undefined as T;
    }

    const isJson = response.headers
      .get('content-type')
      ?.includes('application/json');
    const payload = isJson ? await response.json() : undefined;

    if (!response.ok) {
      const body: ApiErrorBody =
        payload && typeof payload === 'object' && 'error' in payload
          ? (payload as ApiErrorBody)
          : {
              error: {
                code: `HTTP_${response.status}`,
                message: response.statusText || 'Request gagal.',
              },
            };
      throw new ExaFlowApiError(response.status, body);
    }

    return payload as T;
  }

  const json = (body: unknown): RequestInit => ({
    method: 'POST',
    body: JSON.stringify(body),
  });

  return {
    auth: {
      loginWithFirebase: (input: FirebaseLoginInput) =>
        request<{ data: AuthSession }>('/auth/firebase', json(input)).then((r) => r.data),

      refresh: (input: RefreshInput) =>
        request<{ data: AuthSession }>('/auth/refresh', json(input)).then((r) => r.data),

      logout: (refreshToken?: string) =>
        request<{ data: { message: string; success: boolean } }>(
          '/auth/logout',
          json({ refresh_token: refreshToken }),
        ),

      me: () => request<{ data: User }>('/auth/me').then((r) => r.data),

      completeProfile: (input: CompleteProfileInput) =>
        request<{ data: User }>('/auth/complete-profile', json(input)).then((r) => r.data),
    },

    schools: {
      lookup: (npsn: string) =>
        request<{ data: { source: 'database' | 'api'; sekolah: Sekolah } }>(
          `/schools/lookup${buildQuery({ npsn })}`,
        ).then((r) => r.data),
    },

    dashboard: {
      summary: () =>
        request<{ data: DashboardSummary }>('/dashboard/summary').then((r) => r.data),
    },

    subjects: {
      list: (params?: PageParams & { search?: string }) =>
        request<Paginated<Subject>>(`/subjects${buildQuery(params)}`),

      create: (input: SubjectInput) =>
        request<{ data: Subject }>('/subjects', json(input)).then((r) => r.data),

      update: (id: number, input: SubjectInput) =>
        request<{ data: Subject }>(`/subjects/${id}`, {
          method: 'PUT',
          body: JSON.stringify(input),
        }).then((r) => r.data),

      remove: (id: number) =>
        request<{ data: { message: string; success: boolean } }>(`/subjects/${id}`, {
          method: 'DELETE',
        }),

      toggle: (id: number) =>
        request<{ data: Subject }>(`/subjects/${id}/toggle`, { method: 'POST' }).then(
          (r) => r.data,
        ),
    },

    classes: {
      list: () => request<{ data: Kelas[] }>('/classes').then((r) => r.data),

      create: (input: KelasInput) =>
        request<{ data: Kelas }>('/classes', json(input)).then((r) => r.data),

      remove: (id: number) =>
        request<{ data: { message: string; success: boolean } }>(`/classes/${id}`, {
          method: 'DELETE',
        }),
    },

    questions: {
      list: (params?: QuestionQuery) =>
        request<Paginated<Question>>(`/questions${buildQuery(params)}`),

      get: (id: number) =>
        request<{ data: Question }>(`/questions/${id}`).then((r) => r.data),

      create: (input: QuestionInput) =>
        request<{ data: Question }>('/questions', json(input)).then((r) => r.data),

      update: (id: number, input: QuestionInput) =>
        request<{ data: Question }>(`/questions/${id}`, {
          method: 'PUT',
          body: JSON.stringify(input),
        }).then((r) => r.data),

      remove: (id: number) =>
        request<{ data: { message: string; success: boolean } }>(`/questions/${id}`, {
          method: 'DELETE',
        }),

      bulkDelete: (input: BulkIdsInput) =>
        request<{ data: { affected: number; message: string } }>(
          '/questions/bulk-delete',
          json(input),
        ).then((r) => r.data),

      toggleShare: (id: number) =>
        request<{ data: Question }>(`/questions/${id}/toggle-share`, {
          method: 'POST',
        }).then((r) => r.data),

      uploadImage: (dataUrl: string) =>
        request<{ data: { url: string } }>('/uploads/image', json({ image: dataUrl })).then(
          (r) => r.data,
        ),
    },

    exams: {
      list: (params?: ExamQuery) =>
        request<Paginated<Exam>>(`/exams${buildQuery(params)}`),

      get: (id: number) => request<{ data: Exam }>(`/exams/${id}`).then((r) => r.data),

      create: (input: ExamInput) =>
        request<{ data: Exam }>('/exams', json(input)).then((r) => r.data),

      update: (id: number, input: ExamInput) =>
        request<{ data: Exam }>(`/exams/${id}`, {
          method: 'PUT',
          body: JSON.stringify(input),
        }).then((r) => r.data),

      remove: (id: number) =>
        request<{ data: { message: string; success: boolean } }>(`/exams/${id}`, {
          method: 'DELETE',
        }),

      refreshToken: (id: number) =>
        request<{ data: { token: string } }>(`/exams/${id}/refresh-token`, {
          method: 'POST',
        }).then((r) => r.data),

      toggleStatus: (id: number) =>
        request<{ data: { is_active: boolean; message: string } }>(
          `/exams/${id}/toggle-status`,
          { method: 'POST' },
        ).then((r) => r.data),

      questions: (id: number, params?: PageParams) =>
        request<Paginated<Question>>(`/exams/${id}/questions${buildQuery(params)}`),

      bulkDetach: (id: number, input: BulkIdsInput) =>
        request<{ data: { affected: number; message: string } }>(
          `/exams/${id}/questions/bulk-detach`,
          json(input),
        ).then((r) => r.data),

      detachQuestion: (id: number, questionId: number) =>
        request<{ data: { message: string; success: boolean } }>(
          `/exams/${id}/questions/${questionId}`,
          { method: 'DELETE' },
        ),
    },

    students: {
      list: (params?: StudentQuery) =>
        request<Paginated<Student>>(`/students${buildQuery(params)}`),

      get: (id: number) =>
        request<{ data: Student }>(`/students/${id}`).then((r) => r.data),

      create: (input: StudentInput) =>
        request<{ data: Student }>('/students', json(input)).then((r) => r.data),

      update: (id: number, input: StudentInput) =>
        request<{ data: Student }>(`/students/${id}`, {
          method: 'PUT',
          body: JSON.stringify(input),
        }).then((r) => r.data),

      remove: (id: number) =>
        request<{ data: { message: string; success: boolean } }>(`/students/${id}`, {
          method: 'DELETE',
        }),

      importRows: (input: ImportStudentsInput) =>
        request<{ data: ImportResult }>('/students/import', json(input)).then((r) => r.data),

      templateUrl: () => `${base}/students/import/template`,
    },

    imports: {
      questions: (input: ImportQuestionsInput) =>
        request<{ data: ImportResult }>('/imports/questions', json(input)).then(
          (r) => r.data,
        ),

      history: (params?: PageParams) =>
        request<Paginated<ImportSummary>>(`/imports${buildQuery(params)}`),

      templateExcelUrl: () => `${base}/imports/templates/excel`,
      templateWordUrl: () => `${base}/imports/templates/word`,
    },

    users: {
      list: (params?: PageParams & { search?: string; role?: Role }) =>
        request<Paginated<User>>(`/users${buildQuery(params)}`),

      makeAdmin: (id: number) =>
        request<{ data: User }>(`/users/${id}/make-admin`, { method: 'POST' }).then(
          (r) => r.data,
        ),

      demoteAdmin: (id: number) =>
        request<{ data: User }>(`/users/${id}/demote-admin`, { method: 'POST' }).then(
          (r) => r.data,
        ),
    },

    apiKeys: {
      get: () =>
        request<{ data: ApiKey | null }>('/api-keys').then((r) => r.data),

      generate: () =>
        request<{ data: ApiKey }>('/api-keys/generate', { method: 'POST' }).then(
          (r) => r.data,
        ),

      regenerate: () =>
        request<{ data: ApiKey }>('/api-keys/regenerate', { method: 'POST' }).then(
          (r) => r.data,
        ),
    },

    publicApi: {
      students: (params?: PublicStudentQuery, apiKey?: string) =>
        fetchImpl(`${base}/public/students${buildQuery(params)}`, {
          headers: apiKey ? { 'X-API-Key': apiKey } : undefined,
        }).then(async (res) => {
          const payload = await res.json();
          if (!res.ok) {
            throw new ExaFlowApiError(res.status, payload as ApiErrorBody);
          }
          return payload as { data: PublicStudent[] };
        }),
    },
  };
}

export type ApiClient = ReturnType<typeof createApiClient>;
