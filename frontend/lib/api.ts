import axios from "axios";
import { getApiBaseUrl } from "./api-base-url";
import { clearAuthToken, getAuthToken } from "./auth";

export type LmsUser = { email: string | null; name: string | null; campus_id: number | null; campus_name: string | null };
export type AttendanceMark = { email: string; name: string; marked_at: string; similarity?: number; status?: "Present" | "Flagged" | "Rejected"; reason?: string | null; review_status?: string | null; ip_match?: boolean; has_snapshot?: boolean; location?: string | null; location_confidence?: number | null };
export type AttendanceFailure = { email: string; name: string; message: string; attempt_count: number; attempted_at: string; similarity?: number | null };
export type AttendanceStatus = { active: boolean; submitted?: boolean; started_at: string | null; expected_classroom: string | null; class_session_id: number; marked_count: number; marked_students: AttendanceMark[]; failed_mark_count: number; failed_mark_attempts: AttendanceFailure[]; review_status?: string | null; flagged_count?: number; rejected_count?: number };
export type RosterStudent = { email: string; name: string; attendance_id: number | null; face_registered: boolean; face_registered_at: string | null; lms_status: string | null; marked: boolean; mark: AttendanceMark | null; mark_failure: AttendanceFailure | null };
export type ApiResult = { success: boolean; message: string };

export const api = axios.create();
api.interceptors.request.use((config) => {
  config.baseURL = getApiBaseUrl();
  const token = getAuthToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  try { if (new URL(config.baseURL).hostname.includes("ngrok")) config.headers["ngrok-skip-browser-warning"] = "true"; } catch { /* config validated elsewhere */ }
  return config;
});
api.interceptors.response.use(undefined, (error) => {
  if (error.response?.status === 401) clearAuthToken();
  return Promise.reject(error);
});
export function messageFromError(error: unknown, fallback: string): string {
  if (axios.isAxiosError(error) && typeof error.response?.data?.detail === "string") return error.response.data.detail;
  return fallback;
}

export async function getLmsMe(): Promise<LmsUser> { const { data } = await api.get<{ success: boolean; user: LmsUser }>("/lms/auth/me"); return data.user; }
export async function registerFace(descriptor: number[]): Promise<ApiResult> { const form = new FormData(); form.append("face_json", JSON.stringify({ embedding: descriptor })); const { data } = await api.post<ApiResult>("/lms/face/register", form); return data; }
export async function startAttendance(classSessionId: number, classroom?: string) { const { data } = await api.post<ApiResult & { started_at: string; classroom: string | null; class_session_id: number; face_embeddings_loaded: number; students_enrolled: number; students_with_face_data: number }>("/lms/attendance/start", { class_session_id: classSessionId, classroom: classroom || null }); return data; }
export async function getAttendanceStatus(classSessionId: number): Promise<AttendanceStatus> { const { data } = await api.get<AttendanceStatus>("/lms/attendance/status", { params: { class_session_id: classSessionId } }); return data; }
export async function getStudentAttendanceStatus(classSessionId: number) { const { data } = await api.get<{ attendance_active: boolean; class_session_id: number; classroom: string | null; already_marked: boolean; session_submitted: boolean; mark_status: string | null; review_status: string | null; marked_at: string | null }>("/lms/attendance/student-status", { params: { class_session_id: classSessionId } }); return data; }
export async function markAttendance(classSessionId: number, file: Blob, descriptor: number[]) { const form = new FormData(); form.append("class_session_id", String(classSessionId)); form.append("file", file, "attendance.jpg"); form.append("face_embedding", JSON.stringify({ embedding: descriptor })); const { data } = await api.post<ApiResult & { verified?: boolean; can_retry?: boolean; retries_remaining?: number; already_marked?: boolean; similarity?: number; status?: string; reason?: string | null; review_status?: string }>("/lms/attendance/mark", form); return data; }
export async function getRoster(classSessionId: number): Promise<RosterStudent[]> { const { data } = await api.get<{ success: boolean; students: RosterStudent[] }>("/lms/attendance/roster", { params: { class_session_id: classSessionId } }); return data.students; }
export async function submitAttendance(classSessionId: number) { const { data } = await api.post<ApiResult & { marked_count: number; absent_count: number; missing_emails: string[]; review_status?: string }>("/lms/attendance/submit", { class_session_id: classSessionId }); return data; }
